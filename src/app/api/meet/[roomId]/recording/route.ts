import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingRecording from "@/models/MeetingRecording"
import { getAuthenticatedStaff, canControlMeeting } from "@/lib/meet-auth"
import {
  isRecordingConfigured,
  listRoomEgresses,
  mapLiveKitEgressStatus,
  startMeetingRecording,
  stopMeetingRecording,
  syncRecordingFromEgressInfo,
} from "@/lib/egress"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params
    const session = await getAuthenticatedStaff(request)

    await connectDB()

    const meeting = await Meeting.findOne({ roomId }).lean()
    if (!meeting) {
      return NextResponse.json(
        { success: false, error: "Meeting not found." },
        { status: 404 }
      )
    }

    if (!canControlMeeting(session, meeting)) {
      return NextResponse.json(
        { success: false, error: "Only authorized administrators or the meeting host can view recording controls." },
        { status: 403 }
      )
    }

    const recordings = await MeetingRecording.find({ roomId })
      .sort({ createdAt: -1 })
      .limit(20)

    const hasInFlight = recordings.some((r) =>
      ["starting", "recording", "ending"].includes(r.status)
    )

    if (hasInFlight && isRecordingConfigured()) {
      try {
        const liveEgresses = await listRoomEgresses(roomId)
        const egressById = new Map(liveEgresses.map((e) => [e.egressId, e]))
        await Promise.all(
          recordings.map(async (rec) => {
            const info = egressById.get(rec.egressId)
            if (info) {
              await syncRecordingFromEgressInfo(rec, info)
            }
          })
        )
      } catch (err) {
        console.warn("[Meet Recording GET] Unable to refresh Egress status:", err)
      }
    }

    const activeRecording =
      recordings.find((r) => ["starting", "recording", "ending"].includes(r.status)) || null

    return NextResponse.json({
      success: true,
      configured: isRecordingConfigured(),
      activeRecording: activeRecording
        ? {
            egressId: activeRecording.egressId,
            status: activeRecording.status,
            type: activeRecording.type,
            startedAt: activeRecording.startedAt || activeRecording.createdAt,
          }
        : null,
      recordings: recordings.map((r) => ({
        id: String(r._id),
        egressId: r.egressId,
        type: r.type,
        status: r.status,
        fileKey: r.fileKey,
        durationSeconds: r.durationSeconds,
        fileSizeBytes: r.fileSizeBytes,
        errorMessage: r.errorMessage,
        startedAt: r.startedAt || r.createdAt,
        endedAt: r.endedAt,
      })),
    })
  } catch (error: unknown) {
    console.error("[Meet Recording GET Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to inspect recording status.",
      },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params
    const session = await getAuthenticatedStaff(request)

    await connectDB()

    const meeting = await Meeting.findOne({ roomId }).lean()
    if (!meeting) {
      return NextResponse.json(
        { success: false, error: "Meeting not found." },
        { status: 404 }
      )
    }

    if (!session || !canControlMeeting(session, meeting)) {
      return NextResponse.json(
        { success: false, error: "Only administrators or the meeting host can control recording." },
        { status: 403 }
      )
    }

    if (!isRecordingConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error: "Recording storage or LiveKit credentials are not fully configured on the server.",
        },
        { status: 503 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const { action = "start", egressId: requestedEgressId } = body as {
      action?: "start" | "stop"
      egressId?: string
    }

    if (action === "start") {
      if (meeting.status !== "active") {
        return NextResponse.json(
          { success: false, error: "Recording can only start when the meeting is active." },
          { status: 400 }
        )
      }

      const existingActive = await MeetingRecording.findOne({
        roomId,
        status: { $in: ["starting", "recording"] },
      }).lean()

      if (existingActive) {
        return NextResponse.json(
          {
            success: false,
            error: "A recording is already active for this meeting.",
            egressId: existingActive.egressId,
          },
          { status: 409 }
        )
      }

      try {
        const liveActive = await listRoomEgresses(roomId, true)
        if (liveActive.length > 0) {
          return NextResponse.json(
            {
              success: false,
              error: "LiveKit already has an active recording running for this room.",
              egressId: liveActive[0].egressId,
            },
            { status: 409 }
          )
        }
      } catch {
        // Proceed if LiveKit room has no prior egress entries
      }

      const audioOnly = meeting.audioOnly !== false
      const { info, bucket, fileKey } = await startMeetingRecording({
        roomId,
        audioOnly,
      })

      const initialStatus = mapLiveKitEgressStatus(info.status)
      const now = new Date()

      const recording = await MeetingRecording.create({
        meetingId: meeting._id,
        roomId,
        meetingTitle: meeting.title,
        hostId: meeting.hostId,
        egressId: info.egressId,
        type: audioOnly ? "audio" : "video",
        status: initialStatus,
        storageProvider: "backblaze_b2",
        bucket,
        fileKey,
        startedBy: {
          userId: session.adminId,
          name: session.name,
          email: session.email,
          role: session.role,
        },
        accessPolicy: {
          allowSuperAdmin: true,
          allowedAdminIds: [],
          allowHostView: false,
          allowHostDownload: false,
        },
        accessLogs: [
          {
            userId: session.adminId,
            userName: session.name,
            userEmail: session.email,
            action: "start",
            timestamp: now,
          },
        ],
        startedAt: now,
      })

      return NextResponse.json(
        {
          success: true,
          recording: {
            id: String(recording._id),
            egressId: recording.egressId,
            status: recording.status,
            type: recording.type,
            bucket: recording.bucket,
            fileKey: recording.fileKey,
            startedAt: recording.startedAt,
          },
        },
        { status: 201 }
      )
    }

    if (action === "stop") {
      const activeRecording = requestedEgressId
        ? await MeetingRecording.findOne({ roomId, egressId: requestedEgressId })
        : await MeetingRecording.findOne({
            roomId,
            status: { $in: ["starting", "recording", "ending"] },
          }).sort({ createdAt: -1 })

      if (!activeRecording) {
        return NextResponse.json(
          { success: false, error: "No active recording was found for this meeting." },
          { status: 404 }
        )
      }

      const info = await stopMeetingRecording(activeRecording.egressId)
      const now = new Date()

      activeRecording.stoppedBy = {
        userId: session.adminId,
        name: session.name,
        email: session.email,
        role: session.role,
      }
      activeRecording.accessLogs.push({
        userId: session.adminId,
        userName: session.name,
        userEmail: session.email,
        action: "stop",
        timestamp: now,
      })

      await syncRecordingFromEgressInfo(activeRecording, info)

      return NextResponse.json({
        success: true,
        recording: {
          id: String(activeRecording._id),
          egressId: activeRecording.egressId,
          status: activeRecording.status,
          type: activeRecording.type,
          fileKey: activeRecording.fileKey,
          durationSeconds: activeRecording.durationSeconds,
          fileSizeBytes: activeRecording.fileSizeBytes,
          endedAt: activeRecording.endedAt,
        },
      })
    }

    return NextResponse.json(
      { success: false, error: "Invalid recording action. Expected 'start' or 'stop'." },
      { status: 400 }
    )
  } catch (error: unknown) {
    console.error("[Meet Recording POST Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to update meeting recording.",
      },
      { status: 500 }
    )
  }
}