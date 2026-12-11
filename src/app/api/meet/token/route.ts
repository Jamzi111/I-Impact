import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Meeting from "@/models/Meeting"
import MeetingParticipant from "@/models/MeetingParticipant"
import { createLiveKitToken } from "@/lib/livekit"
import {
  getAuthenticatedStaff,
  normalizeMeetingAccess,
  verifyParticipantAccess,
} from "@/lib/meet-auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const { roomId, participantId } = body as {
      roomId?: string
      participantId?: string
    }

    if (!roomId || !participantId) {
      return NextResponse.json(
        { success: false, error: "roomId and participantId are required." },
        { status: 400 }
      )
    }

    await connectDB()

    const meeting = await Meeting.findOne({ roomId })
      .select("status hostId access requireHostApproval audioOnly allowParticipantVideo")
      .lean()
    if (!meeting) {
      return NextResponse.json(
        { success: false, error: "Meeting not found." },
        { status: 404 }
      )
    }

    if (meeting.status === "ended") {
      return NextResponse.json(
        { success: false, error: "This meeting has already ended." },
        { status: 400 }
      )
    }

    // SECURITY RULE: Only admitted participants may receive a LiveKit room token
    const participant = await MeetingParticipant.findOne({
      roomId,
      participantId,
      status: "admitted",
    })
      .select("participantId userId userEmail displayName role")
      .lean()

    if (!participant) {
      return NextResponse.json(
        { success: false, error: "You are not admitted to this meeting room." },
        { status: 403 }
      )
    }

    // SECURITY RULE: Re-verify meeting access policy before issuing a LiveKit token
    const access = normalizeMeetingAccess(meeting)
    if (access.requireAuthentication) {
      const session = await getAuthenticatedStaff(request)
      if (!session || !participant.userId || session.adminId !== participant.userId) {
        return NextResponse.json(
          { success: false, error: "Authentication is required to obtain a token for this restricted meeting." },
          { status: 401 }
        )
      }

      const policyCheck = await verifyParticipantAccess(participant, meeting)
      if (!policyCheck.allowed) {
        return NextResponse.json(
          { success: false, error: policyCheck.reason || "Access policy verification failed." },
          { status: 403 }
        )
      }
    }

    const { token, url } = await createLiveKitToken({
      roomId,
      participantId: participant.participantId,
      displayName: participant.displayName,
      role: participant.role,
      audioOnly: meeting.audioOnly !== false,
      allowParticipantVideo: Boolean(meeting.allowParticipantVideo ?? meeting.audioOnly === false),
    })

    return NextResponse.json({
      success: true,
      token,
      url,
    })
  } catch (error: unknown) {
    console.error("[Meet Token POST Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to generate LiveKit token.",
      },
      { status: 500 }
    )
  }
}
