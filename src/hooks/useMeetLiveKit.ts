"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import {
  Room,
  RoomEvent,
  Track,
  ConnectionState,
  Participant,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteParticipant,
} from "livekit-client"

interface UseMeetLiveKitOptions {
  roomId: string
  selfParticipantId: string | null
  isInCall: boolean
  isMuted: boolean
  selectedMicId?: string
}

export function useMeetLiveKit({
  roomId,
  selfParticipantId,
  isInCall,
  isMuted,
  selectedMicId,
}: UseMeetLiveKitOptions) {
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    ConnectionState.Disconnected
  )
  const [micError, setMicError] = useState<string | null>(null)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(() => new Set())

  const roomRef = useRef<Room | null>(null)
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map())
  const isMutedRef = useRef(isMuted)
  isMutedRef.current = isMuted

  const detachAllAudio = useCallback(() => {
    audioElsRef.current.forEach((el) => {
      el.pause()
      el.srcObject = null
      el.remove()
    })
    audioElsRef.current.clear()
  }, [])

  const unlockAudio = useCallback(async () => {
    const room = roomRef.current
    if (room) {
      try {
        await room.startAudio()
        setAudioBlocked(!room.canPlaybackAudio)
      } catch {
        setAudioBlocked(true)
      }
    }
    audioElsRef.current.forEach((el) => {
      el.play().catch(() => setAudioBlocked(true))
    })
  }, [])

  useEffect(() => {
    if (!isInCall || !selfParticipantId) {
      setConnectionState(ConnectionState.Disconnected)
      setSpeakingIds(new Set())
      setMicError(null)
      setAudioBlocked(false)
      return
    }

    let cancelled = false
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(selectedMicId ? { deviceId: selectedMicId } : {}),
      },
    })
    roomRef.current = room

    const handleTrackSubscribed = (
      track: RemoteTrack,
      publication: RemoteTrackPublication,
      _participant: RemoteParticipant
    ) => {
      if (track.kind !== Track.Kind.Audio) return
      const key = publication.trackSid
      const existing = audioElsRef.current.get(key)
      if (existing) {
        existing.remove()
      }

      const el = track.attach() as HTMLAudioElement
      el.autoplay = true
      el.setAttribute("playsinline", "true")
      el.style.display = "none"
      document.body.appendChild(el)
      audioElsRef.current.set(key, el)

      el.play().catch(() => {
        if (!cancelled) setAudioBlocked(true)
      })
    }

    const handleTrackUnsubscribed = (
      track: RemoteTrack,
      publication: RemoteTrackPublication
    ) => {
      if (track.kind !== Track.Kind.Audio) return
      track.detach()
      const key = publication.trackSid
      const el = audioElsRef.current.get(key)
      if (el) {
        el.pause()
        el.srcObject = null
        el.remove()
        audioElsRef.current.delete(key)
      }
    }

    const handleActiveSpeakersChanged = (speakers: Participant[]) => {
      if (cancelled) return
      setSpeakingIds(new Set(speakers.map((s) => s.identity)))
    }

    const handleConnectionStateChanged = (state: ConnectionState) => {
      if (!cancelled) setConnectionState(state)
    }

    const handleAudioPlaybackStatusChanged = () => {
      if (!cancelled) {
        setAudioBlocked(!room.canPlaybackAudio)
      }
    }

    room
      .on(RoomEvent.TrackSubscribed, handleTrackSubscribed)
      .on(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed)
      .on(RoomEvent.ActiveSpeakersChanged, handleActiveSpeakersChanged)
      .on(RoomEvent.ConnectionStateChanged, handleConnectionStateChanged)
      .on(RoomEvent.AudioPlaybackStatusChanged, handleAudioPlaybackStatusChanged)

    const connectToLiveKit = async () => {
      try {
        setConnectionState(ConnectionState.Connecting)
        const res = await fetch("/api/meet/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomId,
            participantId: selfParticipantId,
          }),
        })
        const data = await res.json()
        if (cancelled) return

        if (!res.ok || !data.success || !data.token || !data.url) {
          throw new Error(data.error || "Unable to authorize voice connection.")
        }

        await room.connect(data.url, data.token)
        if (cancelled) {
          await room.disconnect()
          return
        }

        setAudioBlocked(!room.canPlaybackAudio)

        if (!isMutedRef.current) {
          try {
            await room.localParticipant.setMicrophoneEnabled(true)
            if (!cancelled) setMicError(null)
          } catch {
            if (!cancelled) {
              setMicError("Microphone access denied or unavailable — listening only.")
            }
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setConnectionState(ConnectionState.Disconnected)
          setMicError(
            err instanceof Error
              ? err.message
              : "Could not connect to live voice server."
          )
        }
      }
    }

    connectToLiveKit()

    return () => {
      cancelled = true
      room.removeAllListeners()
      room.disconnect().catch(() => {})
      roomRef.current = null
      detachAllAudio()
    }
  }, [isInCall, roomId, selfParticipantId, selectedMicId, detachAllAudio])

  // Sync mute state whenever toggled locally or enforced by host
  useEffect(() => {
    const room = roomRef.current
    if (!room || room.state !== ConnectionState.Connected) return

    room.localParticipant
      .setMicrophoneEnabled(!isMuted)
      .then(() => {
        if (!isMuted) setMicError(null)
      })
      .catch(() => {
        if (!isMuted) {
          setMicError("Microphone access denied or unavailable — listening only.")
        }
      })
  }, [isMuted, connectionState])

  return {
    connectionState,
    micError,
    audioBlocked,
    unlockAudio,
    speakingIds,
  }
}
