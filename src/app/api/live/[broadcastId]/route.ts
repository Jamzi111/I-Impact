import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Broadcast from "@/models/Broadcast"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import {
  buildBroadcastAccessConfig,
  canControlBroadcast,
  canModerateBroadcast,
  checkBroadcastAccess,
} from "@/lib/broadcast-auth"
import { deleteLiveKitRoom } from "@/lib/livekit"

type RouteContext = { params: Promise<{ broadcastId: string }> }

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { broadcastId } = await context.params
    await connectDB()

    const broadcast = await Broadcast.findOne({ broadcastId }).lean()
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    const user = await getAuthenticatedStaff(request)
    const accessCheck = checkBroadcastAccess(broadcast, user)
    if (!accessCheck.allowed) {
      return NextResponse.json(
        { error: accessCheck.reason || "Access denied." },
        { status: user ? 403 : 401 }
      )
    }

    return NextResponse.json({
      broadcast,
      permissions: {
        canControl: canControlBroadcast(user, broadcast),
        canModerate: canModerateBroadcast(user, broadcast),
      },
    })
  } catch (error) {
    console.error("GET /api/live/[broadcastId] error:", error)
    return NextResponse.json(
      { error: "Failed to load broadcast." },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { broadcastId } = await context.params
    const user = await getAuthenticatedStaff(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
    }

    await connectDB()
    const broadcast = await Broadcast.findOne({ broadcastId })
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    if (!canControlBroadcast(user, broadcast)) {
      return NextResponse.json(
        { error: "You do not have permission to update this broadcast." },
        { status: 403 }
      )
    }

    const body = await request.json()

    if (body.action === "go_live") {
      if (broadcast.status === "ended") {
        return NextResponse.json(
          { error: "Ended broadcasts cannot be restarted." },
          { status: 400 }
        )
      }
      broadcast.status = "live"
      if (!broadcast.startedAt) {
        broadcast.startedAt = new Date()
      }
    } else if (body.action === "end") {
      broadcast.status = "ended"
      broadcast.endedAt = new Date()
      broadcast.viewerCount = 0
      await deleteLiveKitRoom(broadcast.roomId)
    }

    if (typeof body.title === "string" && body.title.trim()) {
      broadcast.title = body.title.trim()
    }
    if (typeof body.description === "string") {
      broadcast.description = body.description.trim()
    }
    if (body.access) {
      broadcast.access = buildBroadcastAccessConfig(body.access)
    }
    if (Array.isArray(body.moderatorIds)) {
      broadcast.moderatorIds = body.moderatorIds
        .map((id: unknown) => String(id).trim())
        .filter(Boolean)
    }
    if (typeof body.isPublicListed === "boolean") {
      broadcast.isPublicListed = body.isPublicListed
    }
    if (typeof body.allowComments === "boolean") {
      broadcast.allowComments = body.allowComments
    }
    if (typeof body.allowReactions === "boolean") {
      broadcast.allowReactions = body.allowReactions
    }

    await broadcast.save()
    return NextResponse.json({ broadcast })
  } catch (error) {
    console.error("PATCH /api/live/[broadcastId] error:", error)
    return NextResponse.json(
      { error: "Failed to update broadcast." },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const { broadcastId } = await context.params
    const user = await getAuthenticatedStaff(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
    }

    await connectDB()
    const broadcast = await Broadcast.findOne({ broadcastId })
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    if (!canControlBroadcast(user, broadcast)) {
      return NextResponse.json(
        { error: "You do not have permission to delete this broadcast." },
        { status: 403 }
      )
    }

    if (broadcast.status === "live") {
      await deleteLiveKitRoom(broadcast.roomId)
    }

    await Broadcast.deleteOne({ _id: broadcast._id })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error("DELETE /api/live/[broadcastId] error:", error)
    return NextResponse.json(
      { error: "Failed to delete broadcast." },
      { status: 500 }
    )
  }
}
