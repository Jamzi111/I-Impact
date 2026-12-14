import crypto from "crypto"
import {
  EgressClient,
  EgressInfo,
  EgressStatus,
  EncodedFileOutput,
  EncodedFileType,
  S3Upload,
} from "livekit-server-sdk"
import { getLiveKitConfig } from "@/lib/livekit"
import type { AuthenticatedMeetUser } from "@/lib/meet-auth"
import type { IMeetingRecording, RecordingStatus } from "@/models/MeetingRecording"

export interface BackblazeRecordingConfig {
  bucket: string
  region: string
  endpoint: string
  accessKeyId: string
  secretAccessKey: string
}

export function getRecordingStorageConfig(): BackblazeRecordingConfig | null {
  const bucket = process.env.B2_BUCKET_NAME?.trim()
  const region = process.env.B2_REGION?.trim()
  const endpoint = process.env.B2_ENDPOINT?.trim()
  const accessKeyId = process.env.B2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.B2_SECRET_ACCESS_KEY?.trim()

  if (!bucket || !region || !endpoint || !accessKeyId || !secretAccessKey) {
    return null
  }

  return {
    bucket,
    region,
    endpoint,
    accessKeyId,
    secretAccessKey,
  }
}

export function isRecordingConfigured(): boolean {
  return Boolean(getLiveKitConfig() && getRecordingStorageConfig())
}

export function getEgressClient(): EgressClient {
  const livekit = getLiveKitConfig()
  if (!livekit) {
    throw new Error("LiveKit credentials are not configured on the server.")
  }
  return new EgressClient(livekit.httpUrl, livekit.apiKey, livekit.apiSecret)
}

export function mapLiveKitEgressStatus(status: EgressStatus): RecordingStatus {
  switch (status) {
    case EgressStatus.EGRESS_STARTING:
      return "starting"
    case EgressStatus.EGRESS_ACTIVE:
      return "recording"
    case EgressStatus.EGRESS_ENDING:
      return "ending"
    case EgressStatus.EGRESS_COMPLETE:
      return "completed"
    case EgressStatus.EGRESS_FAILED:
    case EgressStatus.EGRESS_ABORTED:
    case EgressStatus.EGRESS_LIMIT_REACHED:
      return "failed"
    default:
      return "starting"
  }
}

function nanosecondsToDate(ns?: bigint | number | string | null): Date | null {
  if (!ns) return null
  const num = typeof ns === "bigint" ? Number(ns) : Number(ns)
  if (!Number.isFinite(num) || num <= 0) return null
  return new Date(Math.round(num / 1_000_000))
}

function nanosecondsToSeconds(ns?: bigint | number | string | null): number | null {
  if (!ns) return null
  const num = typeof ns === "bigint" ? Number(ns) : Number(ns)
  if (!Number.isFinite(num) || num <= 0) return null
  return Math.max(1, Math.round(num / 1_000_000_000))
}

export function extractEgressMetadata(info: EgressInfo) {
  const firstFile = info.fileResults?.[0]
  const sizeNum = firstFile?.size ? Number(firstFile.size) : null
  const durationSeconds = nanosecondsToSeconds(firstFile?.duration)
  const startedAt = nanosecondsToDate(firstFile?.startedAt ?? info.startedAt)
  const endedAt = nanosecondsToDate(firstFile?.endedAt ?? info.endedAt)

  return {
    status: mapLiveKitEgressStatus(info.status),
    fileKey: firstFile?.filename || null,
    fileSizeBytes: Number.isFinite(sizeNum) && sizeNum && sizeNum > 0 ? sizeNum : null,
    durationSeconds,
    startedAt,
    endedAt,
    errorMessage: info.error || null,
  }
}

export async function syncRecordingFromEgressInfo(
  recording: IMeetingRecording,
  info: EgressInfo
): Promise<IMeetingRecording> {
  const meta = extractEgressMetadata(info)
  recording.status = meta.status
  if (meta.fileKey) {
    recording.fileKey = meta.fileKey
  }
  if (meta.fileSizeBytes !== null) {
    recording.fileSizeBytes = meta.fileSizeBytes
  }
  if (meta.durationSeconds !== null) {
    recording.durationSeconds = meta.durationSeconds
  }
  if (meta.startedAt) {
    recording.startedAt = meta.startedAt
  }
  if (meta.endedAt) {
    recording.endedAt = meta.endedAt
  }
  if (meta.errorMessage) {
    recording.errorMessage = meta.errorMessage
  }
  await recording.save()
  return recording
}

export async function startMeetingRecording({
  roomId,
  audioOnly,
  layout = "grid",
}: {
  roomId: string
  audioOnly: boolean
  layout?: string
}): Promise<{
  info: EgressInfo
  bucket: string
  fileKey: string
}> {
  const storage = getRecordingStorageConfig()
  if (!storage) {
    throw new Error("Backblaze B2 recording storage credentials are not configured.")
  }

  const client = getEgressClient()
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const ext = audioOnly ? "mp3" : "mp4"
  const fileKey = `recordings/${roomId}/${stamp}-${audioOnly ? "audio" : "video"}.${ext}`

  const fileOutput = new EncodedFileOutput({
    fileType: audioOnly ? EncodedFileType.MP3 : EncodedFileType.MP4,
    filepath: fileKey,
    output: {
      case: "s3",
      value: new S3Upload({
        accessKey: storage.accessKeyId,
        secret: storage.secretAccessKey,
        region: storage.region,
        endpoint: storage.endpoint,
        bucket: storage.bucket,
        forcePathStyle: true,
      }),
    },
  })

  const info = await client.startRoomCompositeEgress(roomId, fileOutput, {
    ...(audioOnly ? { audioOnly: true } : { layout }),
  })

  return {
    info,
    bucket: storage.bucket,
    fileKey,
  }
}

export async function stopMeetingRecording(egressId: string): Promise<EgressInfo> {
  const client = getEgressClient()
  return await client.stopEgress(egressId)
}

export async function listRoomEgresses(roomId: string, activeOnly = false): Promise<EgressInfo[]> {
  const client = getEgressClient()
  return await client.listEgress({
    roomName: roomId,
    ...(activeOnly ? { active: true } : {}),
  })
}

export function canViewRecording(
  user: AuthenticatedMeetUser | null,
  recording: {
    hostId: string
    accessPolicy?: {
      allowSuperAdmin?: boolean
      allowedAdminIds?: string[]
      allowHostView?: boolean
      allowHostDownload?: boolean
    } | null
  }
): boolean {
  if (!user) return false
  if (user.role === "superadmin") {
    return recording.accessPolicy?.allowSuperAdmin !== false
  }
  if (
    user.role === "admin" &&
    recording.accessPolicy?.allowedAdminIds?.includes(user.adminId)
  ) {
    return true
  }
  if (user.adminId === recording.hostId && recording.accessPolicy?.allowHostView) {
    return true
  }
  return false
}

export function canDownloadRecording(
  user: AuthenticatedMeetUser | null,
  recording: {
    hostId: string
    accessPolicy?: {
      allowSuperAdmin?: boolean
      allowedAdminIds?: string[]
      allowHostView?: boolean
      allowHostDownload?: boolean
    } | null
  }
): boolean {
  if (!user) return false
  if (user.role === "superadmin") {
    return recording.accessPolicy?.allowSuperAdmin !== false
  }
  if (
    user.role === "admin" &&
    recording.accessPolicy?.allowedAdminIds?.includes(user.adminId)
  ) {
    return true
  }
  if (user.adminId === recording.hostId && recording.accessPolicy?.allowHostDownload) {
    return true
  }
  return false
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  )
}

function encodeS3Path(path: string): string {
  return path
    .split("/")
    .map((segment) => encodeRfc3986(segment))
    .join("/")
}

function hmacSha256(key: crypto.BinaryLike, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest()
}

function getS3SigningKey(secretKey: string, dateStamp: string, region: string): Buffer {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp)
  const kRegion = hmacSha256(kDate, region)
  const kService = hmacSha256(kRegion, "s3")
  return hmacSha256(kService, "aws4_request")
}

export function createPresignedRecordingUrl({
  bucket,
  fileKey,
  expiresInSeconds = 300,
  downloadFilename,
}: {
  bucket?: string
  fileKey: string
  expiresInSeconds?: number
  downloadFilename?: string
}): string {
  const storage = getRecordingStorageConfig()
  if (!storage) {
    throw new Error("Backblaze B2 recording storage credentials are not configured.")
  }

  const targetBucket = bucket || storage.bucket
  const ep = new URL(storage.endpoint)
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "")
  const dateStamp = amzDate.slice(0, 8)
  const scope = `${dateStamp}/${storage.region}/s3/aws4_request`

  const cleanKey = fileKey.replace(/^\/+/, "")
  const canonicalUri = `/${encodeRfc3986(targetBucket)}/${encodeS3Path(cleanKey)}`

  const disposition = downloadFilename
    ? `attachment; filename="${downloadFilename.replace(/"/g, "")}"`
    : "inline"

  const queryParams: [string, string][] = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${storage.accessKeyId}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(Math.max(60, Math.min(3600, expiresInSeconds)))],
    ["X-Amz-SignedHeaders", "host"],
    ["response-content-disposition", disposition],
  ]

  queryParams.sort((a, b) => a[0].localeCompare(b[0]))
  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&")

  const canonicalHeaders = `host:${ep.host}\n`
  const canonicalRequest = [
    "GET",
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n")

  const hashedRequest = crypto
    .createHash("sha256")
    .update(canonicalRequest)
    .digest("hex")

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    hashedRequest,
  ].join("\n")

  const signingKey = getS3SigningKey(storage.secretAccessKey, dateStamp, storage.region)
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex")

  return `${ep.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`
}

export async function deleteB2RecordingObject({
  bucket,
  fileKey,
}: {
  bucket?: string
  fileKey: string
}): Promise<void> {
  const storage = getRecordingStorageConfig()
  if (!storage) {
    throw new Error("Backblaze B2 recording storage credentials are not configured.")
  }

  const targetBucket = bucket || storage.bucket
  const ep = new URL(storage.endpoint)
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "")
  const dateStamp = amzDate.slice(0, 8)
  const scope = `${dateStamp}/${storage.region}/s3/aws4_request`

  const cleanKey = fileKey.replace(/^\/+/, "")
  const canonicalUri = `/${encodeRfc3986(targetBucket)}/${encodeS3Path(cleanKey)}`
  const payloadHash = crypto.createHash("sha256").update("").digest("hex")
  const canonicalHeaders = `host:${ep.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date"

  const canonicalRequest = [
    "DELETE",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n")

  const hashedRequest = crypto
    .createHash("sha256")
    .update(canonicalRequest)
    .digest("hex")

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    hashedRequest,
  ].join("\n")

  const signingKey = getS3SigningKey(storage.secretAccessKey, dateStamp, storage.region)
  const signature = crypto
    .createHmac("sha256", signingKey)
    .update(stringToSign)
    .digest("hex")

  const authorization = `AWS4-HMAC-SHA256 Credential=${storage.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`

  const res = await fetch(`${ep.origin}${canonicalUri}`, {
    method: "DELETE",
    headers: {
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      Authorization: authorization,
    },
  })

  if (!res.ok && res.status !== 404) {
    const body = await res.text().catch(() => "")
    throw new Error(
      `Backblaze B2 delete failed (${res.status}). Ensure your B2 key permits file deletion. ${body}`.trim()
    )
  }
}