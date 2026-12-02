import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import { getAuthenticatedStaff, canControlMeeting } from "@/lib/meet-auth"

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
    const isAdminOrCreator = canControlMeeting(session, meeting)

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

    return NextResponse.json({
      success: true,
      canControlRoom: isAdminOrCreator,
      staffName: session?.name || null,
      meeting: {
        roomId: meeting.roomId,
        title: meeting.title,
        hostName: meeting.hostName,
        status: meeting.status,
        requireHostApproval: meeting.requireHostApproval,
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
