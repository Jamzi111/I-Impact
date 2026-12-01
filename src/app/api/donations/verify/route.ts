import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Donation from "@/models/Donation"
import { paystackRequest, sendDonationReceiptEmail } from "@/lib/paystack"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(request: NextRequest) {
  try {
    const reference = request.nextUrl.searchParams.get("reference")?.trim()

    if (!reference) {
      return NextResponse.json(
        { success: false, error: "Transaction reference is required." },
        { status: 400 }
      )
    }

    await connectDB()

    const verified = await paystackRequest<any>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
      "GET"
    )

    const tx = verified.data
    const isPaid = tx?.status === "success"

    if (!isPaid) {
      await Donation.findOneAndUpdate(
        { reference },
        { $set: { status: tx?.status === "abandoned" ? "abandoned" : "failed" } }
      )
      return NextResponse.json(
        {
          success: false,
          status: tx?.status || "failed",
          error: tx?.gateway_response || "Payment was not completed.",
        },
        { status: 400 }
      )
    }

    const existing = await Donation.findOne({ reference })
    if (existing && tx.amount < existing.amountSubunits) {
      return NextResponse.json(
        { success: false, error: "Verified payment amount does not match donation record." },
        { status: 400 }
      )
    }

    const meta = tx.metadata || {}
    const updated = await Donation.findOneAndUpdate(
      { reference },
      {
        $set: {
          status: "success",
          channel: tx.channel || "card",
          paystackTransactionId: tx.id,
          paidAt: tx.paid_at ? new Date(tx.paid_at) : new Date(),
          planCode: tx.plan_object?.plan_code || existing?.planCode || "",
        },
        $setOnInsert: {
          reference,
          firstName: meta.firstName || "Supporter",
          lastName: meta.lastName || "",
          email: tx.customer?.email || "",
          phone: meta.phone || "",
          amount: Math.round((tx.amount || 0) / 100),
          amountSubunits: tx.amount || 0,
          currency: tx.currency || "NGN",
          frequency: tx.plan_object?.plan_code ? "monthly" : meta.frequency || "once",
          designation: meta.designation || "general",
          designationLabel: meta.designationLabel || "Where Needed Most (General Youth Fund)",
          isAnonymous: Boolean(meta.isAnonymous),
          isDedication: Boolean(meta.isDedication),
          dedicationName: meta.dedicationName || "",
          dedicationNote: meta.dedicationNote || "",
        },
      },
      { upsert: true, new: true }
    ).lean()

    // Dispatch receipt email once via Resend
    await sendDonationReceiptEmail(reference)

    return NextResponse.json({
      success: true,
      donation: {
        reference: updated.reference,
        firstName: updated.firstName,
        email: updated.email,
        amount: updated.amount,
        currency: updated.currency,
        frequency: updated.frequency,
        designation: updated.designation,
        designationLabel: updated.designationLabel,
        isAnonymous: updated.isAnonymous,
        paidAt: updated.paidAt,
      },
    })
  } catch (error: any) {
    console.error("[Paystack Verify Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to verify donation payment." },
      { status: 500 }
    )
  }
}
