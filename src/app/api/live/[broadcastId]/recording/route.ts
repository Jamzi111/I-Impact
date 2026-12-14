import { NextRequest, NextResponse } from "next/server"
import { EncodedFileOutput, EncodedFileType, S3Upload } from "livekit-server-sdk"
import connectDB from "@/lib/mongodb"
import Broadcast from "@/models/Broadcast"
import MeetingRecording from "@/models/MeetingRecording"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import { canControlBroadcast } from "@/lib/broadcast-auth"
import {
  getEgressClient,
  getRecordingStorageConfig,
  isRecordingConfigured,
} from "@/lib/egress"

type RouteContext = { params: Promise<{ broadcastId: string }> }

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { broadcastId } = await context.params
    const user = await getAuthenticatedStaff(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
    }

    await connectDB()
    const broadcast = await Broadcast.findOne({ broadcastId }).lean()
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    if (!canControlBroadcast(user, broadcast)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 })
    }

    const recordings = await MeetingRecording.find({ broadcastId })
      .sort({ createdAt: -1 })
      .lean()

    return NextResponse.json({
      configured: isRecordingConfigured(),
      recordings,
    })
  } catch (error) {
    console.error("GET /api/live/[broadcastId]/recording error:", error)
    return NextResponse.json(
      { error: "Failed to load recording status." },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { broadcastId } = await context.params
    const user = await getAuthenticatedStaff(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
    }

    await connectDB()
    const broadcast = await Broadcast.findOne({ broadcastId }).lean()
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    if (!canControlBroadcast(user, broadcast)) {
      return NextResponse.json(
        { error: "You do not have permission to record this broadcast." },
        { status: 403 }
      )
    }

    const storage = getRecordingStorageConfig()
    if (!storage || !isRecordingConfigured()) {
      return NextResponse.json(
        { error: "Recording storage (LiveKit + Backblaze B2) is not configured." },
        { status: 503 }
      )
    }

    const body = await request.json()
    const action = body.action
    const egressClient = getEgressClient()

    if (action === "start") {
      const existing = await MeetingRecording.findOne({
        broadcastId,
        status: { $in: ["starting", "recording"] },
      })
      if (existing) {
        return NextResponse.json(
          { error: "A recording is already in progress." },
          { status: 409 }
        )
      }

      const timestamp = Date.now()
      const fileKey = `broadcasts/${broadcastId}/${timestamp}.mp4`

      const fileOutput = new EncodedFileOutput({
        fileType: EncodedFileType.MP4,
        filepath: fileKey,
        output: {
          case: "s3",
          value: new S3Upload({
            accessKey: storage.accessKeyId,
            secret: storage.secretAccessKey,
            bucket: storage.bucket,
            region: storage.region,
            endpoint: storage.endpoint,
            forcePathStyle: true,
          }),
        },
      })

      const info = await egressClient.startRoomCompositeEgress(
        broadcast.roomId,
        { file: fileOutput },
        { layout: "speaker" }
      )

      const recording = await MeetingRecording.create({
        broadcastId,
        roomId: broadcast.roomId,
        meetingTitle: broadcast.title,
        hostId: broadcast.hostId,
        egressId: info.egressId,
        type: "broadcast",
        status: "starting",
        storageProvider: "backblaze_b2",
        bucket: storage.bucket,
        fileKey,
        startedBy: {
          userId: user.adminId,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        accessLogs: [
          {
            userId: user.adminId,
            userName: user.name,
            userEmail: user.email,
            action: "start",
            timestamp: new Date(),
          },
        ],
        startedAt: new Date(),
      })

      return NextResponse.json({ recording }, { status: 201 })
    }

    if (action === "stop") {
      const active = await MeetingRecording.findOne({
        broadcastId,
        status: { $in: ["starting", "recording"] },
      })
      if (!active) {
        return NextResponse.json(
          { error: "No active recording found." },
          { status: 404 }
        )
      }

      await egressClient.stopEgress(active.egressId)
      active.status = "ending"
      active.stoppedBy = {
        userId: user.adminId,
        name: user.name,
        email: user.email,
        role: user.role,
      }
      active.accessLogs.push({
        userId: user.adminId,
        userName: user.name,
        userEmail: user.email,
        action: "stop",
        timestamp: new Date(),
      })
      await active.save()

      return NextResponse.json({ recording: active })
    }

    return NextResponse.json(
      { error: "Invalid action. Use 'start' or 'stop'." },
      { status: 400 }
    )
  } catch (error) {
    console.error("POST /api/live/[broadcastId]/recording error:", error)
    return NextResponse.json(
      { error: "Failed to control broadcast recording." },
      { status: 500 }
    )
  }
}
