"use client"

import React, { useState, useEffect, useCallback } from "react"
import {
  Box,
  Flex,
  Heading,
  Text,
  HStack,
  VStack,
  Button,
  Badge,
  Spinner,
  Input,
} from "@chakra-ui/react"
import {
  VideoIcon,
  HeadphonesIcon,
  DownloadIcon,
  ShieldCheckIcon,
  CloseIcon,
  RefreshCwIcon,
  ClockIcon,
  CheckIcon,
} from "@/components/icons"

interface RecordingAccessLogItem {
  userId: string
  userName: string
  userEmail: string
  action: "start" | "stop" | "view" | "download" | "delete"
  timestamp: string
}

interface RecordingPolicy {
  allowSuperAdmin: boolean
  allowedAdminIds: string[]
  allowHostView: boolean
  allowHostDownload: boolean
}

interface RecordingItem {
  id: string
  roomId: string
  meetingTitle: string
  hostId: string
  egressId: string
  type: "audio" | "video"
  status: "starting" | "recording" | "ending" | "completed" | "failed"
  fileKey: string
  durationSeconds?: number | null
  fileSizeBytes?: number | null
  errorMessage?: string | null
  startedBy?: { name: string; email: string }
  startedAt: string
  endedAt?: string | null
  retentionDeleteAt?: string | null
  canView: boolean
  canDownload: boolean
  canManagePolicy: boolean
  accessPolicy?: RecordingPolicy
  accessLogs?: RecordingAccessLogItem[]
}

interface AdminAccountOption {
  _id: string
  name: string
  email: string
  role: string
  isActive: boolean
}

function formatDurationSeconds(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return "—"
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—"
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function AdminRecordingsLibrary() {
  const [recordings, setRecordings] = useState<RecordingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  // Playback Modal
  const [playerState, setPlayerState] = useState<{
    title: string
    type: "audio" | "video"
    url: string
  } | null>(null)

  // Policy & Audit Modal (Super Admin)
  const [policyTarget, setPolicyTarget] = useState<RecordingItem | null>(null)
  const [adminOptions, setAdminOptions] = useState<AdminAccountOption[]>([])
  const [draftAllowedAdminIds, setDraftAllowedAdminIds] = useState<string[]>([])
  const [draftHostView, setDraftHostView] = useState(false)
  const [draftHostDownload, setDraftHostDownload] = useState(false)
  const [draftRetentionDate, setDraftRetentionDate] = useState("")
  const [savingPolicy, setSavingPolicy] = useState(false)

  const fetchRecordings = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch("/api/meet/recordings", { cache: "no-store" })
      const data = await res.json()
      if (res.ok && data.success) {
        setRecordings(data.recordings || [])
      }
    } catch {
      // Silently ignore if unavailable
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRecordings()
  }, [fetchRecordings])

  const handleOpenAccess = async (rec: RecordingItem, action: "view" | "download") => {
    setBusyId(rec.id)
    setNotice(null)
    try {
      const res = await fetch(`/api/meet/recordings/${encodeURIComponent(rec.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      const data = await res.json()
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || "Unable to access recording.")
      }

      if (action === "view") {
        setPlayerState({
          title: rec.meetingTitle,
          type: rec.type,
          url: data.url,
        })
      } else {
        window.open(data.url, "_blank", "noopener,noreferrer")
      }
      fetchRecordings()
    } catch (err: unknown) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to access recording.",
      })
    } finally {
      setBusyId(null)
    }
  }

  const openPolicyModal = async (rec: RecordingItem) => {
    setPolicyTarget(rec)
    setDraftAllowedAdminIds(rec.accessPolicy?.allowedAdminIds || [])
    setDraftHostView(Boolean(rec.accessPolicy?.allowHostView))
    setDraftHostDownload(Boolean(rec.accessPolicy?.allowHostDownload))
    setDraftRetentionDate(
      rec.retentionDeleteAt ? new Date(rec.retentionDeleteAt).toISOString().slice(0, 10) : ""
    )

    if (adminOptions.length === 0) {
      try {
        const res = await fetch("/api/admin/team")
        const data = await res.json()
        if (res.ok && data.success) {
          setAdminOptions(
            (data.admins || []).filter(
              (a: AdminAccountOption) => a.isActive && a.role === "admin"
            )
          )
        }
      } catch {
        // Ignored
      }
    }
  }

  const handleSavePolicy = async () => {
    if (!policyTarget) return
    setSavingPolicy(true)
    setNotice(null)
    try {
      const res = await fetch(`/api/meet/recordings/${encodeURIComponent(policyTarget.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allowedAdminIds: draftAllowedAdminIds,
          allowHostView: draftHostView,
          allowHostDownload: draftHostDownload,
          retentionDeleteAt: draftRetentionDate || null,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update permissions.")
      }
      setNotice({
        type: "success",
        text: `Updated access policy for "${policyTarget.meetingTitle}".`,
      })
      setPolicyTarget(null)
      await fetchRecordings()
    } catch (err: unknown) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save permissions.",
      })
    } finally {
      setSavingPolicy(false)
    }
  }

  const handleDeleteRecording = async (rec: RecordingItem) => {
    if (
      !confirm(
        `Permanently delete the ${rec.type} recording for "${rec.meetingTitle}" from Backblaze B2 and MongoDB?`
      )
    ) {
      return
    }
    setBusyId(rec.id)
    setNotice(null)
    try {
      const res = await fetch(`/api/meet/recordings/${encodeURIComponent(rec.id)}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete recording.")
      }
      setNotice({ type: "success", text: "Recording deleted cleanly." })
      setPolicyTarget(null)
      await fetchRecordings()
    } catch (err: unknown) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete recording.",
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Box bg="#FFFFFF" borderRadius="20px" border="1px solid #E2E8F0" p={{ base: "5", sm: "6" }}>
      <Flex justify="space-between" align="center" mb="4" wrap="wrap" gap="2">
        <HStack gap="2">
          <VideoIcon size={18} color="#051B64" />
          <Heading as="h2" fontSize="17px" fontWeight="800" color="#0F172A">
            Recording Library
          </Heading>
          <Badge bg="#F1F5F9" color="#051B64" borderRadius="full" px="2.5" py="0.5" fontSize="11px" fontWeight="800">
            {recordings.length}
          </Badge>
        </HStack>

        <Button
          size="xs"
          variant="outline"
          borderColor="#CBD5E1"
          color="#334155"
          h="30px"
          px="3"
          borderRadius="lg"
          fontWeight="700"
          onClick={fetchRecordings}
          disabled={loading}
        >
          <HStack gap="1.5">
            <RefreshCwIcon size={12} />
            <Text>Refresh</Text>
          </HStack>
        </Button>
      </Flex>

      {notice && (
        <Box
          bg={notice.type === "success" ? "#ECFDF5" : "#FEF2F2"}
          border={`1px solid ${notice.type === "success" ? "#A7F3D0" : "#FECACA"}`}
          color={notice.type === "success" ? "#065F46" : "#991B1B"}
          p="3"
          borderRadius="10px"
          mb="4"
          fontSize="12.5px"
          fontWeight="600"
        >
          {notice.text}
        </Box>
      )}

      {loading && recordings.length === 0 ? (
        <HStack py="8" justify="center" gap="2.5">
          <Spinner size="sm" color="#051B64" />
          <Text fontSize="13px" color="#64748B">
            Loading recordings...
          </Text>
        </HStack>
      ) : recordings.length === 0 ? (
        <Box p="7" borderRadius="14px" bg="#F8FAFC" border="1px dashed #CBD5E1" textAlign="center">
          <Text fontSize="13.5px" fontWeight="700" color="#334155" mb="1">
            No accessible recordings yet
          </Text>
          <Text fontSize="12px" color="#64748B">
            Recorded sessions stored privately in Backblaze B2 will appear here for authorized administrators.
          </Text>
        </Box>
      ) : (
        <VStack align="stretch" gap="3">
          {recordings.map((rec) => {
            const isCompleted = rec.status === "completed"
            const isFailed = rec.status === "failed"
            const isBusy = busyId === rec.id
            return (
              <Box
                key={rec.id}
                p="4"
                borderRadius="14px"
                bg="#F8FAFC"
                border="1px solid #E2E8F0"
              >
                <Flex justify="space-between" align="flex-start" gap="3" wrap="wrap">
                  <Box minW="0">
                    <HStack gap="2" mb="1" wrap="wrap">
                      <Badge
                        bg={
                          isCompleted
                            ? "#ECFDF5"
                            : isFailed
                            ? "#FEF2F2"
                            : "#EFF6FF"
                        }
                        color={
                          isCompleted
                            ? "#047857"
                            : isFailed
                            ? "#DC2626"
                            : "#1D4ED8"
                        }
                        borderRadius="full"
                        px="2"
                        fontSize="10px"
                        fontWeight="800"
                        textTransform="uppercase"
                      >
                        {rec.status}
                      </Badge>
                      <Badge
                        bg={rec.type === "video" ? "#F0FDFA" : "#EFF6FF"}
                        color={rec.type === "video" ? "#0F766E" : "#1D4ED8"}
                        borderRadius="full"
                        px="2"
                        fontSize="10px"
                        fontWeight="800"
                      >
                        <HStack gap="1">
                          {rec.type === "video" ? (
                            <VideoIcon size={10} />
                          ) : (
                            <HeadphonesIcon size={10} />
                          )}
                          <Text>{rec.type.toUpperCase()}</Text>
                        </HStack>
                      </Badge>
                      <Text fontSize="11.5px" fontFamily="monospace" color="#64748B">
                        {rec.roomId}
                      </Text>
                    </HStack>

                    <Text fontSize="14px" fontWeight="800" color="#0F172A">
                      {rec.meetingTitle}
                    </Text>

                    <HStack gap="3" mt="1" fontSize="12px" color="#64748B" wrap="wrap">
                      <HStack gap="1">
                        <ClockIcon size={12} />
                        <Text>{new Date(rec.startedAt).toLocaleString()}</Text>
                      </HStack>
                      <Text>Duration: {formatDurationSeconds(rec.durationSeconds)}</Text>
                      <Text>Size: {formatBytes(rec.fileSizeBytes)}</Text>
                    </HStack>

                    {rec.errorMessage && (
                      <Text fontSize="11.5px" color="#DC2626" mt="1" fontWeight="600">
                        {rec.errorMessage}
                      </Text>
                    )}
                  </Box>

                  <HStack gap="2" flexShrink={0} wrap="wrap">
                    {isCompleted && rec.canView && (
                      <Button
                        size="xs"
                        bg="#051B64"
                        color="white"
                        h="32px"
                        px="3"
                        borderRadius="lg"
                        fontWeight="700"
                        disabled={isBusy}
                        onClick={() => handleOpenAccess(rec, "view")}
                        _hover={{ bg: "#0A257F" }}
                      >
                        Play
                      </Button>
                    )}

                    {isCompleted && rec.canDownload && (
                      <Button
                        size="xs"
                        variant="outline"
                        borderColor="#CBD5E1"
                        bg="white"
                        color="#334155"
                        h="32px"
                        px="3"
                        borderRadius="lg"
                        fontWeight="700"
                        disabled={isBusy}
                        onClick={() => handleOpenAccess(rec, "download")}
                      >
                        <HStack gap="1">
                          <DownloadIcon size={12} />
                          <Text>Download</Text>
                        </HStack>
                      </Button>
                    )}

                    {rec.canManagePolicy && (
                      <Button
                        size="xs"
                        variant="outline"
                        borderColor="#99F6E4"
                        bg="#F0FDFA"
                        color="#0F766E"
                        h="32px"
                        px="3"
                        borderRadius="lg"
                        fontWeight="700"
                        onClick={() => openPolicyModal(rec)}
                      >
                        <HStack gap="1">
                          <ShieldCheckIcon size={12} />
                          <Text>Permissions</Text>
                        </HStack>
                      </Button>
                    )}
                  </HStack>
                </Flex>
              </Box>
            )
          })}
        </VStack>
      )}

      {/* Playback Modal (Short-Lived Presigned B2 Stream) */}
      {playerState && (
        <Flex
          position="fixed"
          inset="0"
          bg="rgba(15, 23, 42, 0.72)"
          backdropFilter="blur(4px)"
          zIndex={1000}
          align="center"
          justify="center"
          p="4"
        >
          <Box
            bg="#FFFFFF"
            borderRadius="20px"
            p="5"
            maxW="760px"
            w="100%"
            boxShadow="0 24px 48px rgba(15, 23, 42, 0.3)"
          >
            <Flex justify="space-between" align="center" mb="4">
              <Box>
                <Badge bg="#ECFDF5" color="#047857" fontSize="10px" fontWeight="800" mb="1">
                  PRIVATE PLAYBACK (5 MIN SIGNED LINK)
                </Badge>
                <Heading as="h3" fontSize="16px" fontWeight="800" color="#0F172A">
                  {playerState.title}
                </Heading>
              </Box>
              <Button
                size="xs"
                variant="ghost"
                w="32px"
                h="32px"
                p="0"
                borderRadius="full"
                onClick={() => setPlayerState(null)}
                aria-label="Close player"
              >
                <CloseIcon size={16} />
              </Button>
            </Flex>

            {playerState.type === "video" ? (
              <video
                src={playerState.url}
                controls
                autoPlay
                style={{
                  width: "100%",
                  maxHeight: "460px",
                  borderRadius: "12px",
                  backgroundColor: "#000000",
                }}
              />
            ) : (
              <Box bg="#F8FAFC" p="5" borderRadius="12px" border="1px solid #E2E8F0">
                <audio src={playerState.url} controls autoPlay style={{ width: "100%" }} />
              </Box>
            )}
          </Box>
        </Flex>
      )}

      {/* Super Admin Permissions, Retention & Audit Log Modal */}
      {policyTarget && (
        <Flex
          position="fixed"
          inset="0"
          bg="rgba(15, 23, 42, 0.6)"
          backdropFilter="blur(4px)"
          zIndex={1000}
          align="center"
          justify="center"
          p="4"
        >
          <Box
            bg="#FFFFFF"
            borderRadius="20px"
            p="6"
            maxW="520px"
            w="100%"
            maxH="90vh"
            overflowY="auto"
            boxShadow="0 24px 48px rgba(15, 23, 42, 0.25)"
          >
            <Flex justify="space-between" align="center" mb="4">
              <Box>
                <Heading as="h3" fontSize="17px" fontWeight="800" color="#0F172A">
                  Recording Access &amp; Audit
                </Heading>
                <Text fontSize="12.5px" color="#64748B">
                  {policyTarget.meetingTitle}
                </Text>
              </Box>
              <Button
                size="xs"
                variant="ghost"
                w="32px"
                h="32px"
                p="0"
                borderRadius="full"
                onClick={() => setPolicyTarget(null)}
              >
                <CloseIcon size={16} />
              </Button>
            </Flex>

            <VStack align="stretch" gap="4">
              {/* Host Permissions */}
              <Box bg="#F8FAFC" p="3.5" borderRadius="12px" border="1px solid #E2E8F0">
                <Text fontSize="12px" fontWeight="800" color="#334155" mb="2">
                  Meeting Host Permissions
                </Text>
                <VStack align="stretch" gap="2">
                  <Flex as="label" justify="space-between" align="center" cursor="pointer">
                    <Text fontSize="12.5px" fontWeight="600" color="#0F172A">
                      Allow host to view recording
                    </Text>
                    <input
                      type="checkbox"
                      checked={draftHostView}
                      onChange={(e) => setDraftHostView(e.target.checked)}
                      style={{ width: "16px", height: "16px", accentColor: "#051B64" }}
                    />
                  </Flex>
                  <Flex as="label" justify="space-between" align="center" cursor="pointer">
                    <Text fontSize="12.5px" fontWeight="600" color="#0F172A">
                      Allow host to download recording
                    </Text>
                    <input
                      type="checkbox"
                      checked={draftHostDownload}
                      onChange={(e) => setDraftHostDownload(e.target.checked)}
                      style={{ width: "16px", height: "16px", accentColor: "#051B64" }}
                    />
                  </Flex>
                </VStack>
              </Box>

              {/* Authorized Admins */}
              <Box>
                <Text fontSize="12px" fontWeight="800" color="#334155" mb="1.5">
                  Authorized Administrators (Super Admins always have access)
                </Text>
                {adminOptions.length === 0 ? (
                  <Text fontSize="12px" color="#64748B">
                    No secondary administrator accounts found.
                  </Text>
                ) : (
                  <VStack align="stretch" gap="1.5" maxH="140px" overflowY="auto">
                    {adminOptions.map((adm) => {
                      const checked = draftAllowedAdminIds.includes(adm._id)
                      return (
                        <Flex
                          key={adm._id}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setDraftAllowedAdminIds((prev) =>
                              prev.includes(adm._id)
                                ? prev.filter((id) => id !== adm._id)
                                : [...prev, adm._id]
                            )
                          }
                          justify="space-between"
                          align="center"
                          p="2"
                          borderRadius="8px"
                          border="1px solid"
                          borderColor={checked ? "#0F766E" : "#E2E8F0"}
                          bg={checked ? "#F0FDFA" : "#FFFFFF"}
                          cursor="pointer"
                        >
                          <Box>
                            <Text fontSize="12.5px" fontWeight="700" color="#0F172A">
                              {adm.name}
                            </Text>
                            <Text fontSize="11px" color="#64748B">
                              {adm.email}
                            </Text>
                          </Box>
                          {checked && <CheckIcon size={14} color="#0F766E" />}
                        </Flex>
                      )
                    })}
                  </VStack>
                )}
              </Box>

              {/* Retention Schedule */}
              <Box>
                <Text as="label" fontSize="12px" fontWeight="800" color="#334155" mb="1" display="block">
                  Scheduled Review / Retention Date
                </Text>
                <Input
                  type="date"
                  value={draftRetentionDate}
                  onChange={(e) => setDraftRetentionDate(e.target.value)}
                  h="38px"
                  px="3"
                  fontSize="12.5px"
                  borderColor="#CBD5E1"
                  borderRadius="8px"
                />
              </Box>

              {/* Access Audit Logs */}
              <Box>
                <Text fontSize="12px" fontWeight="800" color="#334155" mb="1.5">
                  Recent Access Log ({policyTarget.accessLogs?.length || 0})
                </Text>
                <Box
                  bg="#F8FAFC"
                  border="1px solid #E2E8F0"
                  borderRadius="10px"
                  p="2.5"
                  maxH="130px"
                  overflowY="auto"
                >
                  {!policyTarget.accessLogs || policyTarget.accessLogs.length === 0 ? (
                    <Text fontSize="11.5px" color="#64748B">
                      No access events recorded yet.
                    </Text>
                  ) : (
                    <VStack align="stretch" gap="1.5">
                      {policyTarget.accessLogs.map((log, i) => (
                        <Flex key={i} justify="space-between" fontSize="11.5px" gap="2">
                          <Text color="#0F172A" fontWeight="600">
                            {log.userName} ({log.action.toUpperCase()})
                          </Text>
                          <Text color="#64748B">
                            {new Date(log.timestamp).toLocaleString()}
                          </Text>
                        </Flex>
                      ))}
                    </VStack>
                  )}
                </Box>
              </Box>

              <Flex justify="space-between" align="center" pt="2" gap="2" wrap="wrap">
                <Button
                  size="sm"
                  bg="#FEF2F2"
                  color="#DC2626"
                  border="1px solid #FECACA"
                  borderRadius="10px"
                  fontWeight="700"
                  disabled={busyId === policyTarget.id}
                  onClick={() => handleDeleteRecording(policyTarget)}
                >
                  Delete Recording
                </Button>

                <HStack gap="2">
                  <Button
                    size="sm"
                    variant="outline"
                    borderColor="#CBD5E1"
                    borderRadius="10px"
                    onClick={() => setPolicyTarget(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    bg="#051B64"
                    color="white"
                    borderRadius="10px"
                    fontWeight="700"
                    disabled={savingPolicy}
                    onClick={handleSavePolicy}
                  >
                    {savingPolicy ? "Saving..." : "Save Permissions"}
                  </Button>
                </HStack>
              </Flex>
            </VStack>
          </Box>
        </Flex>
      )}
    </Box>
  )
}