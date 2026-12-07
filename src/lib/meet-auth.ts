import crypto from "crypto"
import { NextRequest } from "next/server"
import connectDB from "@/lib/mongodb"
import Admin from "@/models/Admin"
import type { IMeetingAccess, MeetingAccessMode } from "@/models/Meeting"
import { ADMIN_COOKIE_NAME, verifySessionToken, AdminSessionPayload } from "@/lib/auth"

export interface AuthenticatedMeetUser extends AdminSessionPayload {
  groups: string[]
}

const STAFF_CREATOR_ROLES = [
  "superadmin",
  "admin",
  "meeting_host",
  "coordinator",
  "reviewer",
  "content_manager",
]

export async function getAuthenticatedStaff(
  request: NextRequest
): Promise<AuthenticatedMeetUser | null> {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value
  if (!token) return null

  const payload = await verifySessionToken(token)
  if (!payload) return null

  try {
    await connectDB()
    const liveAdmin = await Admin.findById(payload.adminId)
      .select("name email role groups isActive")
      .lean()

    if (!liveAdmin || !liveAdmin.isActive) {
      return null
    }

    return {
      adminId: String(liveAdmin._id),
      name: liveAdmin.name,
      email: liveAdmin.email,
      role: liveAdmin.role,
      groups: Array.isArray(liveAdmin.groups) ? liveAdmin.groups : [],
      exp: payload.exp,
    }
  } catch {
    return {
      ...payload,
      groups: Array.isArray(payload.groups) ? payload.groups : [],
    }
  }
}

export function canCreateMeeting(user: AuthenticatedMeetUser | null): boolean {
  if (!user) return false
  return STAFF_CREATOR_ROLES.includes(user.role)
}

export function canControlMeeting(
  user: AuthenticatedMeetUser | null,
  meeting: { hostId: string }
): boolean {
  if (!user) return false
  return (
    user.role === "superadmin" ||
    user.role === "admin" ||
    user.adminId === meeting.hostId
  )
}

export function normalizeMeetingAccess(meeting: {
  access?: Partial<IMeetingAccess> | null
  requireHostApproval?: boolean
}): IMeetingAccess {
  const raw = meeting.access
  const mode: MeetingAccessMode =
    raw?.mode && ["everyone", "administrators", "escos", "selected"].includes(raw.mode)
      ? (raw.mode as MeetingAccessMode)
      : "everyone"

  const type =
    mode === "administrators"
      ? "role"
      : mode === "escos"
      ? "group"
      : mode === "selected"
      ? "selected"
      : "open"

  const requireAuthentication =
    mode === "everyone" ? Boolean(raw?.requireAuthentication) : true

  const requireHostApproval =
    raw?.requireHostApproval !== undefined
      ? Boolean(raw.requireHostApproval)
      : Boolean(meeting.requireHostApproval)

  return {
    mode,
    type,
    allowedRoles: Array.isArray(raw?.allowedRoles) ? raw.allowedRoles : [],
    allowedGroups: Array.isArray(raw?.allowedGroups) ? raw.allowedGroups : [],
    allowedUserIds: Array.isArray(raw?.allowedUserIds) ? raw.allowedUserIds : [],
    allowedEmails: Array.isArray(raw?.allowedEmails)
      ? raw.allowedEmails.map((e) => e.toLowerCase().trim()).filter(Boolean)
      : [],
    requireAuthentication,
    requireHostApproval,
  }
}

export function buildMeetingAccessConfig(input: {
  accessMode?: string
  requireHostApproval?: boolean
  allowedUserIds?: unknown
  allowedEmails?: unknown
}): IMeetingAccess {
  const mode: MeetingAccessMode =
    input.accessMode &&
    ["everyone", "administrators", "escos", "selected"].includes(input.accessMode)
      ? (input.accessMode as MeetingAccessMode)
      : "everyone"

  const requireHostApproval = Boolean(input.requireHostApproval)

  if (mode === "administrators") {
    return {
      mode: "administrators",
      type: "role",
      allowedRoles: ["admin", "superadmin"],
      allowedGroups: [],
      allowedUserIds: [],
      allowedEmails: [],
      requireAuthentication: true,
      requireHostApproval,
    }
  }

  if (mode === "escos") {
    return {
      mode: "escos",
      type: "group",
      allowedRoles: [],
      allowedGroups: ["ESCO"],
      allowedUserIds: [],
      allowedEmails: [],
      requireAuthentication: true,
      requireHostApproval,
    }
  }

  if (mode === "selected") {
    const allowedUserIds = Array.isArray(input.allowedUserIds)
      ? Array.from(
          new Set(
            input.allowedUserIds
              .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
              .map((id) => id.trim())
          )
        )
      : []

    const allowedEmails = Array.isArray(input.allowedEmails)
      ? Array.from(
          new Set(
            input.allowedEmails
              .filter((em): em is string => typeof em === "string" && em.includes("@"))
              .map((em) => em.toLowerCase().trim())
          )
        )
      : []

    return {
      mode: "selected",
      type: "selected",
      allowedRoles: [],
      allowedGroups: [],
      allowedUserIds,
      allowedEmails,
      requireAuthentication: true,
      requireHostApproval,
    }
  }

  return {
    mode: "everyone",
    type: "open",
    allowedRoles: [],
    allowedGroups: [],
    allowedUserIds: [],
    allowedEmails: [],
    requireAuthentication: false,
    requireHostApproval,
  }
}

export function evaluateMeetingAccess(
  user: AuthenticatedMeetUser | null,
  meeting: {
    hostId: string
    access?: Partial<IMeetingAccess> | null
    requireHostApproval?: boolean
  }
): {
  allowed: boolean
  requiresAuth: boolean
  reason?: string
  access: IMeetingAccess
} {
  const access = normalizeMeetingAccess(meeting)

  if (access.mode === "everyone" && !access.requireAuthentication) {
    return { allowed: true, requiresAuth: false, access }
  }

  if (!user) {
    const authMessages: Record<MeetingAccessMode, string> = {
      everyone: "Please sign in with your I-IMPACT account to join this meeting.",
      administrators:
        "This meeting is for I-IMPACT Administrators only. Please sign in with your administrator account.",
      escos:
        "This meeting is for verified ESCO group members only. Please sign in with your I-IMPACT account.",
      selected:
        "This meeting is restricted to selected participants only. Please sign in to verify your invitation.",
    }
    return {
      allowed: false,
      requiresAuth: true,
      reason: authMessages[access.mode],
      access,
    }
  }

  // The host who created the meeting is always authorized to enter it
  if (user.adminId === meeting.hostId) {
    return { allowed: true, requiresAuth: true, access }
  }

  if (access.mode === "administrators" || access.type === "role") {
    const allowedRoles = access.allowedRoles.length > 0 ? access.allowedRoles : ["admin", "superadmin"]
    if (allowedRoles.includes(user.role)) {
      return { allowed: true, requiresAuth: true, access }
    }
    return {
      allowed: false,
      requiresAuth: true,
      reason: "Access denied. Only authorized I-IMPACT Administrators can join this meeting.",
      access,
    }
  }

  if (access.mode === "escos" || access.type === "group") {
    const allowedGroups = access.allowedGroups.length > 0 ? access.allowedGroups : ["ESCO"]
    const hasGroup = user.groups.some((g) => allowedGroups.includes(g))
    if (hasGroup) {
      return { allowed: true, requiresAuth: true, access }
    }
    return {
      allowed: false,
      requiresAuth: true,
      reason: "Access denied. Only verified members of the ESCO group can attend this meeting.",
      access,
    }
  }

  if (access.mode === "selected" || access.type === "selected") {
    const emailLower = user.email.toLowerCase().trim()
    const isSelected =
      access.allowedUserIds.includes(user.adminId) ||
      access.allowedEmails.includes(emailLower)

    if (isSelected) {
      return { allowed: true, requiresAuth: true, access }
    }
    return {
      allowed: false,
      requiresAuth: true,
      reason: "Access denied. This meeting is limited to participants selected by the host.",
      access,
    }
  }

  return { allowed: true, requiresAuth: false, access }
}

export async function verifyParticipantAccess(
  participant: { userId?: string | null; userEmail?: string | null; role?: string },
  meeting: {
    hostId: string
    access?: Partial<IMeetingAccess> | null
    requireHostApproval?: boolean
  }
): Promise<{ allowed: boolean; reason?: string }> {
  const access = normalizeMeetingAccess(meeting)
  if (!access.requireAuthentication && access.mode === "everyone") {
    return { allowed: true }
  }

  if (!participant.userId) {
    return {
      allowed: false,
      reason: "Unauthenticated guests do not satisfy this meeting's access policy.",
    }
  }

  await connectDB()
  const adminDoc = await Admin.findById(participant.userId)
    .select("name email role groups isActive")
    .lean()

  if (!adminDoc || !adminDoc.isActive) {
    return {
      allowed: false,
      reason: "This participant's I-IMPACT account is inactive or no longer exists.",
    }
  }

  const liveUser: AuthenticatedMeetUser = {
    adminId: String(adminDoc._id),
    name: adminDoc.name,
    email: adminDoc.email,
    role: adminDoc.role,
    groups: Array.isArray(adminDoc.groups) ? adminDoc.groups : [],
    exp: Date.now() + 60_000,
  }

  const evaluation = evaluateMeetingAccess(liveUser, meeting)
  return {
    allowed: evaluation.allowed,
    reason: evaluation.reason,
  }
}

export function generateOpaqueRoomId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
  const bytes = crypto.randomBytes(8)
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")
  return `imp-${chars.slice(0, 4)}-${chars.slice(4, 8)}`
}

export function generateOpaqueParticipantId(): string {
  return `p_${crypto.randomBytes(10).toString("hex")}`
}