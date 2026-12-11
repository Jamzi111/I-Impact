import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import {
  getAuthenticatedStaff,
  canCreateMeeting,
  buildMeetingAccessConfig,
  generateOpaqueRoomId,
  generateOpaqueParticipantId,
} from "@/lib/meet-auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthenticatedStaff(request)
    if (!session || !canCreateMeeting(session)) {
      return NextResponse.json(
        { success: false, error: "Only authorized I-IMPACT staff can create meetings." },
        { status: 401 }
      )
    }

    const body = await request.json()
    const {
      title,
      mode = "instant",
      meetingType,
      audioOnly,
      allowParticipantVideo,
      scheduledDate,
      scheduledTime,
      durationMinutes = 45,
      accessMode = "everyone",
      requireHostApproval,
      allowedUserIds = [],
      allowedEmails = [],
      roomId: requestedRoomId,
    } = body

    const resolvedAudioOnly =
      meetingType === "video"
        ? false
        : meetingType === "audio"
        ? true
        : audioOnly !== undefined
        ? Boolean(audioOnly)
        : true

    const resolvedAllowParticipantVideo = resolvedAudioOnly
      ? false
      : allowParticipantVideo !== undefined
      ? Boolean(allowParticipantVideo)
      : true

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { success: false, error: "Meeting title is required." },
        { status: 400 }
      )
    }

    const isInstant = mode === "instant"
    // Instant meetings default to open direct entry (everyone allowed to join) unless host overrides
    const resolvedApproval =
      requireHostApproval !== undefined ? Boolean(requireHostApproval) : !isInstant

    const access = buildMeetingAccessConfig({
      accessMode,
      requireHostApproval: resolvedApproval,
      allowedUserIds,
      allowedEmails,
    })

    if (
      access.mode === "selected" &&
      access.allowedUserIds.length === 0 &&
      access.allowedEmails.length === 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Please select at least one participant or email address for a Selected Participants meeting.",
        },
        { status: 400 }
      )
    }

    let scheduledForDate: Date | null = null
    if (mode === "schedule") {
      if (!scheduledDate || !scheduledTime) {
        return NextResponse.json(
          { success: false, error: "Date and start time are required for scheduled meetings." },
          { status: 400 }
        )
      }
      scheduledForDate = new Date(`${scheduledDate}T${scheduledTime}`)
      if (isNaN(scheduledForDate.getTime())) {
        return NextResponse.json(
          { success: false, error: "Invalid scheduled date or time." },
          { status: 400 }
        )
      }
    }

    await connectDB()

    const roomId =
      typeof requestedRoomId === "string" && /^imp-[a-z0-9]{4}-[a-z0-9]{4}$/.test(requestedRoomId)
        ? requestedRoomId
        : generateOpaqueRoomId()

    const meeting = await Meeting.create({
      roomId,
      title: title.trim(),
      hostId: session.adminId,
      hostName: session.name || "I-IMPACT Host",
      status: isInstant ? "active" : "scheduled",
      access,
      requireHostApproval: access.requireHostApproval,
      audioOnly: resolvedAudioOnly,
      allowParticipantVideo: resolvedAllowParticipantVideo,
      maxParticipants: 2000,
      scheduledFor: scheduledForDate,
      durationMinutes: Number(durationMinutes) || 45,
      startedAt: isInstant ? new Date() : null,
    })

    // Pre-register creator as admitted host if launching immediately
    let hostParticipantId: string | null = null
    if (isInstant) {
      hostParticipantId = generateOpaqueParticipantId()
      await MeetingParticipant.create({
        meetingId: meeting._id,
        roomId: meeting.roomId,
        participantId: hostParticipantId,
        userId: session.adminId,
        userEmail: session.email,
        displayName: session.name || "I-IMPACT Host",
        role: "host",
        status: "admitted",
        isMuted: false,
        joinedAt: new Date(),
      })
    }

    return NextResponse.json(
      {
        success: true,
        meeting: {
          roomId: meeting.roomId,
          title: meeting.title,
          hostName: meeting.hostName,
          status: meeting.status,
          access: meeting.access,
          requireHostApproval: meeting.requireHostApproval,
          audioOnly: meeting.audioOnly,
          allowParticipantVideo: meeting.allowParticipantVideo,
          scheduledFor: meeting.scheduledFor,
          durationMinutes: meeting.durationMinutes,
        },
        hostParticipantId,
      },
      { status: 201 }
    )
  } catch (error: any) {
    console.error("[Meet Create POST Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to create meeting" },
      { status: 500 }
    )
  }
}
