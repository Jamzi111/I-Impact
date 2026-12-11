export type MeetParticipantRole = "host" | "guest"
export type MeetingAccessMode = "everyone" | "administrators" | "escos" | "selected"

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
  accessMode?: MeetingAccessMode
  requireHostApproval: boolean
  audioOnly?: boolean
  allowParticipantVideo?: boolean
  participantCount: number
  createdAt: string
  scheduledFor?: string
  durationLabel?: string
}

export const ACCESS_MODE_META: Record<
  MeetingAccessMode,
  { label: string; shortLabel: string; description: string; bg: string; color: string; border: string }
> = {
  everyone: {
    label: "Everyone with the link",
    shortLabel: "Open to Everyone",
    description: "Open — Anyone invited with the meeting link or code can join.",
    bg: "#ECFDF5",
    color: "#047857",
    border: "#A7F3D0",
  },
  administrators: {
    label: "Administrators only",
    shortLabel: "Admins Only",
    description: "Only authenticated I-IMPACT administrators can attend.",
    bg: "#EFF6FF",
    color: "#1D4ED8",
    border: "#BFDBFE",
  },
  escos: {
    label: "ESCOs only",
    shortLabel: "ESCOs Only",
    description: "Only verified members of the ESCO organizational group can attend.",
    bg: "#F0FDFA",
    color: "#0F766E",
    border: "#99F6E4",
  },
  selected: {
    label: "Selected participants",
    shortLabel: "Selected Only",
    description: "Only specific people chosen by the host are allowed to attend.",
    bg: "#F5F3FF",
    color: "#6D28D9",
    border: "#DDD6FE",
  },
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