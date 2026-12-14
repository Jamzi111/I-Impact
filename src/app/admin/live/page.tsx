"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"

interface BroadcastItem {
  broadcastId: string
  title: string
  description?: string
  hostName: string
  status: "scheduled" | "live" | "ended"
  access: { mode: string }
  isPublicListed: boolean
  createdAt: string
}

export default function AdminLiveDashboardPage() {
  const [broadcasts, setBroadcasts] = useState<BroadcastItem[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [accessMode, setAccessMode] = useState("public")
  const [isPublicListed, setIsPublicListed] = useState(true)
  const [allowComments, setAllowComments] = useState(true)
  const [allowReactions, setAllowReactions] = useState(true)
  const [goLiveNow, setGoLiveNow] = useState(false)

  const loadBroadcasts = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch("/api/live")
      const data = await res.json()
      if (Array.isArray(data.broadcasts)) {
        setBroadcasts(data.broadcasts)
      }
    } catch {
      setError("Failed to load broadcasts.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadBroadcasts()
  }, [loadBroadcasts])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || creating) return

    try {
      setCreating(true)
      setError(null)
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          access: { mode: accessMode },
          isPublicListed,
          allowComments,
          allowReactions,
          goLiveNow,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Failed to create broadcast.")
        return
      }
      setTitle("")
      setDescription("")
      await loadBroadcasts()
    } catch {
      setError("Network error while creating broadcast.")
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (broadcastId: string) => {
    const res = await fetch(`/api/live/${broadcastId}`, { method: "DELETE" })
    if (res.ok) {
      setBroadcasts((prev) => prev.filter((b) => b.broadcastId !== broadcastId))
    }
  }

  return (
    <main style={{ maxWidth: "1100px", margin: "0 auto", padding: "32px 16px" }}>
      <h1 style={{ fontSize: "26px", fontWeight: 800, color: "#0f172a", marginBottom: "6px" }}>
        I IMPACT Live — Admin Studio
      </h1>
      <p style={{ fontSize: "14px", color: "#475569", marginBottom: "24px" }}>
        Create and manage live broadcasts, audience access, and studio rooms.
      </p>

      {/* Create Broadcast Form */}
      <form
        onSubmit={handleCreate}
        style={{
          backgroundColor: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: "16px",
          padding: "20px",
          marginBottom: "32px",
          display: "grid",
          gap: "14px",
        }}
      >
        <h2 style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
          New Broadcast
        </h2>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Broadcast title"
          required
          style={{
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1px solid #cbd5e1",
            fontSize: "14px",
          }}
        />

        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          rows={2}
          style={{
            padding: "10px 12px",
            borderRadius: "8px",
            border: "1px solid #cbd5e1",
            fontSize: "14px",
          }}
        />

        <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center" }}>
          <label style={{ fontSize: "13px", color: "#334155" }}>
            Audience:{" "}
            <select
              value={accessMode}
              onChange={(e) => setAccessMode(e.target.value)}
              style={{
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                marginLeft: "4px",
              }}
            >
              <option value="public">Public (Anyone with link)</option>
              <option value="members">Logged-in Members</option>
              <option value="administrators">Administrators</option>
              <option value="escos">Verified ESCOs</option>
              <option value="selected">Selected People</option>
            </select>
          </label>

          <label style={{ fontSize: "13px", color: "#334155", display: "flex", gap: "6px", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={isPublicListed}
              onChange={(e) => setIsPublicListed(e.target.checked)}
            />
            List on Public Live Page
          </label>

          <label style={{ fontSize: "13px", color: "#334155", display: "flex", gap: "6px", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={allowComments}
              onChange={(e) => setAllowComments(e.target.checked)}
            />
            Allow Comments
          </label>

          <label style={{ fontSize: "13px", color: "#334155", display: "flex", gap: "6px", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={allowReactions}
              onChange={(e) => setAllowReactions(e.target.checked)}
            />
            Allow Reactions
          </label>

          <label style={{ fontSize: "13px", color: "#334155", display: "flex", gap: "6px", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={goLiveNow}
              onChange={(e) => setGoLiveNow(e.target.checked)}
            />
            Go Live Immediately
          </label>
        </div>

        {error && <p style={{ color: "#dc2626", fontSize: "13px", margin: 0 }}>{error}</p>}

        <div>
          <button
            type="submit"
            disabled={creating || !title.trim()}
            style={{
              padding: "10px 18px",
              borderRadius: "8px",
              border: "none",
              backgroundColor: "#0f172a",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {creating ? "Creating..." : "Create Broadcast"}
          </button>
        </div>
      </form>

      {/* Broadcasts List */}
      <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#0f172a", marginBottom: "12px" }}>
        All Broadcasts
      </h2>

      {loading ? (
        <p style={{ color: "#64748b" }}>Loading...</p>
      ) : broadcasts.length === 0 ? (
        <p style={{ color: "#64748b" }}>No broadcasts created yet.</p>
      ) : (
        <div style={{ display: "grid", gap: "12px" }}>
          {broadcasts.map((b) => (
            <div
              key={b.broadcastId}
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                padding: "16px",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                backgroundColor: "#ffffff",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: "9999px",
                      backgroundColor:
                        b.status === "live"
                          ? "#e11d48"
                          : b.status === "scheduled"
                          ? "#0284c7"
                          : "#64748b",
                      color: "#ffffff",
                      textTransform: "uppercase",
                    }}
                  >
                    {b.status}
                  </span>
                  <span style={{ fontSize: "12px", color: "#64748b" }}>
                    Access: {b.access?.mode || "public"}
                  </span>
                </div>
                <h3 style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                  {b.title}
                </h3>
                <p style={{ fontSize: "13px", color: "#64748b", margin: "2px 0 0 0" }}>
                  Host: {b.hostName}
                </p>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <Link
                  href={`/live/${b.broadcastId}`}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    backgroundColor: "#0f172a",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  Open Studio
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(b.broadcastId)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: "1px solid #fecaca",
                    backgroundColor: "#fef2f2",
                    color: "#dc2626",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  )
}
