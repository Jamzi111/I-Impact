import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import { getAuthenticatedStaff, canControlMeeting } from "@/lib/meet-auth"
import { muteLiveKitParticipant } from "@/lib/livekit"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params
    const body = await request.json()
    const { participantId, isMuted, muteAll, selfParticipantId } = body

    await connectDB()

    const meeting = await Meeting.findOne({ roomId }).lean()
    if (!meeting) {
      return NextResponse.json({ success: false, error: "Meeting not found." }, { status: 404 })
    }

    const session = await getAuthenticatedStaff(request)
    const isAdminOrCreator = canControlMeeting(session, meeting)

    // Bulk mute all guests (Admin / Host only)
    if (muteAll) {
      if (!isAdminOrCreator) {
        return NextResponse.json(
          { success: false, error: "Only administrators or the meeting host can mute all participants." },
          { status: 403 }
        )
      }
      const guests = await MeetingParticipant.find({
        roomId,
        status: "admitted",
        role: { $ne: "host" },
      })
        .select("participantId")
        .lean()

      await MeetingParticipant.updateMany(
        { roomId, status: "admitted", role: { $ne: "host" } },
        { $set: { isMuted: true } }
      )

      await Promise.all(
        guests.map((g) => muteLiveKitParticipant(roomId, g.participantId, true))
      )
      return NextResponse.json({ success: true, muteAll: true })
    }

    if (!participantId) {
      return NextResponse.json({ success: false, error: "participantId is required." }, { status: 400 })
    }

    // Participants can toggle their own mute; only Admin/Host can mute someone else
    const isSelfToggle = selfParticipantId && selfParticipantId === participantId
    if (!isSelfToggle && !isAdminOrCreator) {
      return NextResponse.json(
        { success: false, error: "You do not have permission to mute another participant." },
        { status: 403 }
      )
    }

    const updated = await MeetingParticipant.findOneAndUpdate(
      { roomId, participantId, status: "admitted" },
      { $set: { isMuted: Boolean(isMuted) } },
      { new: true }
    )

    if (!updated) {
      return NextResponse.json({ success: false, error: "Participant not found." }, { status: 404 })
    }

    await muteLiveKitParticipant(roomId, participantId, updated.isMuted)

    return NextResponse.json({
      success: true,
      participantId,
      isMuted: updated.isMuted,
    })
  } catch (error: any) {
    console.error("[Meet Mute POST Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to update mute state" },
      { status: 500 }
    )
  }
}
