import mongoose, { Schema, Model, Document } from "mongoose"

export type BroadcastStatus = "scheduled" | "live" | "ended"
export type BroadcastAccessMode =
  | "public"
  | "members"
  | "administrators"
  | "escos"
  | "selected"

export interface IBroadcastAccess {
  mode: BroadcastAccessMode
  allowedRoles: string[]
  allowedGroups: string[]
  allowedUserIds: string[]
  allowedEmails: string[]
  requireAuthentication: boolean
}

export interface IBroadcast extends Document {
  broadcastId: string
  roomId: string
  title: string
  description?: string
  hostId: string
  hostName: string
  moderatorIds: string[]
  status: BroadcastStatus
  access: IBroadcastAccess
  isPublicListed: boolean
  allowComments: boolean
  allowReactions: boolean
  viewerCount: number
  peakViewerCount: number
  scheduledFor?: Date | null
  startedAt?: Date | null
  endedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

const BroadcastAccessSchema = new Schema<IBroadcastAccess>(
  {
    mode: {
      type: String,
      enum: ["public", "members", "administrators", "escos", "selected"],
      default: "public",
    },
    allowedRoles: {
      type: [String],
      default: [],
    },
    allowedGroups: {
      type: [String],
      default: [],
    },
    allowedUserIds: {
      type: [String],
      default: [],
    },
    allowedEmails: {
      type: [String],
      default: [],
    },
    requireAuthentication: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
)

const BroadcastSchema = new Schema<IBroadcast>(
  {
    broadcastId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    roomId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Broadcast title is required"],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    hostId: {
      type: String,
      required: true,
      index: true,
    },
    hostName: {
      type: String,
      required: true,
      trim: true,
    },
    moderatorIds: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["scheduled", "live", "ended"],
      default: "scheduled",
      index: true,
    },
    access: {
      type: BroadcastAccessSchema,
      default: () => ({
        mode: "public",
        allowedRoles: [],
        allowedGroups: [],
        allowedUserIds: [],
        allowedEmails: [],
        requireAuthentication: false,
      }),
    },
    isPublicListed: {
      type: Boolean,
      default: true,
    },
    allowComments: {
      type: Boolean,
      default: true,
    },
    allowReactions: {
      type: Boolean,
      default: true,
    },
    viewerCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    peakViewerCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    scheduledFor: {
      type: Date,
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
)

const Broadcast: Model<IBroadcast> =
  mongoose.models.Broadcast || mongoose.model<IBroadcast>("Broadcast", BroadcastSchema)

export default Broadcast
