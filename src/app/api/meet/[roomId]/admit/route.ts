import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import {
  getAuthenticatedStaff,
  canControlMeeting,
  verifyParticipantAccess,
} from "@/lib/meet-auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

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
      return NextResponse.json({ success: false, error: "Meeting not found." }, { status: 404 })
    }

    if (!canControlMeeting(session, meeting)) {
      return NextResponse.json(
        { success: false, error: "Only administrators or the meeting host can admit guests." },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { participantId, action = "admit" } = body

    if (!participantId) {
      return NextResponse.json({ success: false, error: "participantId is required." }, { status: 400 })
    }

    const nextStatus = action === "decline" ? "declined" : "admitted"

    // Safeguard: even a host cannot admit someone who does not satisfy the meeting's access policy
    if (nextStatus === "admitted") {
      const candidate = await MeetingParticipant.findOne({
        roomId,
        participantId,
        status: "waiting",
      })
        .select("userId userEmail role")
        .lean()

      if (!candidate) {
        return NextResponse.json(
          { success: false, error: "Waiting participant not found or already processed." },
          { status: 404 }
        )
      }

      const accessCheck = await verifyParticipantAccess(candidate, meeting)
      if (!accessCheck.allowed) {
        return NextResponse.json(
          {
            success: false,
            error:
              accessCheck.reason ||
              "Cannot admit participant: they do not meet this meeting's access policy.",
          },
          { status: 403 }
        )
      }
    }

    const updated = await MeetingParticipant.findOneAndUpdate(
      { roomId, participantId, status: "waiting" },
      {
        $set: {
          status: nextStatus,
          ...(nextStatus === "admitted" ? { joinedAt: new Date() } : {}),
        },
      },
      { new: true }
    )

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Waiting participant not found or already processed." },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      participantId,
      status: updated.status,
    })
  } catch (error: any) {
    console.error("[Meet Admit POST Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to update guest admission" },
      { status: 500 }
    )
  }
}
