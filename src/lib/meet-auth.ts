import crypto from "crypto"
import { NextRequest } from "next/server"
import { ADMIN_COOKIE_NAME, verifySessionToken, AdminSessionPayload } from "@/lib/auth"

export async function getAuthenticatedStaff(request: NextRequest): Promise<AdminSessionPayload | null> {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value
  if (!token) return null
  return await verifySessionToken(token)
}

export function canControlMeeting(
  session: AdminSessionPayload | null,
  meeting: { hostId: string }
): boolean {
  if (!session) return false
  return (
    session.role === "superadmin" ||
    session.role === "admin" ||
    session.adminId === meeting.hostId
  )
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
