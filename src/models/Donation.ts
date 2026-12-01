import mongoose, { Schema, Model, Document } from "mongoose"

export type DonationCurrency = "NGN" | "USD" | "GBP"
export type DonationFrequency = "once" | "monthly"
export type DonationStatus = "pending" | "success" | "failed" | "abandoned"

export interface IDonation extends Document {
  reference: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  amount: number
  amountSubunits: number
  currency: DonationCurrency
  frequency: DonationFrequency
  designation: string
  designationLabel: string
  isAnonymous: boolean
  isDedication: boolean
  dedicationName?: string
  dedicationNote?: string
  status: DonationStatus
  planCode?: string
  subscriptionCode?: string
  channel?: string
  paystackTransactionId?: number
  paidAt?: Date
  receiptSent: boolean
  isRenewal: boolean
  createdAt: Date
  updatedAt: Date
}

const DonationSchema = new Schema<IDonation>(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    amount: {
      type: Number,
      required: true,
    },
    amountSubunits: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      enum: ["NGN", "USD", "GBP"],
      default: "NGN",
      index: true,
    },
    frequency: {
      type: String,
      enum: ["once", "monthly"],
      default: "once",
      index: true,
    },
    designation: {
      type: String,
      default: "general",
      trim: true,
    },
    designationLabel: {
      type: String,
      default: "Where Needed Most (General Youth Fund)",
      trim: true,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    isDedication: {
      type: Boolean,
      default: false,
    },
    dedicationName: {
      type: String,
      trim: true,
      default: "",
    },
    dedicationNote: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["pending", "success", "failed", "abandoned"],
      default: "pending",
      index: true,
    },
    planCode: {
      type: String,
      trim: true,
      default: "",
    },
    subscriptionCode: {
      type: String,
      trim: true,
      default: "",
    },
    channel: {
      type: String,
      trim: true,
      default: "",
    },
    paystackTransactionId: {
      type: Number,
    },
    paidAt: {
      type: Date,
    },
    receiptSent: {
      type: Boolean,
      default: false,
    },
    isRenewal: {
      type: Boolean,
      default: false,
    },
  },
  {
    collection: "donations",
    timestamps: true,
  }
)

DonationSchema.index({ createdAt: -1 })

const Donation: Model<IDonation> =
  mongoose.models.Donation || mongoose.model<IDonation>("Donation", DonationSchema)

export default Donation
