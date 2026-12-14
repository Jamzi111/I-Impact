import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"
import connectDB from "@/lib/mongodb"
import MeetingRecording from "@/models/MeetingRecording"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import {
  canDownloadRecording,
  canViewRecording,
  createPresignedRecordingUrl,
  deleteB2RecordingObject,
} from "@/lib/egress"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid recording ID." }, { status: 400 })
    }

    const session = await getAuthenticatedStaff(request)
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required." }, { status: 401 })
    }

    await connectDB()
    const recording = await MeetingRecording.findById(id)
    if (!recording) {
      return NextResponse.json({ success: false, error: "Recording not found." }, { status: 404 })
    }

    const body = await request.json().catch(() => ({}))
    const { action = "view" } = body as { action?: "view" | "download" }

    if (action === "download") {
      if (!canDownloadRecording(session, recording)) {
        return NextResponse.json(
          { success: false, error: "You do not have permission to download this recording." },
          { status: 403 }
        )
      }
    } else if (!canViewRecording(session, recording)) {
      return NextResponse.json(
        { success: false, error: "You do not have permission to view this recording." },
        { status: 403 }
      )
    }

    if (recording.status !== "completed") {
      return NextResponse.json(
        { success: false, error: "This recording is not yet completed and ready for playback." },
        { status: 400 }
      )
    }

    const ext = recording.type === "audio" ? "mp3" : "mp4"
    const safeTitle = recording.meetingTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 50)
    const downloadFilename =
      action === "download"
        ? `${safeTitle || recording.roomId}-${recording.type}.${ext}`
        : undefined

    const url = createPresignedRecordingUrl({
      bucket: recording.bucket,
      fileKey: recording.fileKey,
      expiresInSeconds: 300,
      downloadFilename,
    })

    recording.accessLogs.push({
      userId: session.adminId,
      userName: session.name,
      userEmail: session.email,
      action: action === "download" ? "download" : "view",
      timestamp: new Date(),
    })
    await recording.save()

    return NextResponse.json({
      success: true,
      url,
      expiresInSeconds: 300,
      type: recording.type,
      meetingTitle: recording.meetingTitle,
    })
  } catch (error: unknown) {
    console.error("[Recording Access POST Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to generate recording URL.",
      },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid recording ID." }, { status: 400 })
    }

    const session = await getAuthenticatedStaff(request)
    if (!session || session.role !== "superadmin") {
      return NextResponse.json(
        { success: false, error: "Only Super Administrators can manage recording access policies." },
        { status: 403 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const { allowedAdminIds, allowHostView, allowHostDownload, retentionDeleteAt } = body as {
      allowedAdminIds?: string[]
      allowHostView?: boolean
      allowHostDownload?: boolean
      retentionDeleteAt?: string | null
    }

    await connectDB()
    const recording = await MeetingRecording.findById(id)
    if (!recording) {
      return NextResponse.json({ success: false, error: "Recording not found." }, { status: 404 })
    }

    if (Array.isArray(allowedAdminIds)) {
      recording.accessPolicy.allowedAdminIds = Array.from(
        new Set(allowedAdminIds.filter((x) => typeof x === "string" && x.trim().length > 0))
      )
    }
    if (typeof allowHostView === "boolean") {
      recording.accessPolicy.allowHostView = allowHostView
    }
    if (typeof allowHostDownload === "boolean") {
      recording.accessPolicy.allowHostDownload = allowHostDownload
    }
    if (retentionDeleteAt !== undefined) {
      recording.retentionDeleteAt = retentionDeleteAt ? new Date(retentionDeleteAt) : null
    }

    await recording.save()

    return NextResponse.json({
      success: true,
      accessPolicy: recording.accessPolicy,
      retentionDeleteAt: recording.retentionDeleteAt,
    })
  } catch (error: unknown) {
    console.error("[Recording Policy PATCH Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to update recording permissions.",
      },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: "Invalid recording ID." }, { status: 400 })
    }

    const session = await getAuthenticatedStaff(request)
    if (!session || session.role !== "superadmin") {
      return NextResponse.json(
        { success: false, error: "Only Super Administrators can delete recordings." },
        { status: 403 }
      )
    }

    await connectDB()
    const recording = await MeetingRecording.findById(id)
    if (!recording) {
      return NextResponse.json({ success: false, error: "Recording not found." }, { status: 404 })
    }

    if (recording.fileKey) {
      await deleteB2RecordingObject({
        bucket: recording.bucket,
        fileKey: recording.fileKey,
      })
    }

    await MeetingRecording.findByIdAndDelete(id)

    return NextResponse.json({
      success: true,
      message: "Recording deleted from storage and database.",
    })
  } catch (error: unknown) {
    console.error("[Recording DELETE Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to delete recording.",
      },
      { status: 500 }
    )
  }
}