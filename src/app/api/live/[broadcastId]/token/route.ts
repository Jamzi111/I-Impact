import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Broadcast from "@/models/Broadcast"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import {
  canControlBroadcast,
  canModerateBroadcast,
  checkBroadcastAccess,
} from "@/lib/broadcast-auth"
import {
  BroadcastParticipantRole,
  createBroadcastLiveKitToken,
} from "@/lib/livekit"

type RouteContext = { params: Promise<{ broadcastId: string }> }

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { broadcastId } = await context.params
    await connectDB()

    const broadcast = await Broadcast.findOne({ broadcastId }).lean()
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    if (broadcast.status === "ended") {
      return NextResponse.json(
        { error: "This broadcast has already ended." },
        { status: 410 }
      )
    }

    const user = await getAuthenticatedStaff(request)
    const accessCheck = checkBroadcastAccess(broadcast, user)
    if (!accessCheck.allowed) {
      return NextResponse.json(
        { error: accessCheck.reason || "Access denied." },
        { status: user ? 403 : 401 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const requestedName =
      typeof body.displayName === "string" ? body.displayName.trim() : ""

    let role: BroadcastParticipantRole = "viewer"
    if (canControlBroadcast(user, broadcast)) {
      role = "host"
    } else if (canModerateBroadcast(user, broadcast)) {
      role = "moderator"
    }

    const participantId = user
      ? `staff-${user.adminId}`
      : `viewer-${crypto.randomBytes(6).toString("hex")}`

    const displayName = user
      ? user.name
      : requestedName || "Guest Viewer"

    const { token, url } = await createBroadcastLiveKitToken({
      roomId: broadcast.roomId,
      participantId,
      displayName,
      role,
    })

    return NextResponse.json({
      token,
      url,
      roomId: broadcast.roomId,
      participantId,
      displayName,
      role,
    })
  } catch (error) {
    console.error("POST /api/live/[broadcastId]/token error:", error)
    return NextResponse.json(
      { error: "Failed to generate broadcast token." },
      { status: 500 }
    )
  }
}
