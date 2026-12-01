import { NextRequest, NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Donation from "@/models/Donation"
import { sendDonationReceiptEmail, verifyPaystackSignature } from "@/lib/paystack"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text()
    const signature = request.headers.get("x-paystack-signature")

    if (!verifyPaystackSignature(rawBody, signature)) {
      return NextResponse.json({ success: false, error: "Invalid Paystack signature" }, { status: 401 })
    }

    const event = JSON.parse(rawBody)
    const eventType = event?.event
    const data = event?.data || {}

    await connectDB()

    if (eventType === "charge.success") {
      const reference = data.reference
      if (!reference) {
        return NextResponse.json({ received: true })
      }

      const existing = await Donation.findOne({ reference })

      if (existing) {
        existing.status = "success"
        existing.channel = data.channel || existing.channel
        existing.paystackTransactionId = data.id || existing.paystackTransactionId
        existing.paidAt = data.paid_at ? new Date(data.paid_at) : new Date()
        if (data.plan?.plan_code) {
          existing.planCode = data.plan.plan_code
        }
        await existing.save()
      } else {
        // New reference from Paystack means an automatic monthly subscription renewal!
        const customerEmail = (data.customer?.email || "").toLowerCase().trim()
        const planCode = data.plan?.plan_code || ""
        const meta = data.metadata || {}

        // Look up original donor record so designation/dedication carry over cleanly
        const priorDonation = customerEmail
          ? await Donation.findOne({
              email: customerEmail,
              ...(planCode ? { planCode } : { frequency: "monthly" }),
            })
              .sort({ createdAt: -1 })
              .lean()
          : null

        await Donation.create({
          reference,
          firstName: priorDonation?.firstName || meta.firstName || data.customer?.first_name || "Monthly",
          lastName: priorDonation?.lastName || meta.lastName || data.customer?.last_name || "Champion",
          email: customerEmail,
          phone: priorDonation?.phone || meta.phone || "",
          amount: Math.round((data.amount || 0) / 100),
          amountSubunits: data.amount || 0,
          currency: data.currency || priorDonation?.currency || "NGN",
          frequency: planCode || priorDonation ? "monthly" : meta.frequency || "once",
          designation: priorDonation?.designation || meta.designation || "general",
          designationLabel:
            priorDonation?.designationLabel ||
            meta.designationLabel ||
            "Where Needed Most (General Youth Fund)",
          isAnonymous: priorDonation?.isAnonymous ?? Boolean(meta.isAnonymous),
          isDedication: priorDonation?.isDedication ?? Boolean(meta.isDedication),
          dedicationName: priorDonation?.dedicationName || meta.dedicationName || "",
          dedicationNote: priorDonation?.dedicationNote || meta.dedicationNote || "",
          status: "success",
          planCode,
          subscriptionCode: priorDonation?.subscriptionCode || "",
          channel: data.channel || "card",
          paystackTransactionId: data.id,
          paidAt: data.paid_at ? new Date(data.paid_at) : new Date(),
          isRenewal: Boolean(priorDonation || planCode),
        })
      }

      await sendDonationReceiptEmail(reference)
    } else if (eventType === "subscription.create") {
      const customerEmail = (data.customer?.email || "").toLowerCase().trim()
      const subscriptionCode = data.subscription_code || ""
      const planCode = data.plan?.plan_code || ""

      if (customerEmail && subscriptionCode) {
        await Donation.findOneAndUpdate(
          { email: customerEmail, frequency: "monthly", ...(planCode ? { planCode } : {}) },
          { $set: { subscriptionCode } },
          { sort: { createdAt: -1 } }
        )
      }
    }

    return NextResponse.json({ success: true, received: true })
  } catch (error: any) {
    console.error("[Paystack Webhook Error]:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Webhook processing failed" },
      { status: 500 }
    )
  }
}
