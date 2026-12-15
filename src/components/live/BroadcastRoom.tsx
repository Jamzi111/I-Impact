"use client"

import { useCallback, useEffect, useState } from "react"
import {
  BroadcastDataEvent,
  useBroadcastLiveKit,
} from "@/hooks/useBroadcastLiveKit"
import { BroadcastPlayer, FloatingReaction } from "./BroadcastPlayer"
import type { ChatComment } from "./LiveChatPanel"
import type { BroadcastParticipantRole } from "@/lib/livekit"

const REACTION_EMOJIS = ["❤️", "👏", "👍", "😂", "🔥"]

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
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [messageCount, setMessageCount] = useState(0)
  const [likeCount, setLikeCount] = useState(0)
  const [tokenData, setTokenData] = useState<{
    token: string
    url: string
    role: BroadcastParticipantRole
    participantId: string
    displayName: string
  } | null>(null)
  const [comments, setComments] = useState<ChatComment[]>([])
  const [reactions, setReactions] = useState<FloatingReaction[]>([])
  const [messageInput, setMessageInput] = useState("")
  const [sendingComment, setSendingComment] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [needsName, setNeedsName] = useState(false)
  const [viewerNameInput, setViewerNameInput] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingBusy, setRecordingBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const joinWithToken = useCallback(
    async (displayName?: string) => {
      const tokenRes = await fetch(`/api/live/${broadcastId}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(displayName ? { displayName } : {}),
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
    },
    [broadcastId]
  )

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

      const isStaffOrMod = Boolean(
        data.permissions?.canControl || data.permissions?.canModerate
      )
      if (!isStaffOrMod) {
        const savedName =
          typeof window !== "undefined"
            ? sessionStorage.getItem("live_viewer_name")?.trim() || ""
            : ""
        if (!savedName) {
          setNeedsName(true)
          return
        }
        await joinWithToken(savedName)
      } else {
        await joinWithToken()
      }
    } catch {
      setError("Network error while loading broadcast.")
    } finally {
      setLoading(false)
    }
  }, [broadcastId, joinWithToken])

  useEffect(() => {
    loadBroadcastAndToken()
  }, [loadBroadcastAndToken])

  useEffect(() => {
    if (broadcast?.status !== "live") {
      setElapsedSeconds(0)
      return
    }
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [broadcast?.status])

  const formatDuration = (secs: number) => {
    const h = String(Math.floor(secs / 3600)).padStart(2, "0")
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, "0")
    const s = String(secs % 60).padStart(2, "0")
    return `${h}:${m}:${s}`
  }

  const role: BroadcastParticipantRole = tokenData?.role ?? "viewer"
  const isHost = role === "host"
  const canModerate = role === "host" || role === "moderator"

  const pushComment = useCallback((comment: ChatComment) => {
    setMessageCount((prev) => prev + 1)
    setComments((prev) =>
      prev.some((c) => c._id === comment._id) ? prev : [...prev.slice(-19), comment]
    )
    setTimeout(() => {
      setComments((prev) => prev.filter((c) => c._id !== comment._id))
    }, 10000)
  }, [])

  const pushReaction = useCallback((reaction: FloatingReaction) => {
    setLikeCount((prev) => prev + 1)
    setReactions((prev) => [...prev.slice(-14), reaction])
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== reaction.id))
    }, 3000)
  }, [])

  const handleDataEvent = useCallback(
    (event: BroadcastDataEvent) => {
      if (event.type === "comment") {
        pushComment(event.comment)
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
    [pushComment, pushReaction]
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
    pushComment(data.comment)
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

  const handleViewerNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = viewerNameInput.trim()
    if (!trimmed) return
    if (typeof window !== "undefined") {
      sessionStorage.setItem("live_viewer_name", trimmed)
    }
    setNeedsName(false)
    setLoading(true)
    try {
      await joinWithToken(trimmed)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div style={{ padding: "48px 24px", textAlign: "center", color: "#94a3b8" }}>
        Loading broadcast...
      </div>
    )
  }

  if (needsName && broadcast) {
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "#0b0f19",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "20px",
          zIndex: 50,
        }}
      >
        <form
          onSubmit={handleViewerNameSubmit}
          style={{
            width: "100%",
            maxWidth: "380px",
            backgroundColor: "#111827",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "16px",
            padding: "24px",
            color: "#f8fafc",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <h1 style={{ fontSize: "20px", fontWeight: 700, margin: 0 }}>
            {broadcast.title}
          </h1>
          <p style={{ fontSize: "13px", color: "#94a3b8", margin: 0 }}>
            Hosted by {broadcast.hostName}. Enter your name to join and chat.
          </p>
          <input
            type="text"
            value={viewerNameInput}
            onChange={(e) => setViewerNameInput(e.target.value)}
            placeholder="Your name"
            required
            maxLength={40}
            autoFocus
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.2)",
              backgroundColor: "#0b0f19",
              color: "#ffffff",
              fontSize: "14px",
              outline: "none",
            }}
          />
          <button
            type="submit"
            disabled={!viewerNameInput.trim()}
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              border: "none",
              backgroundColor: "#e11d48",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Join Livestream
          </button>
        </form>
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

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = messageInput.trim()
    if (!trimmed || sendingComment) return
    try {
      setSendingComment(true)
      setChatError(null)
      await handleSendComment(trimmed)
      setMessageInput("")
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Failed to send comment.")
    } finally {
      setSendingComment(false)
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100dvh",
        backgroundColor: "#0b0f19",
        overflow: "hidden",
        zIndex: 50,
      }}
    >
      {/* Full-screen Video Player */}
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

      {/* Top Bar Overlay */}
      <div
        style={{
          position: "absolute",
          top: "14px",
          left: "16px",
          right: "16px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "8px",
          zIndex: 20,
          pointerEvents: "none",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "14px", fontWeight: 800, color: "#ffffff", textShadow: "0 1px 3px rgba(0,0,0,0.8)" }}>
              I IMPACT
            </span>
            <span
              style={{
                backgroundColor: broadcast.status === "live" ? (isHost ? "#16a34a" : "#e11d48") : "#475569",
                color: "#ffffff",
                fontSize: "11px",
                fontWeight: 700,
                padding: "3px 8px",
                borderRadius: "9999px",
              }}
            >
              {broadcast.status === "live" ? "LIVE" : "STANDBY"}
            </span>
            {broadcast.status === "live" && (
              <span
                style={{
                  backgroundColor: "rgba(0,0,0,0.55)",
                  color: "#f8fafc",
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "3px 8px",
                  borderRadius: "9999px",
                }}
              >
                {formatDuration(elapsedSeconds)}
              </span>
            )}
          </div>
          {isHost && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
              <div
                style={{
                  backgroundColor: "rgba(37, 99, 235, 0.85)",
                  color: "#ffffff",
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "4px 10px",
                  borderRadius: "9999px",
                  width: "fit-content",
                }}
              >
                👑 Broadcasting as Host
              </div>
              <div
                style={{
                  backgroundColor: "rgba(15, 23, 42, 0.7)",
                  color: "#f8fafc",
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "4px 10px",
                  borderRadius: "9999px",
                  display: "flex",
                  gap: "10px",
                }}
              >
                <span>👁 {viewerCount} Viewers</span>
                <span>💬 {messageCount} Messages</span>
                <span>👍 {likeCount} Likes</span>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", pointerEvents: "auto" }}>
          {isHost && (
            <>
              <button
                type="button"
                onClick={toggleCamera}
                style={{
                  padding: "7px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(255,255,255,0.25)",
                  backgroundColor: isCameraOn ? "rgba(15,23,42,0.85)" : "rgba(255,255,255,0.9)",
                  color: isCameraOn ? "#ffffff" : "#0f172a",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {isCameraOn ? "Cam On" : "Cam Off"}
              </button>
              <button
                type="button"
                onClick={toggleMic}
                style={{
                  padding: "7px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(255,255,255,0.25)",
                  backgroundColor: isMicOn ? "rgba(15,23,42,0.85)" : "rgba(255,255,255,0.9)",
                  color: isMicOn ? "#ffffff" : "#0f172a",
                  fontSize: "12px",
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
                    padding: "7px 12px",
                    borderRadius: "9999px",
                    border: "1px solid rgba(255,255,255,0.25)",
                    backgroundColor: isRecording ? "#dc2626" : "rgba(15,23,42,0.85)",
                    color: "#ffffff",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {recordingBusy ? "..." : isRecording ? "Stop Rec" : "Record"}
                </button>
              )}

              {broadcast.status === "scheduled" ? (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => handleStatusAction("go_live")}
                  style={{
                    padding: "7px 14px",
                    borderRadius: "9999px",
                    border: "none",
                    backgroundColor: "#e11d48",
                    color: "#ffffff",
                    fontSize: "12px",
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
                    padding: "7px 14px",
                    borderRadius: "9999px",
                    border: "none",
                    backgroundColor: "#dc2626",
                    color: "#ffffff",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {updatingStatus ? "Ending..." : "End"}
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleShare}
            style={{
              padding: "7px 12px",
              borderRadius: "9999px",
              border: "1px solid rgba(255,255,255,0.25)",
              backgroundColor: "rgba(15,23,42,0.85)",
              color: "#ffffff",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {copied ? "Copied" : "Share"}
          </button>
        </div>
      </div>

      {/* Bottom-left Overlaid Ephemeral Chat (10s TTL) + Input Bar */}
      <div
        style={{
          position: "absolute",
          bottom: "16px",
          left: "16px",
          right: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          zIndex: 20,
          pointerEvents: "none",
        }}
      >
        {/* Overlaid Comments (plain text, slow upward motion) */}
        <style>{`
          @keyframes commentFloatUp {
            0% {
              opacity: 0;
              transform: translateY(14px);
            }
            10% {
              opacity: 1;
              transform: translateY(0);
            }
            85% {
              opacity: 1;
              transform: translateY(-28px);
            }
            100% {
              opacity: 0;
              transform: translateY(-42px);
            }
          }
        `}</style>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            maxWidth: "420px",
            maxHeight: "36vh",
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          {comments.map((c) => (
            <div
              key={c._id}
              style={{
                color: "#f8fafc",
                fontSize: "13px",
                textShadow: "0 1px 4px rgba(0,0,0,0.9)",
                animation: "commentFloatUp 10s ease-out forwards",
              }}
            >
              <span style={{ fontWeight: 700, color: "#facc15", marginRight: "6px" }}>
                {c.senderName}
              </span>
              <span style={{ wordBreak: "break-word" }}>{c.message}</span>
            </div>
          ))}
        </div>

        {/* Bottom Input + Emoji Reactions Bar */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "8px",
            pointerEvents: "auto",
          }}
        >
          {broadcast.allowComments && (
            <form
              onSubmit={handleCommentSubmit}
              style={{
                display: "flex",
                gap: "6px",
                flex: "1 1 220px",
                maxWidth: "420px",
              }}
            >
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Add a comment..."
                maxLength={500}
                style={{
                  flex: 1,
                  padding: "9px 14px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(255,255,255,0.25)",
                  backgroundColor: "rgba(15, 23, 42, 0.7)",
                  color: "#ffffff",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <button
                type="submit"
                disabled={sendingComment || !messageInput.trim()}
                style={{
                  padding: "9px 16px",
                  borderRadius: "9999px",
                  border: "none",
                  backgroundColor: "#e11d48",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  opacity: sendingComment || !messageInput.trim() ? 0.5 : 1,
                }}
              >
                Send
              </button>
            </form>
          )}

          {broadcast.allowReactions && (
            <div style={{ display: "flex", gap: "6px" }}>
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSendReaction(emoji)}
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "9999px",
                    border: "1px solid rgba(255,255,255,0.25)",
                    backgroundColor: "rgba(15, 23, 42, 0.7)",
                    fontSize: "18px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {chatError && (
          <p style={{ fontSize: "12px", color: "#fca5a5", margin: 0 }}>{chatError}</p>
        )}
      </div>
    </div>
  )
}
