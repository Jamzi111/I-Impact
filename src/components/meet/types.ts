export type MeetParticipantRole = "host" | "guest"

export interface MeetParticipant {
  id: string
  displayName: string
  role: MeetParticipantRole
  isMuted: boolean
  isSpeaking: boolean
  handRaised?: boolean
  joinedAt: string
}

export interface WaitingGuest {
  id: string
  displayName: string
  requestedAt: string
}

export interface MeetRoomSummary {
  roomId: string
  title: string
  hostName: string
  status: "active" | "scheduled" | "ended"
  requireHostApproval: boolean
  participantCount: number
  createdAt: string
  scheduledFor?: string
  durationLabel?: string
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "II"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function extractRoomIdFromInput(rawInput: string): string {
  const trimmed = rawInput.trim()
  if (!trimmed) return ""
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const url = new URL(trimmed)
      const segments = url.pathname.split("/").filter(Boolean)
      const roomIdx = segments.indexOf("room")
      if (roomIdx !== -1 && segments[roomIdx + 1]) {
        return segments[roomIdx + 1]
      }
      return segments[segments.length - 1] || ""
    }
  } catch {
    // Not a full URL; fall through to path/code parsing
  }
  const cleanPath = trimmed.replace(/^\/+/, "")
  if (cleanPath.includes("/")) {
    const parts = cleanPath.split("/").filter(Boolean)
    return parts[parts.length - 1] || ""
  }
  return cleanPath
}

export function generateOpaqueRoomId(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789"
  const segment = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  return `imp-${segment(4)}-${segment(4)}`
}
