import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import MeetingRecording from "@/models/MeetingRecording"
import { isRecordingConfigured } from "@/lib/egress"
import {
  getAuthenticatedStaff,
  canControlMeeting,
  evaluateMeetingAccess,
} from "@/lib/meet-auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params
    const callerParticipantId = request.nextUrl.searchParams.get("participantId")?.trim()

    await connectDB()

    const meeting = await Meeting.findOne({ roomId }).lean()
    if (!meeting) {
      return NextResponse.json(
        { success: false, error: "Meeting not found. Please check your invitation link." },
        { status: 404 }
      )
    }

    const session = await getAuthenticatedStaff(request)
    const accessEval = evaluateMeetingAccess(session, meeting)
    const isAdminOrCreator = canControlMeeting(session, meeting) && accessEval.allowed

    if (!accessEval.allowed) {
      return NextResponse.json({
        success: true,
        accessDenied: true,
        requiresAuth: accessEval.requiresAuth && !session,
        accessDeniedReason: accessEval.reason || "You do not have permission to access this meeting.",
        canControlRoom: false,
        staffName: session?.name || null,
        staffEmail: session?.email || null,
        meeting: {
          roomId: meeting.roomId,
          title: meeting.title,
          hostName: meeting.hostName,
          status: meeting.status,
          accessMode: accessEval.access.mode,
          requireHostApproval: accessEval.access.requireHostApproval,
          requireAuthentication: accessEval.access.requireAuthentication,
          audioOnly: meeting.audioOnly !== false,
          allowParticipantVideo: Boolean(meeting.allowParticipantVideo ?? meeting.audioOnly === false),
          startedAt: meeting.startedAt,
          endedAt: meeting.endedAt,
          scheduledFor: meeting.scheduledFor,
        },
        participants: [],
        waitingGuests: [],
        myStatus: null,
      })
    }

    // Fetch admitted participants currently on the call
    const admittedDocs = await MeetingParticipant.find({
      roomId,
      status: "admitted",
    })
      .sort({ joinedAt: 1 })
      .lean()

    const participants = admittedDocs.map((p: any) => ({
      id: p.participantId,
      displayName: p.displayName,
      role: p.role,
      isMuted: Boolean(p.isMuted),
      isSpeaking: false,
      handRaised: Boolean(p.handRaised),
      joinedAt: p.joinedAt
        ? new Date(p.joinedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "",
    }))

    // SECURITY RULE: Only admins / meeting creator receive waiting-room guests!
    let waitingGuests: { id: string; displayName: string; requestedAt: string }[] = []
    if (isAdminOrCreator) {
      const waitingDocs = await MeetingParticipant.find({
        roomId,
        status: "waiting",
      })
        .sort({ createdAt: 1 })
        .lean()

      waitingGuests = waitingDocs.map((w: any) => ({
        id: w.participantId,
        displayName: w.displayName,
        requestedAt: new Date(w.createdAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      }))
    }

    // Check caller's own participant status if polling from lobby/call
    let myStatus: string | null = null
    if (callerParticipantId) {
      const selfDoc = await MeetingParticipant.findOne({
        roomId,
        participantId: callerParticipantId,
      })
        .select("status isMuted role")
        .lean()
      if (selfDoc) {
        myStatus = (selfDoc as any).status
      }
    }

    // Active recording status (visible to all admitted room participants as REC indicator)
    const activeRecordingDoc = await MeetingRecording.findOne({
      roomId,
      status: { $in: ["starting", "recording"] },
    })
      .select("egressId status type startedAt")
      .lean()

    return NextResponse.json({
      success: true,
      accessDenied: false,
      requiresAuth: false,
      canControlRoom: isAdminOrCreator,
      staffName: session?.name || null,
      staffEmail: session?.email || null,
      isRecording: Boolean(activeRecordingDoc),
      recordingStatus: activeRecordingDoc ? (activeRecordingDoc as any).status : null,
      recordingConfigured: isAdminOrCreator ? isRecordingConfigured() : false,
      meeting: {
        roomId: meeting.roomId,
        title: meeting.title,
        hostName: meeting.hostName,
        status: meeting.status,
        accessMode: accessEval.access.mode,
        requireHostApproval: accessEval.access.requireHostApproval,
        requireAuthentication: accessEval.access.requireAuthentication,
        audioOnly: meeting.audioOnly !== false,
        allowParticipantVideo: Boolean(meeting.allowParticipantVideo ?? meeting.audioOnly === false),
        startedAt: meeting.startedAt,
        endedAt: meeting.endedAt,
        scheduledFor: meeting.scheduledFor,
      },
      participants,
      waitingGuests,
      myStatus,
    })
  } catch (error: any) {
    console.error("[Meet Room GET Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch meeting room" },
      { status: 500 }
    )
  }
}
