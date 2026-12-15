"use client"

import { useEffect, useRef } from "react"
import type { LocalVideoTrack, RemoteTrack } from "livekit-client"

export interface FloatingReaction {
  id: string
  emoji: string
  senderName: string
}

interface BroadcastPlayerProps {
  isLive: boolean
  isHost: boolean
  hostName: string
  viewerCount: number
  localVideoTrack: LocalVideoTrack | null
  remoteVideoTracks: Array<{ participantId: string; track: RemoteTrack }>
  remoteAudioTracks: Array<{ participantId: string; track: RemoteTrack }>
  reactions?: FloatingReaction[]
}

export function BroadcastPlayer({
  isLive,
  isHost,
  hostName,
  viewerCount,
  localVideoTrack,
  remoteVideoTracks,
  remoteAudioTracks,
  reactions = [],
}: BroadcastPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const audioContainerRef = useRef<HTMLDivElement | null>(null)

  const activeVideoTrack = isHost
    ? localVideoTrack
    : remoteVideoTracks[0]?.track ?? null

  useEffect(() => {
    const el = videoRef.current
    if (!el || !activeVideoTrack) return

    activeVideoTrack.attach(el)
    return () => {
      activeVideoTrack.detach(el)
    }
  }, [activeVideoTrack])

  useEffect(() => {
    const container = audioContainerRef.current
    if (!container) return

    const attached: Array<{ track: RemoteTrack; el: HTMLMediaElement }> = []
    for (const item of remoteAudioTracks) {
      const audioEl = item.track.attach()
      container.appendChild(audioEl)
      attached.push({ track: item.track, el: audioEl })
    }

    return () => {
      for (const { track, el } of attached) {
        track.detach(el)
        el.remove()
      }
    }
  }, [remoteAudioTracks])

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        backgroundColor: "#0b0f19",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Top overlay: LIVE badge & viewer count */}
      <div
        style={{
          position: "absolute",
          top: "16px",
          left: "16px",
          right: "16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          zIndex: 10,
          pointerEvents: "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{
              backgroundColor: isLive ? "#e11d48" : "#475569",
              color: "#ffffff",
              fontSize: "12px",
              fontWeight: 700,
              padding: "4px 10px",
              borderRadius: "9999px",
              letterSpacing: "0.05em",
            }}
          >
            {isLive ? "LIVE" : "STANDBY"}
          </span>
          <span
            style={{
              backgroundColor: "rgba(0,0,0,0.6)",
              color: "#f8fafc",
              fontSize: "13px",
              fontWeight: 500,
              padding: "4px 12px",
              borderRadius: "9999px",
            }}
          >
            {hostName}
          </span>
        </div>

        <div
          style={{
            backgroundColor: "rgba(0,0,0,0.6)",
            color: "#f8fafc",
            fontSize: "13px",
            fontWeight: 600,
            padding: "4px 12px",
            borderRadius: "9999px",
          }}
        >
          {viewerCount} {viewerCount === 1 ? "watching" : "watching"}
        </div>
      </div>

      {activeVideoTrack ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isHost}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: isHost ? "scaleX(-1)" : "none",
          }}
        />
      ) : (
        <div
          style={{
            textAlign: "center",
            color: "#94a3b8",
            padding: "24px",
          }}
        >
          <p style={{ fontSize: "18px", fontWeight: 600, color: "#e2e8f0", marginBottom: "6px" }}>
            {isLive
              ? "Waiting for host video..."
              : "Broadcast has not started yet"}
          </p>
          <p style={{ fontSize: "14px" }}>
            {isHost
              ? "Turn on your camera or click Go Live to start broadcasting."
              : "You will see the stream automatically once the host goes live."}
          </p>
        </div>
      )}

      {/* Floating reactions */}
      {reactions.length > 0 && (
        <>
          <style>{`
            @keyframes liveFloatUp {
              0% {
                opacity: 0;
                transform: translateY(16px);
              }
              15% {
                opacity: 1;
              }
              85% {
                opacity: 1;
              }
              100% {
                opacity: 0;
                transform: translateY(-90px);
              }
            }
          `}</style>
          <div
            style={{
              position: "absolute",
              bottom: "72px",
              right: "16px",
              display: "flex",
              flexDirection: "column-reverse",
              gap: "8px",
              zIndex: 15,
              pointerEvents: "none",
            }}
          >
            {reactions.map((r) => (
              <div
                key={r.id}
                style={{
                  color: "#ffffff",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textShadow: "0 1px 4px rgba(0,0,0,0.85)",
                  animation: "liveFloatUp 4s ease-out forwards",
                }}
              >
                <span style={{ fontSize: "22px" }}>{r.emoji}</span>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#f8fafc" }}>
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <div ref={audioContainerRef} style={{ display: "none" }} />
    </div>
  )
}
