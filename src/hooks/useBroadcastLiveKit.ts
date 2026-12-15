"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  ConnectionState,
  LocalVideoTrack,
  RemoteParticipant,
  RemoteTrack,
  Room,
  RoomEvent,
  Track,
  VideoPresets,
} from "livekit-client"
import type { BroadcastParticipantRole } from "@/lib/livekit"

export type BroadcastConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error"

export type BroadcastDataEvent =
  | {
      type: "comment"
      comment: {
        _id: string
        senderId: string
        senderName: string
        senderRole: string
        message: string
        createdAt: string
      }
    }
  | { type: "comment_deleted"; commentId: string }
  | { type: "reaction"; id: string; emoji: string; senderName: string }

interface UseBroadcastLiveKitOptions {
  url: string | null
  token: string | null
  role: BroadcastParticipantRole
  enabled?: boolean
  onDataEvent?: (event: BroadcastDataEvent) => void
}

export function useBroadcastLiveKit({
  url,
  token,
  role,
  enabled = true,
  onDataEvent,
}: UseBroadcastLiveKitOptions) {
  const roomRef = useRef<Room | null>(null)
  const onDataEventRef = useRef(onDataEvent)
  onDataEventRef.current = onDataEvent
  const [status, setStatus] = useState<BroadcastConnectionStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  const [viewerCount, setViewerCount] = useState<number>(0)
  const [isCameraOn, setIsCameraOn] = useState<boolean>(false)
  const [isMicOn, setIsMicOn] = useState<boolean>(false)
  const [localVideoTrack, setLocalVideoTrack] = useState<LocalVideoTrack | null>(null)
  const [remoteVideoTracks, setRemoteVideoTracks] = useState<
    Array<{ participantId: string; track: RemoteTrack }>
  >([])
  const [remoteAudioTracks, setRemoteAudioTracks] = useState<
    Array<{ participantId: string; track: RemoteTrack }>
  >([])

  const canPublish = role === "host" || role === "guest_speaker"

  const updateParticipantCount = useCallback((room: Room) => {
    setViewerCount(room.remoteParticipants.size + 1)
  }, [])

  useEffect(() => {
    if (!enabled || !url || !token) return

    let cancelled = false
    const room = new Room({
      adaptiveStream: false,
      dynacast: true,
      videoCaptureDefaults: {
        resolution: VideoPresets.h1080.resolution,
      },
      publishDefaults: {
        videoEncoding: VideoPresets.h1080.encoding,
        simulcast: false,
      },
    })
    roomRef.current = room

    const handleTrackSubscribed = (
      track: RemoteTrack,
      _publication: unknown,
      participant: RemoteParticipant
    ) => {
      if (track.kind === Track.Kind.Video) {
        setRemoteVideoTracks((prev) => [
          ...prev.filter((t) => t.participantId !== participant.identity),
          { participantId: participant.identity, track },
        ])
      } else if (track.kind === Track.Kind.Audio) {
        setRemoteAudioTracks((prev) => [
          ...prev.filter((t) => t.participantId !== participant.identity),
          { participantId: participant.identity, track },
        ])
      }
    }

    const handleTrackUnsubscribed = (
      track: RemoteTrack,
      _publication: unknown,
      participant: RemoteParticipant
    ) => {
      if (track.kind === Track.Kind.Video) {
        setRemoteVideoTracks((prev) =>
          prev.filter((t) => t.participantId !== participant.identity)
        )
      } else if (track.kind === Track.Kind.Audio) {
        setRemoteAudioTracks((prev) =>
          prev.filter((t) => t.participantId !== participant.identity)
        )
      }
    }

    const handleDataReceived = (payload: Uint8Array) => {
      try {
        const text = new TextDecoder().decode(payload)
        const parsed = JSON.parse(text) as BroadcastDataEvent
        if (parsed && typeof parsed.type === "string") {
          onDataEventRef.current?.(parsed)
        }
      } catch {
        // Ignore malformed data packets
      }
    }

    room.on(RoomEvent.TrackSubscribed, handleTrackSubscribed)
    room.on(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed)
    room.on(RoomEvent.DataReceived, handleDataReceived)
    room.on(RoomEvent.ParticipantConnected, () => updateParticipantCount(room))
    room.on(RoomEvent.ParticipantDisconnected, () => updateParticipantCount(room))
    room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
      if (cancelled) return
      if (state === ConnectionState.Connected) setStatus("connected")
      else if (state === ConnectionState.Reconnecting) setStatus("reconnecting")
      else if (state === ConnectionState.Disconnected) setStatus("disconnected")
    })

    const connect = async () => {
      try {
        setStatus("connecting")
        setError(null)
        await room.connect(url, token)
        if (cancelled) {
          await room.disconnect()
          return
        }
        setStatus("connected")
        updateParticipantCount(room)

        if (canPublish) {
          await room.localParticipant.setCameraEnabled(true)
          await room.localParticipant.setMicrophoneEnabled(true)
          setIsCameraOn(true)
          setIsMicOn(true)

          const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera)
          if (camPub?.videoTrack) {
            setLocalVideoTrack(camPub.videoTrack as LocalVideoTrack)
          }
        }
      } catch (err) {
        if (!cancelled) {
          setStatus("error")
          setError(err instanceof Error ? err.message : "Failed to connect to broadcast.")
        }
      }
    }

    connect()

    return () => {
      cancelled = true
      room.off(RoomEvent.TrackSubscribed, handleTrackSubscribed)
      room.off(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed)
      room.off(RoomEvent.DataReceived, handleDataReceived)
      room.disconnect()
      roomRef.current = null
      setLocalVideoTrack(null)
      setRemoteVideoTracks([])
      setRemoteAudioTracks([])
    }
  }, [url, token, enabled, canPublish, updateParticipantCount])

  const toggleCamera = useCallback(async () => {
    const room = roomRef.current
    if (!room || !canPublish) return
    const next = !isCameraOn
    await room.localParticipant.setCameraEnabled(next)
    setIsCameraOn(next)
    if (next) {
      const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera)
      setLocalVideoTrack((camPub?.videoTrack as LocalVideoTrack) || null)
    } else {
      setLocalVideoTrack(null)
    }
  }, [canPublish, isCameraOn])

  const toggleMic = useCallback(async () => {
    const room = roomRef.current
    if (!room || !canPublish) return
    const next = !isMicOn
    await room.localParticipant.setMicrophoneEnabled(next)
    setIsMicOn(next)
  }, [canPublish, isMicOn])

  const sendDataEvent = useCallback(async (event: BroadcastDataEvent) => {
    const room = roomRef.current
    if (!room) return
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(event))
      await room.localParticipant.publishData(bytes, { reliable: true })
    } catch {
      // Ignore if data publishing is restricted
    }
  }, [])

  const disconnect = useCallback(async () => {
    if (roomRef.current) {
      await roomRef.current.disconnect()
      roomRef.current = null
      setStatus("disconnected")
    }
  }, [])

  return {
    room: roomRef.current,
    status,
    error,
    viewerCount,
    isCameraOn,
    isMicOn,
    localVideoTrack,
    remoteVideoTracks,
    remoteAudioTracks,
    toggleCamera,
    toggleMic,
    sendDataEvent,
    disconnect,
  }
}
