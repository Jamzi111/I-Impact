import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import MeetingParticipant from "@/models/MeetingParticipant"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await context.params
    const { participantId } = await request.json().catch(() => ({}))

    if (!participantId) {
      return NextResponse.json({ success: false, error: "participantId is required." }, { status: 400 })
    }

    await connectDB()

    await MeetingParticipant.findOneAndUpdate(
      { roomId, participantId, status: { $in: ["admitted", "waiting"] } },
      { $set: { status: "left", leftAt: new Date() } }
    )

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("[Meet Leave POST Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to leave meeting" },
      { status: 500 }
    )
  }
}
