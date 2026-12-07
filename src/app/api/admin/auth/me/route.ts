import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Admin from "@/models/Admin"
import { ADMIN_COOKIE_NAME, verifySessionToken } from "@/lib/auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value

  if (!token) {
    return NextResponse.json({ authenticated: false })
  }

  const payload = await verifySessionToken(token)

  if (!payload) {
    return NextResponse.json({ authenticated: false })
  }

  try {
    await connectDB()
    const liveAdmin = await Admin.findById(payload.adminId)
      .select("name email role groups isActive")
      .lean()

    if (!liveAdmin || !liveAdmin.isActive) {
      return NextResponse.json({ authenticated: false })
    }

    return NextResponse.json({
      authenticated: true,
      admin: {
        adminId: String(liveAdmin._id),
        name: liveAdmin.name,
        email: liveAdmin.email,
        role: liveAdmin.role,
        groups: Array.isArray(liveAdmin.groups) ? liveAdmin.groups : [],
      },
    })
  } catch {
    return NextResponse.json({
      authenticated: true,
      admin: {
        adminId: payload.adminId,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        groups: Array.isArray(payload.groups) ? payload.groups : [],
      },
    })
  }
}

