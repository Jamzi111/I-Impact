"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

interface BroadcastItem {
  broadcastId: string
  title: string
  description?: string
  hostName: string
  status: "scheduled" | "live" | "ended"
  scheduledFor?: string | null
}

export default function LiveDirectoryPage() {
  const [broadcasts, setBroadcasts] = useState<BroadcastItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/live")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.broadcasts)) {
          setBroadcasts(data.broadcasts)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <main style={{ maxWidth: "1080px", margin: "0 auto", padding: "40px 16px" }}>
      <h1 style={{ fontSize: "28px", fontWeight: 800, color: "#0f172a", marginBottom: "8px" }}>
        I IMPACT Live
      </h1>
      <p style={{ fontSize: "15px", color: "#475569", marginBottom: "28px" }}>
        Watch live broadcasts and upcoming community events.
      </p>

      {loading ? (
        <p style={{ color: "#64748b" }}>Loading broadcasts...</p>
      ) : broadcasts.length === 0 ? (
        <div
          style={{
            padding: "40px 24px",
            textAlign: "center",
            backgroundColor: "#f8fafc",
            borderRadius: "16px",
            border: "1px solid #e2e8f0",
            color: "#64748b",
          }}
        >
          No live or upcoming broadcasts right now.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: "16px",
          }}
        >
          {broadcasts.map((item) => (
            <Link
              key={item.broadcastId}
              href={`/live/${item.broadcastId}`}
              style={{
                display: "block",
                padding: "20px",
                borderRadius: "14px",
                border: "1px solid #e2e8f0",
                backgroundColor: "#ffffff",
                textDecoration: "none",
                color: "inherit",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "3px 8px",
                    borderRadius: "9999px",
                    backgroundColor: item.status === "live" ? "#e11d48" : "#e2e8f0",
                    color: item.status === "live" ? "#ffffff" : "#334155",
                    textTransform: "uppercase",
                  }}
                >
                  {item.status}
                </span>
              </div>
              <h2 style={{ fontSize: "17px", fontWeight: 700, color: "#0f172a", margin: "0 0 6px 0" }}>
                {item.title}
              </h2>
              <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                Hosted by {item.hostName}
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}
