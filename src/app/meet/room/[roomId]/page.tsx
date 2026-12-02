import React from "react"
import { MeetingRoom } from "@/components/meet"

export const metadata = {
  title: "Voice Room | I-IMPACT Meet",
  description: "Live voice meeting room on I-IMPACT Meet.",
}

export default async function MeetRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>
}) {
  const { roomId } = await params
  return <MeetingRoom roomId={roomId} />
}
