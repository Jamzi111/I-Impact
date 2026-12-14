"use client"

import { useCallback, useEffect, useState } from "react"
import {
  BroadcastDataEvent,
  useBroadcastLiveKit,
} from "@/hooks/useBroadcastLiveKit"
import { BroadcastPlayer, FloatingReaction } from "./BroadcastPlayer"
import { ChatComment, LiveChatPanel } from "./LiveChatPanel"
import type { BroadcastParticipantRole } from "@/lib/livekit"

interface BroadcastData {
  broadcastId: string
  roomId: string
  title: string
  description?: string
  hostName: string
  status: "scheduled" | "live" | "ended"
  allowComments: boolean
  allowReactions: boolean
}

interface BroadcastRoomProps {
  broadcastId: string
}

export function BroadcastRoom({ broadcastId }: BroadcastRoomProps) {
  const [broadcast, setBroadcast] = useState<BroadcastData | null>(null)
  const [tokenData, setTokenData] = useState<{
    token: string
    url: string
    role: BroadcastParticipantRole
    participantId: string
    displayName: string
  } | null>(null)
  const [comments, setComments] = useState<ChatComment[]>([])
  const [reactions, setReactions] = useState<FloatingReaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingBusy, setRecordingBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const loadBroadcastAndToken = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const res = await fetch(`/api/live/${broadcastId}`)
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Unable to load broadcast.")
        return
      }
      setBroadcast(data.broadcast)

      if (data.broadcast.status === "ended") {
        return
      }

      const tokenRes = await fetch(`/api/live/${broadcastId}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      const tokenJson = await tokenRes.json()
      if (!tokenRes.ok) {
        setError(tokenJson.error || "Unable to join broadcast.")
        return
      }

      setTokenData({
        token: tokenJson.token,
        url: tokenJson.url,
        role: tokenJson.role,
        participantId: tokenJson.participantId,
        displayName: tokenJson.displayName,
      })

      const commentsRes = await fetch(`/api/live/${broadcastId}/comments`)
      if (commentsRes.ok) {
        const commentsJson = await commentsRes.json()
        if (Array.isArray(commentsJson.comments)) {
          setComments(commentsJson.comments)
        }
      }
    } catch {
      setError("Network error while loading broadcast.")
    } finally {
      setLoading(false)
    }
  }, [broadcastId])

  useEffect(() => {
    loadBroadcastAndToken()
  }, [loadBroadcastAndToken])

  const role: BroadcastParticipantRole = tokenData?.role ?? "viewer"
  const isHost = role === "host"
  const canModerate = role === "host" || role === "moderator"

  const pushReaction = useCallback((reaction: FloatingReaction) => {
    setReactions((prev) => [...prev.slice(-14), reaction])
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== reaction.id))
    }, 3000)
  }, [])

  const handleDataEvent = useCallback(
    (event: BroadcastDataEvent) => {
      if (event.type === "comment") {
        setComments((prev) =>
          prev.some((c) => c._id === event.comment._id)
            ? prev
            : [...prev, event.comment]
        )
      } else if (event.type === "comment_deleted") {
        setComments((prev) => prev.filter((c) => c._id !== event.commentId))
      } else if (event.type === "reaction") {
        pushReaction({
          id: event.id,
          emoji: event.emoji,
          senderName: event.senderName,
        })
      }
    },
    [pushReaction]
  )

  const {
    status: connectionStatus,
    error: liveKitError,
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
  } = useBroadcastLiveKit({
    url: tokenData?.url ?? null,
    token: tokenData?.token ?? null,
    role,
    enabled: Boolean(tokenData && broadcast && broadcast.status !== "ended"),
    onDataEvent: handleDataEvent,
  })

  const handleStatusAction = async (action: "go_live" | "end") => {
    if (!broadcast) return
    try {
      setUpdatingStatus(true)
      const res = await fetch(`/api/live/${broadcast.broadcastId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (res.ok && data.broadcast) {
        setBroadcast(data.broadcast)
        if (action === "end") {
          await disconnect()
        }
      }
    } finally {
      setUpdatingStatus(false)
    }
  }

  const handleToggleRecording = async () => {
    if (!broadcast || recordingBusy) return
    try {
      setRecordingBusy(true)
      const action = isRecording ? "stop" : "start"
      const res = await fetch(`/api/live/${broadcast.broadcastId}/recording`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      if (res.ok) {
        setIsRecording(!isRecording)
      }
    } finally {
      setRecordingBusy(false)
    }
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  const handleSendComment = async (message: string) => {
    if (!broadcast || !tokenData) return
    const res = await fetch(`/api/live/${broadcast.broadcastId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        senderId: tokenData.participantId,
        senderName: tokenData.displayName,
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(data.error || "Failed to post comment.")
    }
    setComments((prev) => [...prev, data.comment])
    await sendDataEvent({ type: "comment", comment: data.comment })
  }

  const handleSendReaction = (emoji: string) => {
    if (!tokenData) return
    const reaction: FloatingReaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      emoji,
      senderName: tokenData.displayName,
    }
    pushReaction(reaction)
    sendDataEvent({ type: "reaction", ...reaction })
  }

  const handleDeleteComment = async (commentId: string) => {
    if (!broadcast) return
    const res = await fetch(
      `/api/live/${broadcast.broadcastId}/comments?commentId=${encodeURIComponent(commentId)}`,
      { method: "DELETE" }
    )
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c._id !== commentId))
      await sendDataEvent({ type: "comment_deleted", commentId })
    }
  }

  const handleModerateUser = async (
    participantId: string,
    participantName: string,
    action: "mute" | "block"
  ) => {
    if (!broadcast) return
    await fetch(`/api/live/${broadcast.broadcastId}/moderate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId, participantName, action }),
    })
  }

  if (loading) {
    return (
      <div style={{ padding: "48px 24px", textAlign: "center", color: "#94a3b8" }}>
        Loading broadcast...
      </div>
    )
  }

  if (error || !broadcast) {
    return (
      <div style={{ padding: "48px 24px", textAlign: "center" }}>
        <p style={{ color: "#ef4444", fontSize: "16px", fontWeight: 600 }}>
          {error || "Broadcast not found."}
        </p>
      </div>
    )
  }

  if (broadcast.status === "ended") {
    return (
      <div style={{ maxWidth: "720px", margin: "48px auto", padding: "32px", textAlign: "center", backgroundColor: "#0f172a", borderRadius: "16px", color: "#f8fafc" }}>
        <h1 style={{ fontSize: "24px", fontWeight: 700, marginBottom: "8px" }}>{broadcast.title}</h1>
        <p style={{ color: "#94a3b8", marginBottom: "16px" }}>Hosted by {broadcast.hostName}</p>
        <p style={{ color: "#cbd5e1", fontSize: "15px" }}>This live broadcast has ended.</p>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "16px" }}>
      <style>{`
        .live-room-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 340px;
          gap: 20px;
          align-items: start;
        }
        @media (max-width: 960px) {
          .live-room-grid {
            grid-template-columns: 1fr;
            gap: 16px;
          }
        }
      `}</style>
      <div className="live-room-grid">
        {/* Left: Video Player & Controls */}
        <div>
          <BroadcastPlayer
            isLive={broadcast.status === "live"}
            isHost={isHost}
            hostName={broadcast.hostName}
            viewerCount={viewerCount}
            localVideoTrack={localVideoTrack}
            remoteVideoTracks={remoteVideoTracks}
            remoteAudioTracks={remoteAudioTracks}
            reactions={reactions}
          />

          <div
            style={{
              marginTop: "16px",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div>
              <h1 style={{ fontSize: "22px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                {broadcast.title}
              </h1>
              {broadcast.description ? (
                <p style={{ fontSize: "14px", color: "#475569", marginTop: "4px" }}>
                  {broadcast.description}
                </p>
              ) : null}
              <p style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>
                Connection: {connectionStatus}
                {liveKitError ? ` (${liveKitError})` : ""}
              </p>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {isHost && (
                <>
                  <button
                    type="button"
                    onClick={toggleCamera}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: isCameraOn ? "#0f172a" : "#ffffff",
                      color: isCameraOn ? "#ffffff" : "#0f172a",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {isCameraOn ? "Camera On" : "Camera Off"}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMic}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: isMicOn ? "#0f172a" : "#ffffff",
                      color: isMicOn ? "#ffffff" : "#0f172a",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {isMicOn ? "Mic On" : "Mic Off"}
                  </button>

                  {broadcast.status === "live" && (
                    <button
                      type="button"
                      disabled={recordingBusy}
                      onClick={handleToggleRecording}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        backgroundColor: isRecording ? "#fef2f2" : "#ffffff",
                        color: isRecording ? "#dc2626" : "#0f172a",
                        fontSize: "13px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {recordingBusy
                        ? "Updating..."
                        : isRecording
                        ? "Stop Recording"
                        : "Start Recording"}
                    </button>
                  )}

                  {broadcast.status === "scheduled" ? (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleStatusAction("go_live")}
                      style={{
                        padding: "8px 16px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: "#e11d48",
                        color: "#ffffff",
                        fontSize: "13px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {updatingStatus ? "Starting..." : "Go Live"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleStatusAction("end")}
                      style={{
                        padding: "8px 16px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: "#dc2626",
                        color: "#ffffff",
                        fontSize: "13px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {updatingStatus ? "Ending..." : "End Broadcast"}
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={handleShare}
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {copied ? "Link Copied" : "Share"}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Comments & Reactions panel */}
        <LiveChatPanel
          comments={comments}
          allowComments={broadcast.allowComments}
          allowReactions={broadcast.allowReactions}
          canModerate={canModerate}
          onSendComment={handleSendComment}
          onSendReaction={handleSendReaction}
          onDeleteComment={handleDeleteComment}
          onModerateUser={handleModerateUser}
        />
      </div>
    </div>
  )
}
