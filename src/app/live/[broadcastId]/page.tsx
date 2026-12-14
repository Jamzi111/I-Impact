import { BroadcastRoom } from "@/components/live/BroadcastRoom"

export default async function LiveBroadcastPage({
  params,
}: {
  params: Promise<{ broadcastId: string }>
}) {
  const { broadcastId } = await params
  return <BroadcastRoom broadcastId={broadcastId} />
}
