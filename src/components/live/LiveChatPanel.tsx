"use client"

import { useState } from "react"

export interface ChatComment {
  _id: string
  senderId: string
  senderName: string
  senderRole: string
  message: string
  createdAt: string
}

interface LiveChatPanelProps {
  comments: ChatComment[]
  allowComments: boolean
  allowReactions: boolean
  canModerate: boolean
  onSendComment: (message: string) => Promise<void>
  onSendReaction: (emoji: string) => void
  onDeleteComment: (commentId: string) => Promise<void>
  onModerateUser: (
    participantId: string,
    participantName: string,
    action: "mute" | "block"
  ) => Promise<void>
}

const REACTION_EMOJIS = ["❤️", "👏", "👍", "😂", "🔥"]

export function LiveChatPanel({
  comments,
  allowComments,
  allowReactions,
  canModerate,
  onSendComment,
  onSendReaction,
  onDeleteComment,
  onModerateUser,
}: LiveChatPanelProps) {
  const [message, setMessage] = useState("")
  const [sending, setSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = message.trim()
    if (!trimmed || sending) return

    try {
      setSending(true)
      setChatError(null)
      await onSendComment(trimmed)
      setMessage("")
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Failed to send comment.")
    } finally {
      setSending(false)
    }
  }

  return (
    <aside
      style={{
        backgroundColor: "#f8fafc",
        border: "1px solid #e2e8f0",
        borderRadius: "16px",
        padding: "16px",
        height: "480px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingBottom: "10px",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <h2 style={{ fontSize: "15px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
          Live Chat
        </h2>
        <span style={{ fontSize: "12px", color: "#64748b" }}>
          {comments.length} {comments.length === 1 ? "message" : "messages"}
        </span>
      </div>

      {/* Comments list */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "12px 0",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        {comments.length === 0 ? (
          <p style={{ fontSize: "13px", color: "#94a3b8", textAlign: "center", marginTop: "24px" }}>
            No comments yet. Say hello!
          </p>
        ) : (
          comments.map((c) => (
            <div
              key={c._id}
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "8px 10px",
                fontSize: "13px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "2px",
                }}
              >
                <span style={{ fontWeight: 700, color: "#0f172a" }}>
                  {c.senderName}
                  {c.senderRole === "moderator" && (
                    <span
                      style={{
                        marginLeft: "6px",
                        fontSize: "10px",
                        backgroundColor: "#e0f2fe",
                        color: "#0369a1",
                        padding: "1px 6px",
                        borderRadius: "9999px",
                      }}
                    >
                      MOD
                    </span>
                  )}
                </span>

                {canModerate && (
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => onDeleteComment(c._id)}
                      title="Delete comment"
                      style={{
                        fontSize: "11px",
                        color: "#dc2626",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => onModerateUser(c.senderId, c.senderName, "mute")}
                      title="Mute user"
                      style={{
                        fontSize: "11px",
                        color: "#d97706",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Mute
                    </button>
                    <button
                      type="button"
                      onClick={() => onModerateUser(c.senderId, c.senderName, "block")}
                      title="Block user"
                      style={{
                        fontSize: "11px",
                        color: "#991b1b",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Block
                    </button>
                  </div>
                )}
              </div>
              <p style={{ margin: 0, color: "#334155", wordBreak: "break-word" }}>
                {c.message}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Reactions bar */}
      {allowReactions && (
        <div
          style={{
            display: "flex",
            gap: "6px",
            padding: "8px 0",
            borderTop: "1px solid #e2e8f0",
          }}
        >
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              style={{
                flex: 1,
                padding: "6px 0",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
                backgroundColor: "#ffffff",
                fontSize: "16px",
                cursor: "pointer",
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Comment input */}
      {allowComments ? (
        <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write a comment..."
            maxLength={500}
            style={{
              flex: 1,
              padding: "8px 12px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontSize: "13px",
              outline: "none",
            }}
          />
          <button
            type="submit"
            disabled={sending || !message.trim()}
            style={{
              padding: "8px 14px",
              borderRadius: "8px",
              border: "none",
              backgroundColor: "#0f172a",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              opacity: sending || !message.trim() ? 0.5 : 1,
            }}
          >
            Send
          </button>
        </form>
      ) : (
        <p style={{ fontSize: "12px", color: "#94a3b8", margin: "8px 0 0 0", textAlign: "center" }}>
          Comments are turned off for this broadcast.
        </p>
      )}

      {chatError && (
        <p style={{ fontSize: "12px", color: "#dc2626", margin: "6px 0 0 0" }}>
          {chatError}
        </p>
      )}
    </aside>
  )
}
