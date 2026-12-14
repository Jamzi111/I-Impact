import mongoose, { Schema, Model, Document } from "mongoose"

export type RecordingStatus =
  | "starting"
  | "recording"
  | "ending"
  | "completed"
  | "failed"

export type RecordingType = "audio" | "video" | "broadcast"

export interface IRecordingAccessLog {
  userId: string
  userName: string
  userEmail: string
  action: "start" | "stop" | "view" | "download" | "delete"
  timestamp: Date
}

export interface IRecordingAccessPolicy {
  allowSuperAdmin: boolean
  allowedAdminIds: string[]
  allowHostView: boolean
  allowHostDownload: boolean
}

export interface IMeetingRecording extends Document {
  meetingId?: mongoose.Types.ObjectId | null
  broadcastId?: string | null
  roomId: string
  meetingTitle: string
  hostId: string
  egressId: string
  type: RecordingType
  status: RecordingStatus
  storageProvider: "backblaze_b2"
  bucket: string
  fileKey: string
  durationSeconds?: number | null
  fileSizeBytes?: number | null
  errorMessage?: string | null
  startedBy: {
    userId: string
    name: string
    email: string
    role: string
  }
  stoppedBy?: {
    userId: string
    name: string
    email: string
    role: string
  } | null
  accessPolicy: IRecordingAccessPolicy
  retentionDeleteAt?: Date | null
  accessLogs: IRecordingAccessLog[]
  startedAt?: Date | null
  endedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

const RecordingAccessLogSchema = new Schema<IRecordingAccessLog>(
  {
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    action: {
      type: String,
      enum: ["start", "stop", "view", "download", "delete"],
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
)

const RecordingAccessPolicySchema = new Schema<IRecordingAccessPolicy>(
  {
    allowSuperAdmin: { type: Boolean, default: true },
    allowedAdminIds: { type: [String], default: [] },
    allowHostView: { type: Boolean, default: false },
    allowHostDownload: { type: Boolean, default: false },
  },
  { _id: false }
)

const MeetingRecordingSchema = new Schema<IMeetingRecording>(
  {
    meetingId: {
      type: Schema.Types.ObjectId,
      ref: "Meeting",
      required: false,
      default: null,
      index: true,
    },
    broadcastId: {
      type: String,
      required: false,
      default: null,
      index: true,
    },
    roomId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    meetingTitle: {
      type: String,
      required: true,
      trim: true,
    },
    hostId: {
      type: String,
      required: true,
      index: true,
    },
    egressId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["audio", "video"],
      required: true,
    },
    status: {
      type: String,
      enum: ["starting", "recording", "ending", "completed", "failed"],
      default: "starting",
      index: true,
    },
    storageProvider: {
      type: String,
      enum: ["backblaze_b2"],
      default: "backblaze_b2",
    },
    bucket: {
      type: String,
      required: true,
      trim: true,
    },
    fileKey: {
      type: String,
      required: true,
      trim: true,
    },
    durationSeconds: {
      type: Number,
      default: null,
    },
    fileSizeBytes: {
      type: Number,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    startedBy: {
      userId: { type: String, required: true },
      name: { type: String, required: true },
      email: { type: String, required: true },
      role: { type: String, required: true },
    },
    stoppedBy: {
      type: {
        userId: { type: String, required: true },
        name: { type: String, required: true },
        email: { type: String, required: true },
        role: { type: String, required: true },
      },
      default: null,
    },
    accessPolicy: {
      type: RecordingAccessPolicySchema,
      default: () => ({
        allowSuperAdmin: true,
        allowedAdminIds: [],
        allowHostView: false,
        allowHostDownload: false,
      }),
    },
    retentionDeleteAt: {
      type: Date,
      default: null,
    },
    accessLogs: {
      type: [RecordingAccessLogSchema],
      default: [],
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
    collection: "meeting_recordings",
    timestamps: true,
  }
)

MeetingRecordingSchema.index({ createdAt: -1 })
MeetingRecordingSchema.index({ roomId: 1, status: 1 })

const MeetingRecording: Model<IMeetingRecording> =
  mongoose.models.MeetingRecording ||
  mongoose.model<IMeetingRecording>("MeetingRecording", MeetingRecordingSchema)

export default MeetingRecording