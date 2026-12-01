import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Donation from "@/models/Donation"
import { ADMIN_COOKIE_NAME, verifySessionToken } from "@/lib/auth"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value
    const session = token ? await verifySessionToken(token) : null
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    const donations = await Donation.find().sort({ createdAt: -1 }).lean()

    const successful = donations.filter((d: any) => d.status === "success")
    const totalsByCurrency: Record<"NGN" | "USD" | "GBP", number> = {
      NGN: 0,
      USD: 0,
      GBP: 0,
    }

    for (const d of successful) {
      const curr = (d as any).currency as "NGN" | "USD" | "GBP"
      if (curr in totalsByCurrency) {
        totalsByCurrency[curr] += (d as any).amount || 0
      }
    }

    const monthlyChampionsEmails = new Set(
      successful.filter((d: any) => d.frequency === "monthly").map((d: any) => d.email)
    )

    return NextResponse.json({
      success: true,
      donations,
      summary: {
        totalCount: donations.length,
        successfulCount: successful.length,
        monthlyChampionsCount: monthlyChampionsEmails.size,
        totalsByCurrency,
      },
    })
  } catch (error: any) {
    console.error("[Admin Donations API Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load donations" },
      { status: 500 }
    )
  }
}
