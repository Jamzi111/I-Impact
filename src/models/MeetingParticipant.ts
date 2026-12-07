import mongoose, { Schema, Model, Document } from "mongoose"

export type MeetingParticipantStatus = "waiting" | "admitted" | "declined" | "left" | "removed"

export interface IMeetingParticipant extends Document {
  meetingId: mongoose.Types.ObjectId
  roomId: string
  participantId: string
  userId?: string | null
  userEmail?: string | null
  displayName: string
  role: "host" | "guest"
  status: MeetingParticipantStatus
  isMuted: boolean
  handRaised: boolean
  joinedAt?: Date | null
  leftAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

const MeetingParticipantSchema = new Schema<IMeetingParticipant>(
  {
    meetingId: {
      type: Schema.Types.ObjectId,
      ref: "Meeting",
      required: true,
      index: true,
    },
    roomId: {
      type: String,
      required: true,
      index: true,
    },
    participantId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    userId: {
      type: String,
      default: null,
      index: true,
    },
    userEmail: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["host", "guest"],
      default: "guest",
    },
    status: {
      type: String,
      enum: ["waiting", "admitted", "declined", "left", "removed"],
      default: "waiting",
      index: true,
    },
    isMuted: {
      type: Boolean,
      default: true,
    },
    handRaised: {
      type: Boolean,
      default: false,
    },
    joinedAt: {
      type: Date,
      default: null,
    },
    leftAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "meeting_participants",
    timestamps: true,
  }
)

MeetingParticipantSchema.index({ roomId: 1, status: 1 })

const MeetingParticipant: Model<IMeetingParticipant> =
  mongoose.models.MeetingParticipant ||
  mongoose.model<IMeetingParticipant>("MeetingParticipant", MeetingParticipantSchema)

export default MeetingParticipant
