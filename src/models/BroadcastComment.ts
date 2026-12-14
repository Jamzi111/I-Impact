import mongoose, { Schema, Model, Document } from "mongoose"

export interface IBroadcastComment extends Document {
  broadcastId: string
  senderId: string
  senderName: string
  senderRole: string
  message: string
  isDeleted: boolean
  deletedBy?: string | null
  createdAt: Date
  updatedAt: Date
}

const BroadcastCommentSchema = new Schema<IBroadcastComment>(
  {
    broadcastId: {
      type: String,
      required: true,
      index: true,
    },
    senderId: {
      type: String,
      required: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
    },
    senderRole: {
      type: String,
      default: "viewer",
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedBy: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
)

const BroadcastComment: Model<IBroadcastComment> =
  mongoose.models.BroadcastComment ||
  mongoose.model<IBroadcastComment>("BroadcastComment", BroadcastCommentSchema)

export default BroadcastComment
