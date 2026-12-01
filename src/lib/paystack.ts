import crypto from "crypto"
import DonationPlan from "@/models/DonationPlan"
import Donation, { DonationCurrency } from "@/models/Donation"
import { sendEmailBroadcast } from "@/lib/email"

const PAYSTACK_BASE_URL = "https://api.paystack.co"

export const CURRENCY_SYMBOLS: Record<DonationCurrency, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
}

export const MIN_DONATION_BY_CURRENCY: Record<DonationCurrency, number> = {
  NGN: 1000,
  USD: 5,
  GBP: 5,
}

export const DESIGNATION_LABELS: Record<string, string> = {
  general: "Where Needed Most (General Youth Fund)",
  stem: "Secondary School STEM & Maker Kits",
  mentorship: "Youth Mentorship & AS A TEEN Leadership Summits",
  girl_child: "Girl-Child Tech & Digital Inclusion",
}

function getPaystackSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY
  if (!key) {
    throw new Error("PAYSTACK_SECRET_KEY is not configured in environment variables.")
  }
  return key
}

export async function paystackRequest<T = any>(
  endpoint: string,
  method: "GET" | "POST" = "GET",
  body?: Record<string, any>
): Promise<{ status: boolean; message: string; data: T }> {
  const secretKey = getPaystackSecretKey()

  const response = await fetch(`${PAYSTACK_BASE_URL}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  })

  const json = await response.json().catch(() => ({}))

  if (!response.ok || !json?.status) {
    const errMsg = json?.message || `Paystack API request failed (${response.status})`
    throw new Error(errMsg)
  }

  return json
}

/**
 * Finds a cached Paystack Monthly Plan for the exact currency & amount,
 * or creates a new monthly Plan on Paystack and saves its plan_code.
 */
export async function findOrCreateMonthlyPlan(
  amount: number,
  currency: DonationCurrency
): Promise<string> {
  const amountSubunits = Math.round(amount * 100)

  const existing = await DonationPlan.findOne({
    amount,
    currency,
    interval: "monthly",
  }).lean()

  if (existing?.planCode) {
    return existing.planCode
  }

  const symbol = CURRENCY_SYMBOLS[currency] || currency
  const planName = `I-IMPACT Monthly Champion - ${symbol}${amount.toLocaleString()} (${currency})`

  const created = await paystackRequest<{ plan_code: string; name: string }>("/plan", "POST", {
    name: planName,
    interval: "monthly",
    amount: amountSubunits,
    currency,
    description: `Monthly recurring sponsorship for I-IMPACT Initiative (${symbol}${amount.toLocaleString()}/month)`,
  })

  const planCode = created.data.plan_code

  try {
    await DonationPlan.create({
      amount,
      amountSubunits,
      currency,
      interval: "monthly",
      planCode,
      name: planName,
    })
  } catch (err: any) {
    // Handle race condition if another concurrent request created the exact same plan
    if (err?.code === 11000) {
      const winner = await DonationPlan.findOne({ amount, currency, interval: "monthly" }).lean()
      if (winner?.planCode) return winner.planCode
    }
    throw err
  }

  return planCode
}

/**
 * Verifies the x-paystack-signature HMAC SHA-512 header from Paystack webhooks.
 */
export function verifyPaystackSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader) return false
  const secretKey = getPaystackSecretKey()
  const expectedHash = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex")
  return expectedHash === signatureHeader
}

/**
 * Sends a formal donation receipt email via Resend exactly once per transaction.
 */
export async function sendDonationReceiptEmail(reference: string): Promise<void> {
  // Atomically claim receipt sending so callback + webhook cannot double-send
  const donation = await Donation.findOneAndUpdate(
    { reference, status: "success", receiptSent: false },
    { $set: { receiptSent: true } },
    { new: true }
  ).lean()

  if (!donation) return

  const symbol = CURRENCY_SYMBOLS[donation.currency as DonationCurrency] || donation.currency
  const formattedAmount = `${symbol}${donation.amount.toLocaleString()} ${donation.currency}`
  const frequencyText = donation.frequency === "monthly" ? "Monthly Champion (Recurring)" : "One-Time Gift"
  const donorGreeting = donation.isAnonymous ? "Valued Supporter" : donation.firstName
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://i-impact.org"

  const dedicationLine =
    donation.isDedication && donation.dedicationName
      ? `\nDedication: ${donation.dedicationName}${donation.dedicationNote ? ` — "${donation.dedicationNote}"` : ""}`
      : ""

  try {
    await sendEmailBroadcast({
      to: [donation.email],
      subject: `I-IMPACT Donation Receipt (${donation.reference})`,
      title: donation.isRenewal
        ? "Thank You for Your Monthly Support!"
        : "Thank You for Empowering Youth Champions!",
      message: `Dear ${donorGreeting},\n\nThank you for your generous contribution to the I-IMPACT Initiative. Your payment has been verified and confirmed.\n\nOFFICIAL RECEIPT SUMMARY\n• Transaction Reference: ${donation.reference}\n• Amount Contributed: ${formattedAmount}\n• Giving Frequency: ${frequencyText}\n• Designated Cause: ${donation.designationLabel}\n• Date Confirmed: ${new Date(donation.paidAt || Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}${dedicationLine}\n\n${
        donation.frequency === "monthly"
          ? "As a Monthly Champion, Paystack will automatically process your next monthly contribution and email you a management link if you ever wish to update or cancel your subscription."
          : "Every contribution goes directly toward equipping secondary school STEM hubs, mentorship summits, and youth leadership programs."
      }`,
      actionUrl: `${siteUrl}/impact`,
      actionLabel: "Explore Our Impact",
      category: "Official Receipt",
    })
  } catch (err) {
    console.error("[Donation Receipt Email Error]:", err)
  }
}
