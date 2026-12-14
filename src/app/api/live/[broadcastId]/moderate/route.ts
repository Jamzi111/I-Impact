import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Broadcast from "@/models/Broadcast"
import BroadcastModeration from "@/models/BroadcastModeration"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import { canModerateBroadcast } from "@/lib/broadcast-auth"
import { removeLiveKitParticipant } from "@/lib/livekit"

type RouteContext = { params: Promise<{ broadcastId: string }> }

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

    if (!canModerateBroadcast(user, broadcast)) {
      return NextResponse.json(
        { error: "You do not have permission to moderate this broadcast." },
        { status: 403 }
      )
    }

    const body = await request.json()
    const participantId =
      typeof body.participantId === "string" ? body.participantId.trim() : ""
    const participantName =
      typeof body.participantName === "string" ? body.participantName.trim() : "Viewer"
    const action = body.action

    if (!participantId || !["mute", "block", "unmute"].includes(action)) {
      return NextResponse.json(
        { error: "participantId and valid action (mute, block, unmute) are required." },
        { status: 400 }
      )
    }

    if (action === "unmute") {
      await BroadcastModeration.deleteOne({ broadcastId, participantId })
      return NextResponse.json({ status: "unmuted", participantId })
    }

    await BroadcastModeration.findOneAndUpdate(
      { broadcastId, participantId },
      {
        broadcastId,
        participantId,
        participantName,
        action,
        moderatorId: user.adminId,
      },
      { upsert: true, new: true }
    )

    if (action === "block") {
      await removeLiveKitParticipant(broadcast.roomId, participantId)
    }

    return NextResponse.json({ status: action, participantId })
  } catch (error) {
    console.error("POST /api/live/[broadcastId]/moderate error:", error)
    return NextResponse.json(
      { error: "Failed to moderate participant." },
      { status: 500 }
    )
  }
}
