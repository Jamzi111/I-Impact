"use client"

import React, { useState, useEffect } from "react"
import {
  Box,
  Container,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  Input,
  Badge,
  Spinner,
} from "@chakra-ui/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  MicIcon,
  CopyIcon,
  CheckIcon,
  LockIcon,
  ArrowRightIcon,
} from "@/components/icons"
import { MeetHeader } from "./MeetHeader"
import { AccessControlSelector } from "./AccessControlSelector"
import { MeetingAccessMode, generateOpaqueRoomId } from "./types"

const CREATOR_ROLES = [
  "superadmin",
  "admin",
  "meeting_host",
  "coordinator",
  "reviewer",
  "content_manager",
]

export function CreateMeeting() {
  const router = useRouter()
  const [staffName, setStaffName] = useState<string | null>(null)
  const [canCreate, setCanCreate] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(true)

  const [title, setTitle] = useState("")
  const [meetingType, setMeetingType] = useState<"audio" | "video">("audio")
  const [allowParticipantVideo, setAllowParticipantVideo] = useState(true)
  const [accessMode, setAccessMode] = useState<MeetingAccessMode>("everyone")
  const [requireHostApproval, setRequireHostApproval] = useState(false)
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [selectedEmails, setSelectedEmails] = useState<string[]>([])
  const [roomId, setRoomId] = useState("")
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [launching, setLaunching] = useState(false)

  useEffect(() => {
    setRoomId(generateOpaqueRoomId())

    let active = true
    fetch("/api/admin/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return
        if (data?.authenticated && data?.admin?.name) {
          setStaffName(data.admin.name)
          setCanCreate(CREATOR_ROLES.includes(data.admin.role))
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingAuth(false)
      })

    return () => {
      active = false
    }
  }, [])

  const inviteUrl =
    typeof window !== "undefined" && roomId
      ? `${window.location.origin}/meet/room/${roomId}`
      : `/meet/room/${roomId}`

  const handleCopyInvite = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard && inviteUrl) {
      navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError("Please enter a meeting title before launching.")
      return
    }
    if (accessMode === "selected" && selectedUserIds.length === 0 && selectedEmails.length === 0) {
      setError("Please select at least one participant or email address for this meeting.")
      return
    }
    setError(null)
    setLaunching(true)

    try {
      const res = await fetch("/api/meet/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          mode: "instant",
          meetingType,
          allowParticipantVideo: meetingType === "video" ? allowParticipantVideo : false,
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
      const params = new URLSearchParams({
        host: "1",
        ...(data.hostParticipantId ? { pid: data.hostParticipantId } : {}),
      })
      router.push(`/meet/room/${encodeURIComponent(data.meeting.roomId)}?${params.toString()}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to create meeting.")
      setLaunching(false)
    }
  }

  return (
    <Box minH="100vh" bg="#F8FAFC" color="#0F172A">
      <MeetHeader backHref="/meet" backLabel="Back to Meet" />

      <Container maxW="760px" px={{ base: "4", sm: "6" }} py={{ base: "8", md: "12" }}>
        {checkingAuth ? (
          <VStack py="20" gap="3">
            <Spinner size="md" color="#051B64" />
            <Text fontSize="sm" color="#64748B">
              Verifying I-IMPACT staff authorization...
            </Text>
          </VStack>
        ) : !staffName || !canCreate ? (
          <Box
            bg="#FFFFFF"
            borderRadius="24px"
            border="1px solid #E2E8F0"
            boxShadow="0 10px 30px rgba(15, 23, 42, 0.05)"
            p={{ base: "6", sm: "10" }}
            textAlign="center"
          >
            <Flex
              w="56px"
              h="56px"
              borderRadius="full"
              bg="rgba(5, 27, 100, 0.08)"
              align="center"
              justify="center"
              mx="auto"
              mb="4"
            >
              <LockIcon size={24} color="#051B64" />
            </Flex>
            <Heading as="h1" fontSize="22px" fontWeight="800" color="#0F172A" mb="2">
              Staff Authorization Required
            </Heading>
            <Text fontSize="14px" color="#64748B" maxW="440px" mx="auto" mb="6" lineHeight="1.6">
              Only authorized I-IMPACT administrators and staff members can create and host new
              meetings. Guests can still join any meeting via an invitation link.
            </Text>
            <HStack justify="center" gap="3" wrap="wrap">
              <Link href="/admin/login?from=/meet/create">
                <Button bg="#051B64" color="white" px="6" h="44px" borderRadius="12px" fontWeight="700" _hover={{ bg: "#0A257F" }}>
                  Sign In as Staff →
                </Button>
              </Link>
              <Link href="/meet/join">
                <Button variant="outline" borderColor="#CBD5E1" color="#334155" px="5" h="44px" borderRadius="12px" fontWeight="700">
                  Join as a Guest
                </Button>
              </Link>
            </HStack>
          </Box>
        ) : (
          <Box
            bg="#FFFFFF"
            borderRadius="24px"
            border="1px solid #E2E8F0"
            boxShadow="0 10px 30px rgba(15, 23, 42, 0.06)"
            p={{ base: "6", sm: "9" }}
            position="relative"
            overflow="hidden"
          >
            <Box
              position="absolute"
              top="0"
              left="0"
              right="0"
              h="4px"
              bg="linear-gradient(90deg, #051B64 0%, #149191 100%)"
            />

            <VStack align="flex-start" gap="1.5" mb="6">
              <HStack gap="2">
                <Badge bg="#ECFDF5" color="#047857" px="2.5" py="0.5" borderRadius="full" fontSize="11px" fontWeight="800">
                  HOST: {staffName}
                </Badge>
                <Badge bg="#EFF6FF" color="#1D4ED8" px="2.5" py="0.5" borderRadius="full" fontSize="11px" fontWeight="800">
                  {meetingType === "video" ? "VIDEO + AUDIO" : "VOICE ONLY"}
                </Badge>
              </HStack>
              <Heading as="h1" fontSize={{ base: "22px", sm: "26px" }} fontWeight="900" color="#0F172A">
                Create an I-IMPACT Meeting
              </Heading>
              <Text fontSize="14px" color="#64748B">
                Configure your room details, copy the invitation link, and enter as Host.
              </Text>
            </VStack>

            <form onSubmit={handleCreate}>
              <VStack align="stretch" gap="5">
                {/* Meeting Title */}
                <Box>
                  <Text as="label" fontSize="13px" fontWeight="700" color="#334155" mb="1.5" display="block">
                    Meeting Title *
                  </Text>
                  <Input
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value)
                      if (error) setError(null)
                    }}
                    placeholder="e.g. Cohort 4 Mentorship Check-In"
                    h="48px"
                    px="4"
                    fontSize="14px"
                    bg="#FFFFFF"
                    borderColor="#CBD5E1"
                    borderRadius="12px"
                    _focus={{ borderColor: "#051B64" }}
                  />
                </Box>

                {/* Timing Options */}
                <Box>
                  <Text fontSize="13px" fontWeight="700" color="#334155" mb="2" display="block">
                    Meeting Timing
                  </Text>
                  <Flex direction={{ base: "column", sm: "row" }} gap="3">
                    <Box
                      flex="1"
                      p="3.5"
                      borderRadius="12px"
                      bg="rgba(5, 27, 100, 0.04)"
                      border="1.5px solid #051B64"
                    >
                      <HStack gap="2" mb="0.5">
                        <MicIcon size={15} color="#051B64" />
                        <Text fontSize="13.5px" fontWeight="800" color="#051B64">
                          Start Immediately
                        </Text>
                      </HStack>
                      <Text fontSize="12px" color="#475569">
                        Launches your live voice room right away.
                      </Text>
                    </Box>

                    <Box
                      flex="1"
                      p="3.5"
                      borderRadius="12px"
                      bg="#F8FAFC"
                      border="1px dashed #CBD5E1"
                      opacity={0.75}
                    >
                      <HStack justify="space-between" mb="0.5">
                        <Text fontSize="13.5px" fontWeight="700" color="#475569">
                          Schedule for Later
                        </Text>
                        <Badge bg="#E2E8F0" color="#475569" fontSize="10px">
                          Coming Soon
                        </Badge>
                      </HStack>
                      <Text fontSize="12px" color="#64748B">
                        Calendar scheduling arrives in V2.
                      </Text>
                    </Box>
                  </Flex>
                </Box>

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

                {/* Generated Shareable Link */}
                <Box bg="#F8FAFC" border="1px solid #E2E8F0" borderRadius="14px" p="4">
                  <Text fontSize="12px" fontWeight="700" color="#64748B" textTransform="uppercase" mb="2">
                    Unique Meeting Link
                  </Text>
                  <Flex direction={{ base: "column", sm: "row" }} gap="2.5" align={{ base: "stretch", sm: "center" }}>
                    <Box
                      flex="1"
                      bg="#FFFFFF"
                      border="1px solid #CBD5E1"
                      borderRadius="10px"
                      px="3.5"
                      py="2.5"
                      overflowX="auto"
                    >
                      <Text fontSize="13px" fontFamily="monospace" color="#0F172A" whiteSpace="nowrap">
                        {inviteUrl}
                      </Text>
                    </Box>
                    <Button
                      type="button"
                      onClick={handleCopyInvite}
                      bg={copied ? "#059669" : "#FFFFFF"}
                      color={copied ? "#FFFFFF" : "#051B64"}
                      border="1px solid"
                      borderColor={copied ? "#059669" : "#CBD5E1"}
                      h="40px"
                      px="4"
                      borderRadius="10px"
                      fontSize="13px"
                      fontWeight="700"
                      flexShrink={0}
                    >
                      <HStack gap="1.5">
                        {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                        <Text>{copied ? "Copied!" : "Copy Invite"}</Text>
                      </HStack>
                    </Button>
                  </Flex>
                </Box>

                {error && (
                  <Text fontSize="13px" color="#DC2626" fontWeight="600">
                    {error}
                  </Text>
                )}

                <Button
                  type="submit"
                  disabled={launching}
                  w="100%"
                  h="50px"
                  bg="#051B64"
                  color="#FFFFFF"
                  borderRadius="14px"
                  fontSize="15px"
                  fontWeight="800"
                  _hover={{ bg: "#0A257F" }}
                >
                  <HStack gap="2">
                    <Text>{launching ? "Launching Voice Room..." : "Start Instant Meeting"}</Text>
                    <ArrowRightIcon size={16} />
                  </HStack>
                </Button>
              </VStack>
            </form>
          </Box>
        )}
      </Container>
    </Box>
  )
}
