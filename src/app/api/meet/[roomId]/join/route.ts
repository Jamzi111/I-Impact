import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import {
  getAuthenticatedStaff,
  canControlMeeting,
  evaluateMeetingAccess,
  generateOpaqueParticipantId,
} from "@/lib/meet-auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params
    const body = await request.json().catch(() => ({}))
    const { displayName: rawName, joinMuted = true } = body

    await connectDB()

    const meeting = await Meeting.findOne({ roomId })
    if (!meeting) {
      return NextResponse.json(
        { success: false, error: "Meeting not found." },
        { status: 404 }
      )
    }

    if (meeting.status === "ended") {
      return NextResponse.json(
        { success: false, error: "This meeting has already ended." },
        { status: 400 }
      )
    }

    const session = await getAuthenticatedStaff(request)
    const accessEval = evaluateMeetingAccess(session, meeting)

    if (!accessEval.allowed) {
      return NextResponse.json(
        {
          success: false,
          requiresAuth: accessEval.requiresAuth && !session,
          error:
            accessEval.reason ||
            "You do not have permission to join this meeting.",
        },
        { status: accessEval.requiresAuth && !session ? 401 : 403 }
      )
    }

    const isAdminOrCreator = canControlMeeting(session, meeting)

    const displayName =
      typeof rawName === "string" && rawName.trim()
        ? rawName.trim().slice(0, 80)
        : session?.name || ""

    if (!displayName) {
      return NextResponse.json(
        { success: false, error: "Please enter your display name." },
        { status: 400 }
      )
    }

    // Check capacity (default 2000)
    const activeCount = await MeetingParticipant.countDocuments({
      roomId,
      status: { $in: ["admitted", "waiting"] },
    })
    if (!isAdminOrCreator && activeCount >= (meeting.maxParticipants || 2000)) {
      return NextResponse.json(
        { success: false, error: "This meeting has reached its maximum participant capacity." },
        { status: 403 }
      )
    }

    // If Admin/Host enters a scheduled meeting, transition it to active!
    if (isAdminOrCreator && meeting.status === "scheduled") {
      meeting.status = "active"
      meeting.startedAt = new Date()
      await meeting.save()
    }

    const participantId = generateOpaqueParticipantId()
    const role = isAdminOrCreator ? "host" : "guest"
    const initialStatus =
      isAdminOrCreator || !accessEval.access.requireHostApproval ? "admitted" : "waiting"

    await MeetingParticipant.create({
      meetingId: meeting._id,
      roomId,
      participantId,
      userId: session?.adminId || null,
      userEmail: session?.email || null,
      displayName,
      role,
      status: initialStatus,
      isMuted: Boolean(joinMuted),
      joinedAt: initialStatus === "admitted" ? new Date() : null,
    })

    return NextResponse.json({
      success: true,
      participantId,
      displayName,
      role,
      status: initialStatus,
      canControlRoom: isAdminOrCreator,
    })
  } catch (error: any) {
    console.error("[Meet Join POST Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to join meeting" },
      { status: 500 }
    )
  }
}
