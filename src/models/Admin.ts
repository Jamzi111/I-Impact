import mongoose, { Schema, Model, Document } from "mongoose"

export type AdminRole =
  | "superadmin"
  | "admin"
  | "meeting_host"
  | "reviewer"
  | "content_manager"
  | "coordinator"
  | "member"

export type OrganizationalGroup = "ESCO" | "Staff" | "Volunteers" | "Members"

export const ORGANIZATIONAL_GROUPS: OrganizationalGroup[] = [
  "ESCO",
  "Staff",
  "Volunteers",
  "Members",
]

export interface IAdmin extends Document {
  name: string
  email: string
  passwordHash: string
  salt: string
  role: AdminRole
  groups: OrganizationalGroup[]
  isActive: boolean
  lastLogin?: Date
  resetPasswordToken?: string
  resetPasswordExpires?: Date
}

const AdminSchema = new Schema<IAdmin>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    salt: { type: String, required: true },
    role: {
      type: String,
      enum: [
        "superadmin",
        "admin",
        "meeting_host",
        "reviewer",
        "content_manager",
        "coordinator",
        "member",
      ],
      default: "admin",
    },
    groups: {
      type: [String],
      enum: ["ESCO", "Staff", "Volunteers", "Members"],
      default: [],
    },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date },
    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },
  },
  {
    collection: "admins",
    timestamps: true,
  }
)

const Admin: Model<IAdmin> =
  mongoose.models.Admin || mongoose.model<IAdmin>("Admin", AdminSchema)

export default Admin

