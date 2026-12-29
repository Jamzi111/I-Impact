"use client"

import { useRef, useState } from "react"
import { ParticipantTile } from "./ParticipantTile"
import type { MeetParticipant } from "./types"
import type { RemoteVideoTrack, LocalVideoTrack } from "livekit-client"

interface WhatsAppCallStageProps {
  participants: MeetParticipant[]
  selfParticipantId: string | null
  videoTracks: Map<string, LocalVideoTrack | RemoteVideoTrack>
  onToggleFullscreen?: (participantId: string) => void
}

export function WhatsAppCallStage({
  participants,
  selfParticipantId,
  videoTracks,
  onToggleFullscreen,
}: WhatsAppCallStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [swapped, setSwapped] = useState(false)
  const [pos, setPos] = useState({ x: 16, y: 16 }) // offset from bottom-right initially
  const dragRef = useRef<{
    dragging: boolean
    moved: boolean
    startX: number
    startY: number
    origX: number
    origY: number
  }>({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 16,
    origY: 16,
  })

  const selfParticipant =
    participants.find((p) => p.id === selfParticipantId) || participants[0]
  const otherParticipant =
    participants.find((p) => p.id !== selfParticipantId) || participants[1]

  const mainParticipant = swapped ? selfParticipant : otherParticipant
  const pipParticipant = swapped ? otherParticipant : selfParticipant

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true
    }

    const container = containerRef.current
    const maxX = container ? Math.max(16, container.clientWidth - 126) : 300
    const maxY = container ? Math.max(16, container.clientHeight - 186) : 300

    // pos.x is distance from right, pos.y is distance from bottom
    const nextX = Math.min(maxX, Math.max(12, dragRef.current.origX - dx))
    const nextY = Math.min(maxY, Math.max(12, dragRef.current.origY - dy))
    setPos({ x: nextX, y: nextY })
  }

  const handlePointerUp = () => {
    const wasMoved = dragRef.current.moved
    dragRef.current.dragging = false
    if (!wasMoved) {
      setSwapped((prev) => !prev)
    }
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100dvh",
        minHeight: "100dvh",
        borderRadius: 0,
        overflow: "hidden",
        backgroundColor: "#0b0f19",
      }}
    >
      {/* Main full-stage participant */}
      <div
        style={{
          width: "100%",
          height: "100dvh",
          display: "flex",
        }}
      >
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column" }}>
          <ParticipantTile
            participant={mainParticipant}
            isSelf={mainParticipant.id === selfParticipantId}
            isVideoMeeting
            videoTrack={videoTracks.get(mainParticipant.id)}
            density="spacious"
            isFullscreen
            onToggleFullscreen={
              onToggleFullscreen
                ? () => onToggleFullscreen(mainParticipant.id)
                : undefined
            }
          />
        </div>
      </div>

      {/* Draggable, switchable portrait PiP box (height > width) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        title="Drag to move, tap to switch"
        style={{
          position: "absolute",
          right: `${pos.x}px`,
          bottom: `${pos.y}px`,
          width: "112px",
          height: "172px",
          borderRadius: "14px",
          overflow: "hidden",
          boxShadow: "0 8px 24px rgba(0,0,0,0.55)",
          border: "2px solid rgba(255,255,255,0.35)",
          cursor: "grab",
          touchAction: "none",
          zIndex: 20,
          backgroundColor: "#111827",
        }}
      >
        <ParticipantTile
          participant={pipParticipant}
          isSelf={pipParticipant.id === selfParticipantId}
          isVideoMeeting
          videoTrack={videoTracks.get(pipParticipant.id)}
          density="compact"
        />
      </div>
    </div>
  )
}
