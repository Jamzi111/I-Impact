import {
  EgressClient,
  EgressInfo,
  EgressStatus,
  EncodedFileOutput,
  EncodedFileType,
  S3Upload,
} from "livekit-server-sdk"
import { getLiveKitConfig } from "@/lib/livekit"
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