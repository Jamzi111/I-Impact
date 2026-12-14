import type { BroadcastAccessMode, IBroadcast, IBroadcastAccess } from "@/models/Broadcast"
import { AuthenticatedMeetUser, canCreateMeeting } from "@/lib/meet-auth"

export function canCreateBroadcast(user: AuthenticatedMeetUser | null): boolean {
  return canCreateMeeting(user)
}

export function canControlBroadcast(
  user: AuthenticatedMeetUser | null,
  broadcast: Pick<IBroadcast, "hostId">
): boolean {
  if (!user) return false
  return (
    user.role === "superadmin" ||
    user.role === "admin" ||
    user.adminId === broadcast.hostId
  )
}

export function canModerateBroadcast(
  user: AuthenticatedMeetUser | null,
  broadcast: Pick<IBroadcast, "hostId" | "moderatorIds">
): boolean {
  if (!user) return false
  if (canControlBroadcast(user, broadcast)) return true
  return Array.isArray(broadcast.moderatorIds) && broadcast.moderatorIds.includes(user.adminId)
}

const VALID_MODES: BroadcastAccessMode[] = [
  "public",
  "members",
  "administrators",
  "escos",
  "selected",
]

export function buildBroadcastAccessConfig(input?: {
  mode?: string
  allowedRoles?: unknown
  allowedGroups?: unknown
  allowedUserIds?: unknown
  allowedEmails?: unknown
  requireAuthentication?: boolean
}): IBroadcastAccess {
  const mode: BroadcastAccessMode =
    input?.mode && VALID_MODES.includes(input.mode as BroadcastAccessMode)
      ? (input.mode as BroadcastAccessMode)
      : "public"

  const allowedRoles = Array.isArray(input?.allowedRoles)
    ? input.allowedRoles.map((r) => String(r).trim()).filter(Boolean)
    : mode === "administrators"
    ? ["superadmin", "admin"]
    : []

  const allowedGroups = Array.isArray(input?.allowedGroups)
    ? input.allowedGroups.map((g) => String(g).trim()).filter(Boolean)
    : mode === "escos"
    ? ["esco"]
    : []

  const allowedUserIds = Array.isArray(input?.allowedUserIds)
    ? input.allowedUserIds.map((id) => String(id).trim()).filter(Boolean)
    : []

  const allowedEmails = Array.isArray(input?.allowedEmails)
    ? input.allowedEmails.map((e) => String(e).toLowerCase().trim()).filter(Boolean)
    : []

  const requireAuthentication =
    mode === "public" ? Boolean(input?.requireAuthentication) : true

  return {
    mode,
    allowedRoles,
    allowedGroups,
    allowedUserIds,
    allowedEmails,
    requireAuthentication,
  }
}

export function checkBroadcastAccess(
  broadcast: Pick<IBroadcast, "hostId" | "moderatorIds" | "access">,
  user: AuthenticatedMeetUser | null
): { allowed: boolean; reason?: string } {
  const access = broadcast.access || {
    mode: "public",
    allowedRoles: [],
    allowedGroups: [],
    allowedUserIds: [],
    allowedEmails: [],
    requireAuthentication: false,
  }

  // Host, moderators, and admins always have access
  if (user && canModerateBroadcast(user, broadcast)) {
    return { allowed: true }
  }

  if (access.mode === "public" && !access.requireAuthentication) {
    return { allowed: true }
  }

  if (!user) {
    return { allowed: false, reason: "Authentication is required to watch this broadcast." }
  }

  if (access.mode === "public" || access.mode === "members") {
    return { allowed: true }
  }

  if (access.mode === "administrators") {
    const roles = access.allowedRoles.length > 0 ? access.allowedRoles : ["superadmin", "admin"]
    if (roles.includes(user.role)) {
      return { allowed: true }
    }
    return { allowed: false, reason: "This broadcast is restricted to administrators." }
  }

  if (access.mode === "escos") {
    const groups = access.allowedGroups.length > 0 ? access.allowedGroups : ["esco"]
    const hasGroup = user.groups.some((g) => groups.includes(g.toLowerCase()))
    if (hasGroup) {
      return { allowed: true }
    }
    return { allowed: false, reason: "This broadcast is restricted to verified ESCO members." }
  }

  if (access.mode === "selected") {
    const email = user.email.toLowerCase()
    if (
      access.allowedUserIds.includes(user.adminId) ||
      access.allowedEmails.includes(email)
    ) {
      return { allowed: true }
    }
    return { allowed: false, reason: "You are not on the invite list for this broadcast." }
  }

  return { allowed: false, reason: "Access denied." }
}
