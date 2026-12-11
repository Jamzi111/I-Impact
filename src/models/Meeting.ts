import mongoose, { Schema, Model, Document } from "mongoose"

export type MeetingStatus = "scheduled" | "active" | "ended"
export type MeetingAccessMode = "everyone" | "administrators" | "escos" | "selected"
export type MeetingAccessRuleType = "open" | "role" | "group" | "selected"

export interface IMeetingAccess {
  mode: MeetingAccessMode
  type: MeetingAccessRuleType
  allowedRoles: string[]
  allowedGroups: string[]
  allowedUserIds: string[]
  allowedEmails: string[]
  requireAuthentication: boolean
  requireHostApproval: boolean
}

export interface IMeeting extends Document {
  roomId: string
  title: string
  hostId: string
  hostName: string
  status: MeetingStatus
  access: IMeetingAccess
  requireHostApproval: boolean
  audioOnly: boolean
  allowParticipantVideo: boolean
  maxParticipants: number
  scheduledFor?: Date | null
  durationMinutes: number
  startedAt?: Date | null
  endedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

const MeetingAccessSchema = new Schema<IMeetingAccess>(
  {
    mode: {
      type: String,
      enum: ["everyone", "administrators", "escos", "selected"],
      default: "everyone",
    },
    type: {
      type: String,
      enum: ["open", "role", "group", "selected"],
      default: "open",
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
    requireHostApproval: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
)

const MeetingSchema = new Schema<IMeeting>(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Meeting title is required"],
      trim: true,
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
    status: {
      type: String,
      enum: ["scheduled", "active", "ended"],
      default: "active",
      index: true,
    },
    access: {
      type: MeetingAccessSchema,
      default: () => ({
        mode: "everyone",
        type: "open",
        allowedRoles: [],
        allowedGroups: [],
        allowedUserIds: [],
        allowedEmails: [],
        requireAuthentication: false,
        requireHostApproval: false,
      }),
    },
    requireHostApproval: {
      type: Boolean,
      default: false,
    },
    audioOnly: {
      type: Boolean,
      default: true,
    },
    allowParticipantVideo: {
      type: Boolean,
      default: true,
    },
    maxParticipants: {
      type: Number,
      default: 2000,
    },
    scheduledFor: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      default: 45,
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
  {
    collection: "meetings",
    timestamps: true,
  }
)

MeetingSchema.index({ createdAt: -1 })

const Meeting: Model<IMeeting> =
  mongoose.models.Meeting || mongoose.model<IMeeting>("Meeting", MeetingSchema)

export default Meeting
