import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Broadcast from "@/models/Broadcast"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import { buildBroadcastAccessConfig, canCreateBroadcast } from "@/lib/broadcast-auth"

export async function GET(request: NextRequest) {
  try {
    await connectDB()
    const user = await getAuthenticatedStaff(request)
    const { searchParams } = new URL(request.url)
    const statusParam = searchParams.get("status")

    const query: Record<string, unknown> = {}

    if (user) {
      if (statusParam && ["scheduled", "live", "ended"].includes(statusParam)) {
        query.status = statusParam
      }
    } else {
      query.isPublicListed = true
      query["access.mode"] = "public"
      query.status = statusParam && ["scheduled", "live"].includes(statusParam)
        ? statusParam
        : { $in: ["live", "scheduled"] }
    }

    const broadcasts = await Broadcast.find(query)
      .sort({ status: 1, scheduledFor: 1, createdAt: -1 })
      .limit(50)
      .lean()

    return NextResponse.json({ broadcasts })
  } catch (error) {
    console.error("GET /api/live error:", error)
    return NextResponse.json(
      { error: "Failed to load broadcasts." },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedStaff(request)
    if (!canCreateBroadcast(user)) {
      return NextResponse.json(
        { error: "You do not have permission to create a broadcast." },
        { status: 403 }
      )
    }

    const body = await request.json()
    const title = typeof body.title === "string" ? body.title.trim() : ""
    if (!title) {
      return NextResponse.json(
        { error: "Broadcast title is required." },
        { status: 400 }
      )
    }

    await connectDB()

    const shortId = crypto.randomBytes(5).toString("hex")
    const broadcastId = `live-${shortId}`
    const roomId = `live-room-${shortId}`

    const access = buildBroadcastAccessConfig(body.access)
    const moderatorIds = Array.isArray(body.moderatorIds)
      ? body.moderatorIds.map((id: unknown) => String(id).trim()).filter(Boolean)
      : []

    const scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null
    const goLiveNow = Boolean(body.goLiveNow)

    const broadcast = await Broadcast.create({
      broadcastId,
      roomId,
      title,
      description: typeof body.description === "string" ? body.description.trim() : "",
      hostId: user!.adminId,
      hostName: user!.name,
      moderatorIds,
      status: goLiveNow ? "live" : "scheduled",
      access,
      isPublicListed: body.isPublicListed !== undefined ? Boolean(body.isPublicListed) : access.mode === "public",
      allowComments: body.allowComments !== undefined ? Boolean(body.allowComments) : true,
      allowReactions: body.allowReactions !== undefined ? Boolean(body.allowReactions) : true,
      scheduledFor: scheduledFor && !isNaN(scheduledFor.getTime()) ? scheduledFor : null,
      startedAt: goLiveNow ? new Date() : null,
    })

    return NextResponse.json({ broadcast }, { status: 201 })
  } catch (error) {
    console.error("POST /api/live error:", error)
    return NextResponse.json(
      { error: "Failed to create broadcast." },
      { status: 500 }
    )
  }
}
