import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Broadcast from "@/models/Broadcast"
import BroadcastComment from "@/models/BroadcastComment"
import BroadcastModeration from "@/models/BroadcastModeration"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import { canModerateBroadcast, checkBroadcastAccess } from "@/lib/broadcast-auth"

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
      return NextResponse.json({ error: "Access denied." }, { status: 403 })
    }

    const comments = await BroadcastComment.find({
      broadcastId,
      isDeleted: false,
    })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean()

    return NextResponse.json({ comments })
  } catch (error) {
    console.error("GET /api/live/[broadcastId]/comments error:", error)
    return NextResponse.json(
      { error: "Failed to load comments." },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { broadcastId } = await context.params
    await connectDB()

    const broadcast = await Broadcast.findOne({ broadcastId }).lean()
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    if (!broadcast.allowComments) {
      return NextResponse.json(
        { error: "Comments are disabled for this broadcast." },
        { status: 403 }
      )
    }

    const user = await getAuthenticatedStaff(request)
    const accessCheck = checkBroadcastAccess(broadcast, user)
    if (!accessCheck.allowed) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 })
    }

    const body = await request.json()
    const message = typeof body.message === "string" ? body.message.trim() : ""
    if (!message) {
      return NextResponse.json(
        { error: "Comment message is required." },
        { status: 400 }
      )
    }

    const senderId =
      typeof body.senderId === "string" && body.senderId.trim()
        ? body.senderId.trim()
        : user
        ? `staff-${user.adminId}`
        : "viewer-anon"

    const moderation = await BroadcastModeration.findOne({
      broadcastId,
      participantId: senderId,
    }).lean()

    if (moderation) {
      return NextResponse.json(
        { error: "You have been muted or blocked from commenting." },
        { status: 403 }
      )
    }

    const senderName = user
      ? user.name
      : typeof body.senderName === "string" && body.senderName.trim()
      ? body.senderName.trim()
      : "Guest Viewer"

    const senderRole = user
      ? canModerateBroadcast(user, broadcast)
        ? "moderator"
        : "member"
      : "viewer"

    const comment = await BroadcastComment.create({
      broadcastId,
      senderId,
      senderName,
      senderRole,
      message: message.slice(0, 500),
    })

    return NextResponse.json({ comment }, { status: 201 })
  } catch (error) {
    console.error("POST /api/live/[broadcastId]/comments error:", error)
    return NextResponse.json(
      { error: "Failed to post comment." },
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
    const broadcast = await Broadcast.findOne({ broadcastId }).lean()
    if (!broadcast) {
      return NextResponse.json({ error: "Broadcast not found." }, { status: 404 })
    }

    if (!canModerateBroadcast(user, broadcast)) {
      return NextResponse.json(
        { error: "You do not have permission to delete comments." },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const commentId = searchParams.get("commentId")
    if (!commentId) {
      return NextResponse.json(
        { error: "commentId is required." },
        { status: 400 }
      )
    }

    await BroadcastComment.updateOne(
      { _id: commentId, broadcastId },
      { isDeleted: true, deletedBy: user.adminId }
    )

    return NextResponse.json({ deleted: true, commentId })
  } catch (error) {
    console.error("DELETE /api/live/[broadcastId]/comments error:", error)
    return NextResponse.json(
      { error: "Failed to delete comment." },
      { status: 500 }
    )
  }
}
