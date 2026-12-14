import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import MeetingRecording from "@/models/MeetingRecording"
import { getAuthenticatedStaff } from "@/lib/meet-auth"
import {
  canDownloadRecording,
  canViewRecording,
  isRecordingConfigured,
  listRoomEgresses,
  syncRecordingFromEgressInfo,
} from "@/lib/egress"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(request: NextRequest) {
  try {
    const session = await getAuthenticatedStaff(request)
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      )
    }

    await connectDB()

    const query =
      session.role === "superadmin"
        ? {}
        : session.role === "admin"
        ? {
            $or: [
              { "accessPolicy.allowedAdminIds": session.adminId },
              { hostId: session.adminId },
            ],
          }
        : { hostId: session.adminId }

    const docs = await MeetingRecording.find(query)
      .sort({ createdAt: -1 })
      .limit(100)

    // Sync any in-progress recordings against LiveKit Egress API
    const inFlightRoomIds = Array.from(
      new Set(
        docs
          .filter((d) => ["starting", "recording", "ending"].includes(d.status))
          .map((d) => d.roomId)
      )
    )

    if (inFlightRoomIds.length > 0 && isRecordingConfigured()) {
      await Promise.all(
        inFlightRoomIds.map(async (rId) => {
          try {
            const egresses = await listRoomEgresses(rId)
            const byId = new Map(egresses.map((e) => [e.egressId, e]))
            await Promise.all(
              docs
                .filter((d) => d.roomId === rId)
                .map(async (d) => {
                  const info = byId.get(d.egressId)
                  if (info) await syncRecordingFromEgressInfo(d, info)
                })
            )
          } catch {
            // Non-fatal if LiveKit room has expired
          }
        })
      )
    }

    const visibleRecordings = docs
      .filter((rec) => session.role === "superadmin" || canViewRecording(session, rec))
      .map((rec) => ({
        id: String(rec._id),
        roomId: rec.roomId,
        meetingTitle: rec.meetingTitle,
        hostId: rec.hostId,
        egressId: rec.egressId,
        type: rec.type,
        status: rec.status,
        fileKey: rec.fileKey,
        durationSeconds: rec.durationSeconds,
        fileSizeBytes: rec.fileSizeBytes,
        errorMessage: rec.errorMessage,
        startedBy: rec.startedBy,
        stoppedBy: rec.stoppedBy,
        startedAt: rec.startedAt || rec.createdAt,
        endedAt: rec.endedAt,
        retentionDeleteAt: rec.retentionDeleteAt || null,
        canView: canViewRecording(session, rec),
        canDownload: canDownloadRecording(session, rec),
        canManagePolicy: session.role === "superadmin",
        accessPolicy:
          session.role === "superadmin"
            ? {
                allowSuperAdmin: rec.accessPolicy?.allowSuperAdmin !== false,
                allowedAdminIds: rec.accessPolicy?.allowedAdminIds || [],
                allowHostView: Boolean(rec.accessPolicy?.allowHostView),
                allowHostDownload: Boolean(rec.accessPolicy?.allowHostDownload),
              }
            : undefined,
        accessLogs:
          session.role === "superadmin"
            ? (rec.accessLogs || []).slice(-20).reverse()
            : undefined,
      }))

    return NextResponse.json({
      success: true,
      currentRole: session.role,
      recordings: visibleRecordings,
    })
  } catch (error: unknown) {
    console.error("[Meet Recordings List GET Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to load recordings.",
      },
      { status: 500 }
    )
  }
}