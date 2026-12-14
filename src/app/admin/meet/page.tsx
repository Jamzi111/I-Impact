"use client"

import React, { useState, useEffect } from "react"
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  SimpleGrid,
  Button,
  Input,
  Badge,
} from "@chakra-ui/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  HeadphonesIcon,
  PlusIcon,
  CalendarIcon,
  ClockIcon,
  CopyIcon,
  CheckIcon,
  MicIcon,
  UsersIcon,
  ArrowRightIcon,
} from "@/components/icons"
import { AccessControlSelector } from "@/components/meet/AccessControlSelector"
import { AdminRecordingsLibrary } from "@/components/meet/AdminRecordingsLibrary"
import {
  ACCESS_MODE_META,
  MeetingAccessMode,
  MeetRoomSummary,
  generateOpaqueRoomId,
} from "@/components/meet/types"

export default function AdminMeetPage() {
  const router = useRouter()
  const [staffName, setStaffName] = useState("I-IMPACT Host")

  // Create / Schedule Form State
  const [title, setTitle] = useState("")
  const [mode, setMode] = useState<"instant" | "schedule">("instant")
  const [meetingType, setMeetingType] = useState<"audio" | "video">("audio")
  const [allowParticipantVideo, setAllowParticipantVideo] = useState(true)
  const [scheduledDate, setScheduledDate] = useState("")
  const [scheduledTime, setScheduledTime] = useState("")
  const [durationMinutes, setDurationMinutes] = useState("45")
  const [accessMode, setAccessMode] = useState<MeetingAccessMode>("everyone")
  const [requireHostApproval, setRequireHostApproval] = useState(false)
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [selectedEmails, setSelectedEmails] = useState<string[]>([])
  const [draftRoomId, setDraftRoomId] = useState("")
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loadingMeetings, setLoadingMeetings] = useState(true)

  const [upcomingMeetings, setUpcomingMeetings] = useState<MeetRoomSummary[]>([])
  const [previousMeetings, setPreviousMeetings] = useState<MeetRoomSummary[]>([])

  const fetchMeetings = async () => {
    try {
      const res = await fetch("/api/meet")
      const data = await res.json()
      if (res.ok && data.success) {
        setUpcomingMeetings(data.upcoming || [])
        setPreviousMeetings(data.previous || [])
      }
    } catch (err) {
      console.error("Error loading meetings:", err)
    } finally {
      setLoadingMeetings(false)
    }
  }

  useEffect(() => {
    setDraftRoomId(generateOpaqueRoomId())
    fetchMeetings()
    fetch("/api/admin/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.admin?.name) {
          setStaffName(data.admin.name)
        }
      })
      .catch(() => {})
  }, [])

  const getInviteUrl = (roomId: string) => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/meet/room/${roomId}`
    }
    return `/meet/room/${roomId}`
  }

  const handleCopyLink = (roomId: string) => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return
    navigator.clipboard.writeText(getInviteUrl(roomId))
    setCopiedId(roomId)
    setTimeout(() => setCopiedId(null), 2500)
  }

  const handleCreateOrSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setNotice(null)

    if (!title.trim()) {
      setFormError("Please enter a meeting title.")
      return
    }

    if (mode === "schedule" && (!scheduledDate || !scheduledTime)) {
      setFormError("Please choose both a date and start time for the scheduled meeting.")
      return
    }

    if (accessMode === "selected" && selectedUserIds.length === 0 && selectedEmails.length === 0) {
      setFormError("Please select at least one participant or email address for this meeting.")
      return
    }

    const roomId = draftRoomId || generateOpaqueRoomId()
    setSubmitting(true)

    try {
      const res = await fetch("/api/meet/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          mode,
          meetingType,
          allowParticipantVideo: meetingType === "video" ? allowParticipantVideo : false,
          scheduledDate,
          scheduledTime,
          durationMinutes: Number(durationMinutes),
          accessMode,
          requireHostApproval,
          allowedUserIds: selectedUserIds,
          allowedEmails: selectedEmails,
          roomId,
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create meeting.")
      }

      if (mode === "instant") {
        const params = new URLSearchParams({
          host: "1",
          ...(data.hostParticipantId ? { pid: data.hostParticipantId } : {}),
        })
        router.push(`/meet/room/${encodeURIComponent(data.meeting.roomId)}?${params.toString()}`)
        return
      }

      setNotice(`Scheduled "${data.meeting.title}"! Copy the invite link below to share with participants.`)
      setTitle("")
      setScheduledDate("")
      setScheduledTime("")
      setDraftRoomId(generateOpaqueRoomId())
      await fetchMeetings()
    } catch (err: any) {
      setFormError(err?.message || "Unable to create meeting.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleEndMeeting = async (roomId: string) => {
    try {
      const res = await fetch(`/api/meet/${encodeURIComponent(roomId)}/end`, { method: "POST" })
      if (res.ok) {
        await fetchMeetings()
      }
    } catch (err) {
      console.error("Failed to end meeting:", err)
    }
  }

  return (
    <Box maxW="1240px" mx="auto" pb="16">
      {/* Header */}
      <Flex justify="space-between" align="center" mb="6" wrap="wrap" gap="4">
        <HStack gap="3">
          <Flex
            w="46px"
            h="46px"
            borderRadius="14px"
            bg="#051B64"
            align="center"
            justify="center"
            color="white"
          >
            <HeadphonesIcon size={22} color="#2DD4BF" />
          </Flex>
          <Box>
            <Heading as="h1" fontSize={{ base: "20px", md: "24px" }} fontWeight="900" color="#0F172A">
              I-IMPACT Meet Management
            </Heading>
            <Text fontSize="13px" color="#64748B">
              Create instant voice rooms, schedule upcoming meetings, and launch sessions as Host.
            </Text>
          </Box>
        </HStack>
      </Flex>

      <SimpleGrid columns={{ base: 1, lg: 12 }} gap="6">
        {/* Left: Create & Schedule Meeting Form (5 cols) */}
        <Box gridColumn={{ base: "span 1", lg: "span 5" }}>
          <Box
            bg="#FFFFFF"
            borderRadius="20px"
            border="1px solid #E2E8F0"
            p={{ base: "5", sm: "6" }}
            boxShadow="0 4px 20px rgba(15, 23, 42, 0.04)"
          >
            <Heading as="h2" fontSize="17px" fontWeight="800" color="#0F172A" mb="4">
              New Meeting
            </Heading>

            {notice && (
              <Box bg="#ECFDF5" border="1px solid #A7F3D0" color="#047857" p="3.5" borderRadius="12px" mb="4" fontSize="13px" fontWeight="600">
                {notice}
              </Box>
            )}

            <form onSubmit={handleCreateOrSchedule}>
              <VStack align="stretch" gap="4">
                {/* Mode Toggle: Instant vs Schedule */}
                <SimpleGrid columns={2} gap="2.5">
                  <Button
                    type="button"
                    onClick={() => setMode("instant")}
                    h="42px"
                    borderRadius="12px"
                    bg={mode === "instant" ? "#051B64" : "#F8FAFC"}
                    color={mode === "instant" ? "white" : "#475569"}
                    border="1px solid"
                    borderColor={mode === "instant" ? "#051B64" : "#E2E8F0"}
                    fontSize="13px"
                    fontWeight="700"
                  >
                    <HStack gap="1.5">
                      <MicIcon size={15} />
                      <Text>Start Instant</Text>
                    </HStack>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => setMode("schedule")}
                    h="42px"
                    borderRadius="12px"
                    bg={mode === "schedule" ? "#149191" : "#F8FAFC"}
                    color={mode === "schedule" ? "white" : "#475569"}
                    border="1px solid"
                    borderColor={mode === "schedule" ? "#149191" : "#E2E8F0"}
                    fontSize="13px"
                    fontWeight="700"
                  >
                    <HStack gap="1.5">
                      <CalendarIcon size={15} />
                      <Text>Schedule Later</Text>
                    </HStack>
                  </Button>
                </SimpleGrid>

                {/* Meeting Title */}
                <Box>
                  <Text as="label" fontSize="12.5px" fontWeight="700" color="#334155" mb="1.5" display="block">
                    Meeting Title *
                  </Text>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Cohort 4 Mentors Strategy Call"
                    h="44px"
                    px="3.5"
                    fontSize="13.5px"
                    borderColor="#CBD5E1"
                    borderRadius="10px"
                  />
                </Box>

                {/* Date, Time & Duration when Scheduling */}
                {mode === "schedule" && (
                  <VStack align="stretch" gap="3" p="3.5" bg="#F0FDFA" border="1px solid #CCFBF1" borderRadius="14px">
                    <SimpleGrid columns={{ base: 1, sm: 2 }} gap="2.5">
                      <Box>
                        <Text as="label" fontSize="11.5px" fontWeight="700" color="#0F766E" mb="1" display="block">
                          Date *
                        </Text>
                        <Input
                          type="date"
                          required
                          value={scheduledDate}
                          onChange={(e) => setScheduledDate(e.target.value)}
                          bg="white"
                          h="40px"
                          px="3"
                          fontSize="13px"
                          borderColor="#99F6E4"
                          borderRadius="8px"
                        />
                      </Box>

                      <Box>
                        <Text as="label" fontSize="11.5px" fontWeight="700" color="#0F766E" mb="1" display="block">
                          Start Time *
                        </Text>
                        <Input
                          type="time"
                          required
                          value={scheduledTime}
                          onChange={(e) => setScheduledTime(e.target.value)}
                          bg="white"
                          h="40px"
                          px="3"
                          fontSize="13px"
                          borderColor="#99F6E4"
                          borderRadius="8px"
                        />
                      </Box>
                    </SimpleGrid>

                    <Box>
                      <Text as="label" fontSize="11.5px" fontWeight="700" color="#0F766E" mb="1" display="block">
                        Estimated Duration
                      </Text>
                      <select
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "8px 12px",
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "#0F172A",
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #99F6E4",
                          borderRadius: "8px",
                        }}
                      >
                        <option value="30">30 minutes</option>
                        <option value="45">45 minutes</option>
                        <option value="60">60 minutes</option>
                        <option value="90">90 minutes</option>
                      </select>
                    </Box>
                  </VStack>
                )}

                {/* Meeting Type & Access Control Policy */}
                <AccessControlSelector
                  meetingType={meetingType}
                  onMeetingTypeChange={setMeetingType}
                  allowParticipantVideo={allowParticipantVideo}
                  onAllowParticipantVideoChange={setAllowParticipantVideo}
                  accessMode={accessMode}
                  onAccessModeChange={setAccessMode}
                  requireHostApproval={requireHostApproval}
                  onRequireHostApprovalChange={setRequireHostApproval}
                  selectedUserIds={selectedUserIds}
                  onSelectedUserIdsChange={setSelectedUserIds}
                  selectedEmails={selectedEmails}
                  onSelectedEmailsChange={setSelectedEmails}
                />

                {formError && (
                  <Text fontSize="12.5px" color="#DC2626" fontWeight="600">
                    {formError}
                  </Text>
                )}

                <Button
                  type="submit"
                  disabled={submitting}
                  w="100%"
                  h="46px"
                  bg={mode === "instant" ? "#051B64" : "#149191"}
                  color="white"
                  borderRadius="12px"
                  fontSize="14px"
                  fontWeight="800"
                  _hover={{ bg: mode === "instant" ? "#0A257F" : "#0F766E" }}
                >
                  <HStack gap="2">
                    <PlusIcon size={16} />
                    <Text>
                      {submitting
                        ? "Saving..."
                        : mode === "instant"
                        ? meetingType === "video"
                          ? "Launch Instant Video Room"
                          : "Launch Instant Voice Room"
                        : "Save Scheduled Meeting"}
                    </Text>
                  </HStack>
                </Button>
              </VStack>
            </form>
          </Box>
        </Box>

        {/* Right: Upcoming & Previous Meetings Manager (7 cols) */}
        <Box gridColumn={{ base: "span 1", lg: "span 7" }}>
          <VStack align="stretch" gap="6">
            {/* Upcoming & Scheduled Meetings */}
            <Box bg="#FFFFFF" borderRadius="20px" border="1px solid #E2E8F0" p={{ base: "5", sm: "6" }}>
              <HStack justify="space-between" mb="4">
                <HStack gap="2">
                  <CalendarIcon size={18} color="#149191" />
                  <Heading as="h2" fontSize="17px" fontWeight="800" color="#0F172A">
                    Upcoming &amp; Active Meetings
                  </Heading>
                </HStack>
                <Badge bg="#F0FDFA" color="#0F766E" borderRadius="full" px="2.5" py="0.5" fontSize="11px" fontWeight="800">
                  {upcomingMeetings.length}
                </Badge>
              </HStack>

              {upcomingMeetings.length === 0 ? (
                <Box p="8" borderRadius="14px" bg="#F8FAFC" border="1px dashed #CBD5E1" textAlign="center">
                  <Text fontSize="14px" fontWeight="700" color="#334155" mb="1">
                    No active or scheduled meetings yet
                  </Text>
                  <Text fontSize="12.5px" color="#64748B">
                    Use the form on the left to start an instant room or schedule an upcoming meeting.
                  </Text>
                </Box>
              ) : (
                <VStack align="stretch" gap="3">
                  {upcomingMeetings.map((m) => {
                    const accessMeta = ACCESS_MODE_META[m.accessMode || "everyone"]
                    return (
                    <Box
                      key={m.roomId}
                      p="4"
                      borderRadius="14px"
                      bg="#F8FAFC"
                      border="1px solid #E2E8F0"
                    >
                      <Flex justify="space-between" align="flex-start" gap="3" wrap="wrap" mb="2.5">
                        <Box>
                          <HStack gap="2" mb="1" wrap="wrap">
                            <Badge
                              bg={m.status === "active" ? "#ECFDF5" : "#EFF6FF"}
                              color={m.status === "active" ? "#047857" : "#1D4ED8"}
                              borderRadius="full"
                              px="2"
                              fontSize="10px"
                              fontWeight="800"
                              textTransform="uppercase"
                            >
                              {m.status === "active" ? "● Live" : "Scheduled"}
                            </Badge>
                            <Badge
                              bg={m.audioOnly === false ? "#F0FDFA" : "#EFF6FF"}
                              color={m.audioOnly === false ? "#0F766E" : "#1D4ED8"}
                              border={`1px solid ${m.audioOnly === false ? "#99F6E4" : "#BFDBFE"}`}
                              borderRadius="full"
                              px="2"
                              fontSize="10px"
                              fontWeight="800"
                            >
                              {m.audioOnly === false ? "VIDEO" : "AUDIO"}
                            </Badge>
                            <Badge
                              bg={accessMeta.bg}
                              color={accessMeta.color}
                              border={`1px solid ${accessMeta.border}`}
                              borderRadius="full"
                              px="2"
                              fontSize="10px"
                              fontWeight="800"
                            >
                              {accessMeta.shortLabel}
                            </Badge>
                            <Text fontSize="11.5px" fontFamily="monospace" color="#64748B">
                              {m.roomId}
                            </Text>
                          </HStack>
                          <Text fontSize="14.5px" fontWeight="800" color="#0F172A">
                            {m.title}
                          </Text>
                          <Text fontSize="12px" color="#64748B" mt="0.5">
                            {m.scheduledFor} · {m.requireHostApproval ? "Waiting room enabled" : "Direct entry"}
                          </Text>
                        </Box>

                        <HStack gap="2">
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
                            onClick={() => handleCopyLink(m.roomId)}
                          >
                            <HStack gap="1">
                              {copiedId === m.roomId ? <CheckIcon size={12} color="#059669" /> : <CopyIcon size={12} />}
                              <Text>{copiedId === m.roomId ? "Copied" : "Copy Link"}</Text>
                            </HStack>
                          </Button>

                          <Link href={`/meet/room/${encodeURIComponent(m.roomId)}?host=1`}>
                            <Button
                              size="xs"
                              bg="#051B64"
                              color="white"
                              h="32px"
                              px="3.5"
                              borderRadius="lg"
                              fontWeight="700"
                              _hover={{ bg: "#0A257F" }}
                            >
                              <HStack gap="1">
                                <Text>{m.status === "active" ? "Enter as Host" : "Start Now"}</Text>
                                <ArrowRightIcon size={12} />
                              </HStack>
                            </Button>
                          </Link>

                          {m.status === "active" && (
                            <Button
                              size="xs"
                              variant="outline"
                              borderColor="#FECACA"
                              color="#DC2626"
                              h="32px"
                              px="2.5"
                              borderRadius="lg"
                              fontWeight="700"
                              onClick={() => handleEndMeeting(m.roomId)}
                              _hover={{ bg: "#FEF2F2" }}
                            >
                              End
                            </Button>
                          )}
                        </HStack>
                      </Flex>
                    </Box>
                    )
                  })}
                </VStack>
              )}
            </Box>

            {/* Previous Meetings */}
            <Box bg="#FFFFFF" borderRadius="20px" border="1px solid #E2E8F0" p={{ base: "5", sm: "6" }}>
              <HStack gap="2" mb="4">
                <ClockIcon size={18} color="#64748B" />
                <Heading as="h2" fontSize="17px" fontWeight="800" color="#0F172A">
                  Previous Meetings
                </Heading>
              </HStack>

              {previousMeetings.length === 0 ? (
                <Box p="7" borderRadius="14px" bg="#F8FAFC" border="1px dashed #CBD5E1" textAlign="center">
                  <Text fontSize="13.5px" fontWeight="600" color="#64748B">
                    Completed meetings will appear here once sessions end.
                  </Text>
                </Box>
              ) : (
                <VStack align="stretch" gap="2.5">
                  {previousMeetings.map((m) => (
                    <Flex
                      key={m.roomId}
                      p="3.5"
                      borderRadius="12px"
                      bg="#F8FAFC"
                      border="1px solid #F1F5F9"
                      justify="space-between"
                      align="center"
                      wrap="wrap"
                      gap="2"
                    >
                      <Box>
                        <Text fontSize="14px" fontWeight="700" color="#0F172A">
                          {m.title}
                        </Text>
                        <Text fontSize="12px" color="#64748B">
                          {m.createdAt} · Host: {m.hostName}
                        </Text>
                      </Box>

                      <HStack gap="3" fontSize="12px" color="#475569" fontWeight="600">
                        <HStack gap="1">
                          <UsersIcon size={13} />
                          <Text>{m.participantCount}</Text>
                        </HStack>
                        <Badge bg="#E2E8F0" color="#334155" borderRadius="full" px="2.5" fontSize="11px">
                          {m.durationLabel}
                        </Badge>
                      </HStack>
                    </Flex>
                  ))}
                </VStack>
              )}
            </Box>

            {/* Recording Library (Private Backblaze B2 Playback & Permissions) */}
            <AdminRecordingsLibrary />
          </VStack>
        </Box>
      </SimpleGrid>
    </Box>
  )
}
