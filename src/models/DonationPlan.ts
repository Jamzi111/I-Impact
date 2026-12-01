import mongoose, { Schema, Model, Document } from "mongoose"

export interface IDonationPlan extends Document {
  amount: number
  amountSubunits: number
  currency: "NGN" | "USD" | "GBP"
  interval: "monthly"
  planCode: string
  name: string
  createdAt: Date
  updatedAt: Date
}

const DonationPlanSchema = new Schema<IDonationPlan>(
  {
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
      required: true,
    },
    interval: {
      type: String,
      enum: ["monthly"],
      default: "monthly",
    },
    planCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    collection: "donation_plans",
    timestamps: true,
  }
)

DonationPlanSchema.index({ amount: 1, currency: 1, interval: 1 }, { unique: true })

const DonationPlan: Model<IDonationPlan> =
  mongoose.models.DonationPlan || mongoose.model<IDonationPlan>("DonationPlan", DonationPlanSchema)

export default DonationPlan
