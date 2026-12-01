import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"
import connectDB from "@/lib/mongodb"
import Donation, { DonationCurrency, DonationFrequency } from "@/models/Donation"
import {
  DESIGNATION_LABELS,
  MIN_DONATION_BY_CURRENCY,
  findOrCreateMonthlyPlan,
  paystackRequest,
} from "@/lib/paystack"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      firstName,
      lastName,
      email,
      phone = "",
      amount: rawAmount,
      currency = "NGN",
      frequency = "once",
      designation = "general",
      isAnonymous = false,
      isDedication = false,
      dedicationName = "",
      dedicationNote = "",
    } = body

    const cleanCurrency = (["NGN", "USD", "GBP"].includes(currency) ? currency : "NGN") as DonationCurrency
    const cleanFrequency = (frequency === "monthly" ? "monthly" : "once") as DonationFrequency
    const amount = Number(rawAmount)

    if (!firstName?.trim() || !lastName?.trim()) {
      return NextResponse.json(
        { success: false, error: "Please provide your first and last name." },
        { status: 400 }
      )
    }

    if (!email?.trim() || !email.includes("@")) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid email address for your official receipt." },
        { status: 400 }
      )
    }

    const minAmount = MIN_DONATION_BY_CURRENCY[cleanCurrency]
    if (!Number.isFinite(amount) || amount < minAmount) {
      return NextResponse.json(
        { success: false, error: `Minimum donation amount for ${cleanCurrency} is ${minAmount.toLocaleString()}.` },
        { status: 400 }
      )
    }

    await connectDB()

    const reference = `IMP-${new Date().getFullYear()}-${crypto.randomBytes(5).toString("hex").toUpperCase()}`
    const amountSubunits = Math.round(amount * 100)
    const designationLabel = DESIGNATION_LABELS[designation] || DESIGNATION_LABELS.general

    // Option 1: Monthly Champion creates/reuses a dynamic Paystack Plan
    let planCode = ""
    if (cleanFrequency === "monthly") {
      planCode = await findOrCreateMonthlyPlan(amount, cleanCurrency)
    }

    const origin =
      request.headers.get("origin") ||
      request.nextUrl.origin ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000"
    const baseUrl = origin.replace(/\/$/, "")

    const paystackPayload: Record<string, any> = {
      email: email.toLowerCase().trim(),
      amount: amountSubunits,
      currency: cleanCurrency,
      reference,
      callback_url: `${baseUrl}/donate`,
      metadata: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        frequency: cleanFrequency,
        designation,
        designationLabel,
        isAnonymous: Boolean(isAnonymous),
        isDedication: Boolean(isDedication),
        dedicationName: dedicationName.trim(),
        dedicationNote: dedicationNote.trim(),
      },
    }

    if (cleanFrequency === "monthly" && planCode) {
      paystackPayload.plan = planCode
      // Paystack subscriptions require card authorization for recurring auto-debit
      paystackPayload.channels = ["card"]
    }

    const initialized = await paystackRequest<{
      authorization_url: string
      access_code: string
      reference: string
    }>("/transaction/initialize", "POST", paystackPayload)

    // Record pending donation in MongoDB
    await Donation.create({
      reference,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.toLowerCase().trim(),
      phone: phone.trim(),
      amount,
      amountSubunits,
      currency: cleanCurrency,
      frequency: cleanFrequency,
      designation,
      designationLabel,
      isAnonymous: Boolean(isAnonymous),
      isDedication: Boolean(isDedication),
      dedicationName: dedicationName.trim(),
      dedicationNote: dedicationNote.trim(),
      status: "pending",
      planCode,
    })

    return NextResponse.json({
      success: true,
      authorization_url: initialized.data.authorization_url,
      access_code: initialized.data.access_code,
      reference: initialized.data.reference,
    })
  } catch (error: any) {
    console.error("[Paystack Initialize Error]:", error)
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Unable to initialize payment gateway. Please try again.",
      },
      { status: 500 }
    )
  }
}
