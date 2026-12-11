import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import {
  getAuthenticatedStaff,
  canControlMeeting,
  evaluateMeetingAccess,
  normalizeMeetingAccess,
} from "@/lib/meet-auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

function formatDurationMinutes(startedAt?: Date | null, endedAt?: Date | null): string | undefined {
  if (!startedAt || !endedAt) return undefined
  const mins = Math.max(1, Math.round((endedAt.getTime() - startedAt.getTime()) / 60000))
  return `${mins}m`
}

export async function GET(request: NextRequest) {
  try {
    await connectDB()
    const user = await getAuthenticatedStaff(request)

    const allMeetings = await Meeting.find().sort({ createdAt: -1 }).limit(50).lean()

    // Filter meetings by visibility:
    // - Open ("everyone") meetings are visible to all.
    // - Restricted meetings are visible only to eligible users or admins/controllers.
    const meetings = allMeetings.filter((m: any) => {
      if (canControlMeeting(user, m)) return true
      return evaluateMeetingAccess(user, m).allowed
    })

    // Count active/admitted or total joined participants per room
    const roomIds = meetings.map((m: any) => m.roomId)
    const countsAgg = await MeetingParticipant.aggregate([
      {
        $match: {
          roomId: { $in: roomIds },
          status: { $in: ["admitted", "left"] },
        },
      },
      {
        $group: {
          _id: { roomId: "$roomId", status: "$status" },
          count: { $sum: 1 },
        },
      },
    ])

    const activeCountMap: Record<string, number> = {}
    const totalCountMap: Record<string, number> = {}

    for (const row of countsAgg) {
      const rId = row._id.roomId
      totalCountMap[rId] = (totalCountMap[rId] || 0) + row.count
      if (row._id.status === "admitted") {
        activeCountMap[rId] = (activeCountMap[rId] || 0) + row.count
      }
    }

    const upcoming = meetings
      .filter((m: any) => m.status === "active" || m.status === "scheduled")
      .map((m: any) => {
        const access = normalizeMeetingAccess(m)
        return {
          roomId: m.roomId,
          title: m.title,
          hostName: m.hostName,
          status: m.status,
          accessMode: access.mode,
          requireHostApproval: access.requireHostApproval,
          audioOnly: m.audioOnly !== false,
          allowParticipantVideo: Boolean(m.allowParticipantVideo ?? m.audioOnly === false),
          participantCount: activeCountMap[m.roomId] || 0,
          createdAt: new Date(m.createdAt).toLocaleDateString([], {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          scheduledFor:
            m.status === "active"
              ? "Live Now"
              : m.scheduledFor
              ? `${new Date(m.scheduledFor).toLocaleString([], {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })} (${m.durationMinutes || 45}m)`
              : "Scheduled",
        }
      })

    const previous = meetings
      .filter((m: any) => m.status === "ended")
      .map((m: any) => {
        const access = normalizeMeetingAccess(m)
        return {
          roomId: m.roomId,
          title: m.title,
          hostName: m.hostName,
          status: m.status,
          accessMode: access.mode,
          requireHostApproval: access.requireHostApproval,
          audioOnly: m.audioOnly !== false,
          allowParticipantVideo: Boolean(m.allowParticipantVideo ?? m.audioOnly === false),
          participantCount: totalCountMap[m.roomId] || 0,
          createdAt: new Date(m.endedAt || m.createdAt).toLocaleDateString([], {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          durationLabel:
            formatDurationMinutes(
              m.startedAt ? new Date(m.startedAt) : null,
              m.endedAt ? new Date(m.endedAt) : null
            ) || `${m.durationMinutes || 45}m`,
        }
      })

    return NextResponse.json({
      success: true,
      upcoming,
      previous,
    })
  } catch (error: any) {
    console.error("[Meet List GET Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load meetings" },
      { status: 500 }
    )
  }
}
