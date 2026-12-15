"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import {
  Room,
  RoomEvent,
  Track,
  TrackPublication,
  ConnectionState,
  Participant,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteParticipant,
  LocalTrackPublication,
  VideoPresets,
  type VideoTrack,
} from "livekit-client"

const EMPTY_SPEAKERS = new Set<string>()
const EMPTY_VIDEO_TRACKS = new Map<string, VideoTrack>()

interface UseMeetLiveKitOptions {
  roomId: string
  selfParticipantId: string | null
  isInCall: boolean
  isMuted: boolean
  isCameraOn?: boolean
  audioOnly?: boolean
  canPublishVideo?: boolean
  selectedMicId?: string
  selectedCameraId?: string
}

export function useMeetLiveKit({
  roomId,
  selfParticipantId,
  isInCall,
  isMuted,
  isCameraOn = false,
  audioOnly = true,
  canPublishVideo = false,
  selectedMicId,
  selectedCameraId,
}: UseMeetLiveKitOptions) {
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    ConnectionState.Disconnected
  )
  const [micError, setMicError] = useState<string | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [speakingIds, setSpeakingIds] = useState<Set<string>>(() => new Set())
  const [videoTracks, setVideoTracks] = useState<Map<string, VideoTrack>>(() => new Map())
  const [reconnectNonce, setReconnectNonce] = useState(0)

  const roomRef = useRef<Room | null>(null)
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map())

  const isMutedRef = useRef(isMuted)
  const isCameraOnRef = useRef(isCameraOn)
  const audioOnlyRef = useRef(audioOnly)
  const canPublishVideoRef = useRef(canPublishVideo)
  const selectedMicIdRef = useRef(selectedMicId)
  const selectedCameraIdRef = useRef(selectedCameraId)

  useEffect(() => {
    isMutedRef.current = isMuted
    isCameraOnRef.current = isCameraOn
    audioOnlyRef.current = audioOnly
    canPublishVideoRef.current = canPublishVideo
    selectedMicIdRef.current = selectedMicId
    selectedCameraIdRef.current = selectedCameraId
  }, [isMuted, isCameraOn, audioOnly, canPublishVideo, selectedMicId, selectedCameraId])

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

  const reconnect = useCallback(() => {
    setReconnectNonce((n) => n + 1)
  }, [])

  const switchAudioDevice = useCallback(async (deviceId: string) => {
    const room = roomRef.current
    if (!room || room.state !== ConnectionState.Connected || !deviceId) return
    try {
      await room.switchActiveDevice("audioinput", deviceId)
    } catch {
      // Fallback: ignored if device switch is unsupported
    }
  }, [])

  const switchVideoDevice = useCallback(async (deviceId: string) => {
    const room = roomRef.current
    if (!room || room.state !== ConnectionState.Connected || !deviceId) return
    try {
      await room.switchActiveDevice("videoinput", deviceId)
    } catch {
      // Fallback: ignored if device switch is unsupported
    }
  }, [])

  useEffect(() => {
    if (!isInCall || !selfParticipantId) {
      return
    }

    let cancelled = false
    const room = new Room({
      adaptiveStream: false,
      dynacast: true,
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(selectedMicIdRef.current ? { deviceId: selectedMicIdRef.current } : {}),
      },
      videoCaptureDefaults: {
        resolution: VideoPresets.h1080.resolution,
        ...(selectedCameraIdRef.current ? { deviceId: selectedCameraIdRef.current } : {}),
      },
      publishDefaults: {
        videoEncoding: VideoPresets.h1080.encoding,
        simulcast: false,
      },
    })
    roomRef.current = room

    const setParticipantVideo = (identity: string, track: VideoTrack | null) => {
      if (cancelled) return
      setVideoTracks((prev) => {
        const next = new Map(prev)
        if (track) {
          next.set(identity, track)
        } else {
          next.delete(identity)
        }
        return next
      })
    }

    const syncLocalVideoTrack = () => {
      if (cancelled) return
      const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera)
      if (camPub?.track && !camPub.isMuted) {
        setParticipantVideo(selfParticipantId, camPub.track as VideoTrack)
      } else {
        setParticipantVideo(selfParticipantId, null)
      }
    }

    const handleTrackSubscribed = (
      track: RemoteTrack,
      publication: RemoteTrackPublication,
      participant: RemoteParticipant
    ) => {
      if (track.kind === Track.Kind.Audio) {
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
        return
      }

      if (track.kind === Track.Kind.Video && !publication.isMuted) {
        setParticipantVideo(participant.identity, track as VideoTrack)
      }
    }

    const handleTrackUnsubscribed = (
      track: RemoteTrack,
      publication: RemoteTrackPublication,
      participant: RemoteParticipant
    ) => {
      if (track.kind === Track.Kind.Audio) {
        track.detach()
        const key = publication.trackSid
        const el = audioElsRef.current.get(key)
        if (el) {
          el.pause()
          el.srcObject = null
          el.remove()
          audioElsRef.current.delete(key)
        }
        return
      }

      if (track.kind === Track.Kind.Video) {
        track.detach()
        setParticipantVideo(participant.identity, null)
      }
    }

    const handleTrackMuted = (publication: TrackPublication, participant: Participant) => {
      if (publication.kind !== Track.Kind.Video) return
      setParticipantVideo(participant.identity, null)
    }

    const handleTrackUnmuted = (publication: TrackPublication, participant: Participant) => {
      if (publication.kind !== Track.Kind.Video || !publication.track) return
      setParticipantVideo(participant.identity, publication.track as VideoTrack)
    }

    const handleLocalTrackPublished = (publication: LocalTrackPublication) => {
      if (publication.kind === Track.Kind.Video) {
        syncLocalVideoTrack()
      }
    }

    const handleLocalTrackUnpublished = (publication: LocalTrackPublication) => {
      if (publication.kind === Track.Kind.Video) {
        setParticipantVideo(selfParticipantId, null)
      }
    }

    const handleParticipantDisconnected = (participant: RemoteParticipant) => {
      setParticipantVideo(participant.identity, null)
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
      .on(RoomEvent.TrackMuted, handleTrackMuted)
      .on(RoomEvent.TrackUnmuted, handleTrackUnmuted)
      .on(RoomEvent.LocalTrackPublished, handleLocalTrackPublished)
      .on(RoomEvent.LocalTrackUnpublished, handleLocalTrackUnpublished)
      .on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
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
          throw new Error(data.error || "Unable to authorize live connection.")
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

        if (!audioOnlyRef.current && canPublishVideoRef.current && isCameraOnRef.current) {
          try {
            await room.localParticipant.setCameraEnabled(
              true,
              selectedCameraIdRef.current ? { deviceId: selectedCameraIdRef.current } : undefined
            )
            if (!cancelled) {
              setCameraError(null)
              syncLocalVideoTrack()
            }
          } catch {
            if (!cancelled) {
              setCameraError("Camera access denied or unavailable — staying on audio.")
            }
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setConnectionState(ConnectionState.Disconnected)
          setMicError(
            err instanceof Error
              ? err.message
              : "Could not connect to live meeting server."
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
      setVideoTracks(new Map())
    }
  }, [isInCall, roomId, selfParticipantId, reconnectNonce, detachAllAudio])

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

  // Sync camera state whenever toggled locally
  useEffect(() => {
    const room = roomRef.current
    if (!room || room.state !== ConnectionState.Connected || !selfParticipantId) return

    const shouldEnable = !audioOnly && canPublishVideo && isCameraOn

    room.localParticipant
      .setCameraEnabled(
        shouldEnable,
        shouldEnable && selectedCameraId ? { deviceId: selectedCameraId } : undefined
      )
      .then(() => {
        if (shouldEnable) setCameraError(null)
        const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera)
        setVideoTracks((prev) => {
          const next = new Map(prev)
          if (shouldEnable && camPub?.track && !camPub.isMuted) {
            next.set(selfParticipantId, camPub.track as VideoTrack)
          } else {
            next.delete(selfParticipantId)
          }
          return next
        })
      })
      .catch(() => {
        if (shouldEnable) {
          setCameraError("Camera permission denied or unavailable — continuing with voice.")
        }
      })
  }, [isCameraOn, audioOnly, canPublishVideo, selectedCameraId, connectionState, selfParticipantId])

  // Switch active audio / video input devices smoothly while connected
  useEffect(() => {
    if (selectedMicId) {
      switchAudioDevice(selectedMicId)
    }
  }, [selectedMicId, switchAudioDevice])

  useEffect(() => {
    if (selectedCameraId && isCameraOn && !audioOnly && canPublishVideo) {
      switchVideoDevice(selectedCameraId)
    }
  }, [selectedCameraId, isCameraOn, audioOnly, canPublishVideo, switchVideoDevice])

  const active = Boolean(isInCall && selfParticipantId)

  return {
    connectionState: active ? connectionState : ConnectionState.Disconnected,
    micError: active ? micError : null,
    cameraError: active ? cameraError : null,
    audioBlocked: active ? audioBlocked : false,
    unlockAudio,
    speakingIds: active ? speakingIds : EMPTY_SPEAKERS,
    videoTracks: active ? videoTracks : EMPTY_VIDEO_TRACKS,
    reconnect,
  }
}