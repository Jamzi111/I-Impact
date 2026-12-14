import { NextRequest, NextResponse } from "next/server"
import { WebhookReceiver } from "livekit-server-sdk"
import connectDB from "@/lib/mongodb"
import MeetingRecording from "@/models/MeetingRecording"
import { getLiveKitConfig } from "@/lib/livekit"
import { syncRecordingFromEgressInfo } from "@/lib/egress"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(request: NextRequest) {
  try {
    const config = getLiveKitConfig()
    if (!config) {
      return NextResponse.json(
        { success: false, error: "LiveKit credentials are not configured." },
        { status: 503 }
      )
    }

    // Preserve exact raw body before any JSON parsing for LiveKit signature verification
    const rawBody = await request.text()
    const authHeader =
      request.headers.get("authorization") ||
      request.headers.get("authorize") ||
      undefined

    const receiver = new WebhookReceiver(config.apiKey, config.apiSecret)
    const event = await receiver.receive(rawBody, authHeader)

    if (
      event.egressInfo &&
      (event.event === "egress_started" ||
        event.event === "egress_updated" ||
        event.event === "egress_ended")
    ) {
      await connectDB()
      const recording = await MeetingRecording.findOne({
        egressId: event.egressInfo.egressId,
      })

      if (recording) {
        await syncRecordingFromEgressInfo(recording, event.egressInfo)
      }
    }

    return NextResponse.json({ success: true, event: event.event })
  } catch (error: unknown) {
    console.error("[LiveKit Recording Webhook Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Invalid webhook signature or payload.",
      },
      { status: 401 }
    )
  }
}