import mongoose, { Schema, Model, Document } from "mongoose"

export type ModerationAction = "mute" | "block"

export interface IBroadcastModeration extends Document {
  broadcastId: string
  participantId: string
  participantName: string
  action: ModerationAction
  moderatorId: string
  createdAt: Date
  updatedAt: Date
}

const BroadcastModerationSchema = new Schema<IBroadcastModeration>(
  {
    broadcastId: {
      type: String,
      required: true,
      index: true,
    },
    participantId: {
      type: String,
      required: true,
      index: true,
    },
    participantName: {
      type: String,
      default: "Viewer",
    },
    action: {
      type: String,
      enum: ["mute", "block"],
      required: true,
    },
    moderatorId: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
)

BroadcastModerationSchema.index(
  { broadcastId: 1, participantId: 1 },
  { unique: true }
)

const BroadcastModeration: Model<IBroadcastModeration> =
  mongoose.models.BroadcastModeration ||
  mongoose.model<IBroadcastModeration>(
    "BroadcastModeration",
    BroadcastModerationSchema
  )

export default BroadcastModeration
