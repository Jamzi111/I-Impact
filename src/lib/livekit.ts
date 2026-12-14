import { AccessToken, RoomServiceClient, TrackType, TrackSource } from "livekit-server-sdk"

export function getLiveKitConfig() {
  const url = process.env.LIVEKIT_URL?.trim()
  const apiKey = process.env.LIVEKIT_API_KEY?.trim()
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim()

  if (!url || !apiKey || !apiSecret) {
    return null
  }

  const httpUrl = url
    .replace(/^wss:\/\//i, "https://")
    .replace(/^ws:\/\//i, "http://")

  return { url, httpUrl, apiKey, apiSecret }
}

export async function createLiveKitToken({
  roomId,
  participantId,
  displayName,
  role,
  audioOnly = true,
  allowParticipantVideo = true,
}: {
  roomId: string
  participantId: string
  displayName: string
  role: "host" | "guest"
  audioOnly?: boolean
  allowParticipantVideo?: boolean
}): Promise<{ token: string; url: string }> {
  const config = getLiveKitConfig()
  if (!config) {
    throw new Error("LiveKit credentials are not configured on the server.")
  }

  const canPublishCamera = !audioOnly && (role === "host" || allowParticipantVideo)

  // Use opaque participantId as LiveKit identity (avoid PII in infrastructure logs)
  const at = new AccessToken(config.apiKey, config.apiSecret, {
    identity: participantId,
    name: displayName,
    ttl: "2h",
  })

  at.addGrant({
    roomJoin: true,
    room: roomId,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canPublishSources: canPublishCamera
      ? [TrackSource.MICROPHONE, TrackSource.CAMERA]
      : [TrackSource.MICROPHONE],
    roomAdmin: role === "host",
  })

  const token = await at.toJwt()
  return { token, url: config.url }
}

export type BroadcastParticipantRole = "host" | "moderator" | "guest_speaker" | "viewer"

export async function createBroadcastLiveKitToken({
  roomId,
  participantId,
  displayName,
  role,
  canPublishData = true,
}: {
  roomId: string
  participantId: string
  displayName: string
  role: BroadcastParticipantRole
  canPublishData?: boolean
}): Promise<{ token: string; url: string }> {
  const config = getLiveKitConfig()
  if (!config) {
    throw new Error("LiveKit credentials are not configured on the server.")
  }

  const canPublishMedia = role === "host" || role === "guest_speaker"

  const at = new AccessToken(config.apiKey, config.apiSecret, {
    identity: participantId,
    name: displayName,
    ttl: "4h",
  })

  at.addGrant({
    roomJoin: true,
    room: roomId,
    canPublish: canPublishMedia,
    canSubscribe: true,
    canPublishData,
    canPublishSources: canPublishMedia
      ? [TrackSource.MICROPHONE, TrackSource.CAMERA]
      : [],
    roomAdmin: role === "host",
  })

  const token = await at.toJwt()
  return { token, url: config.url }
}

export function getRoomServiceClient(): RoomServiceClient | null {
  const config = getLiveKitConfig()
  if (!config) return null
  return new RoomServiceClient(config.httpUrl, config.apiKey, config.apiSecret)
}

export async function removeLiveKitParticipant(roomId: string, participantId: string) {
  const client = getRoomServiceClient()
  if (!client) return
  try {
    await client.removeParticipant(roomId, participantId)
  } catch {
    // Participant may not be connected to LiveKit yet
  }
}

export async function deleteLiveKitRoom(roomId: string) {
  const client = getRoomServiceClient()
  if (!client) return
  try {
    await client.deleteRoom(roomId)
  } catch {
    // Room may already be closed or never opened in LiveKit
  }
}

export async function muteLiveKitParticipant(
  roomId: string,
  participantId: string,
  muted: boolean
) {
  const client = getRoomServiceClient()
  if (!client) return
  try {
    const info = await client.getParticipant(roomId, participantId)
    const audioTracks = (info.tracks || []).filter((t) => t.type === TrackType.AUDIO)
    await Promise.all(
      audioTracks.map((t) =>
        client.mutePublishedTrack(roomId, participantId, t.sid, muted).catch(() => {})
      )
    )
  } catch {
    // Participant may not have published audio yet
  }
}
