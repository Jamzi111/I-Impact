import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import { getAuthenticatedStaff, canControlMeeting } from "@/lib/meet-auth"
import { removeLiveKitParticipant } from "@/lib/livekit"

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
        { success: false, error: "Only administrators or the meeting host can remove participants." },
        { status: 403 }
      )
    }

    const { participantId } = await request.json()
    if (!participantId) {
      return NextResponse.json({ success: false, error: "participantId is required." }, { status: 400 })
    }

    await MeetingParticipant.findOneAndUpdate(
      { roomId, participantId, role: { $ne: "host" } },
      { $set: { status: "removed", leftAt: new Date() } }
    )

    await removeLiveKitParticipant(roomId, participantId)

    return NextResponse.json({ success: true, participantId })
  } catch (error: any) {
    console.error("[Meet Remove POST Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to remove participant" },
      { status: 500 }
    )
  }
}
