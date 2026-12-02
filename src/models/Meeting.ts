import mongoose, { Schema, Model, Document } from "mongoose"

export type MeetingStatus = "scheduled" | "active" | "ended"

export interface IMeeting extends Document {
  roomId: string
  title: string
  hostId: string
  hostName: string
  status: MeetingStatus
  requireHostApproval: boolean
  audioOnly: boolean
  maxParticipants: number
  scheduledFor?: Date | null
  durationMinutes: number
  startedAt?: Date | null
  endedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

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
    requireHostApproval: {
      type: Boolean,
      default: true,
    },
    audioOnly: {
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
