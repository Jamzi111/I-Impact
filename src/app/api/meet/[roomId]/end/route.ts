import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import { getAuthenticatedStaff, canControlMeeting } from "@/lib/meet-auth"
import { deleteLiveKitRoom } from "@/lib/livekit"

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

    const meeting = await Meeting.findOne({ roomId })
    if (!meeting) {
      return NextResponse.json({ success: false, error: "Meeting not found." }, { status: 404 })
    }

    // SECURITY RULE: Only Admin or the Meeting Creator can end a meeting!
    if (!canControlMeeting(session, meeting)) {
      return NextResponse.json(
        { success: false, error: "Only administrators or the meeting creator can end this meeting." },
        { status: 403 }
      )
    }

    const now = new Date()
    meeting.status = "ended"
    meeting.endedAt = now
    await meeting.save()

    // Mark all active/waiting participants as left
    await MeetingParticipant.updateMany(
      { roomId, status: { $in: ["admitted", "waiting"] } },
      { $set: { status: "left", leftAt: now } }
    )

    await deleteLiveKitRoom(roomId)

    return NextResponse.json({
      success: true,
      roomId,
      endedAt: now,
    })
  } catch (error: any) {
    console.error("[Meet End POST Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to end meeting" },
      { status: 500 }
    )
  }
}
