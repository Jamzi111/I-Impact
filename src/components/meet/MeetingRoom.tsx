"use client"

import React, { useState, useEffect, useCallback } from "react"
import {
  Box,
  Flex,
  Heading,
  Text,
  HStack,
  VStack,
  SimpleGrid,
  Button,
  Badge,
  Spinner,
} from "@chakra-ui/react"
import Image from "next/image"
import Link from "next/link"
import {
  MicIcon,
  MicOffIcon,
  CrownIcon,
  HeadphonesIcon,
  CopyIcon,
  CheckIcon,
  CheckCircleIcon,
  ClockIcon,
  UsersIcon,
  UserPlusIcon,
  LockIcon,
} from "@/components/icons"
import { MeetingLobby } from "./MeetingLobby"
import { ParticipantList } from "./ParticipantList"
import { MeetingControls } from "./MeetingControls"
import {
  ACCESS_MODE_META,
  MeetParticipant,
  MeetingAccessMode,
  WaitingGuest,
  getInitials,
} from "./types"
import { useMeetLiveKit } from "@/hooks/useMeetLiveKit"
import { ConnectionState } from "livekit-client"

interface MeetingRoomProps {
  roomId: string
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600)
  const mins = Math.floor((totalSeconds % 3600) / 60)
  const secs = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`
}

export function MeetingRoom({ roomId }: MeetingRoomProps) {
  const [loadingRoom, setLoadingRoom] = useState(true)
  const [notFoundError, setNotFoundError] = useState<string | null>(null)

  const [stage, setStage] = useState<"lobby" | "in_call" | "summary">("lobby")
  const [meetingTitle, setMeetingTitle] = useState("I-IMPACT Community Voice Room")
  const [hostName, setHostName] = useState("I-IMPACT Host")
  const [accessMode, setAccessMode] = useState<MeetingAccessMode>("everyone")
  const [requireHostApproval, setRequireHostApproval] = useState(false)
  const [accessDenied, setAccessDenied] = useState(false)
  const [requiresAuth, setRequiresAuth] = useState(false)
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(null)
  const [isHost, setIsHost] = useState(false)
  const [staffName, setStaffName] = useState<string | null>(null)
  const [staffEmail, setStaffEmail] = useState<string | null>(null)
  const [displayName, setDisplayName] = useState("")
  const [selfParticipantId, setSelfParticipantId] = useState<string | null>(null)
  const [waitingStatus, setWaitingStatus] = useState<"waiting" | "declined" | null>(null)
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  // Call state
  const [isMuted, setIsMuted] = useState(false)
  const [selectedMicId, setSelectedMicId] = useState<string | undefined>(undefined)
  const [isPanelOpen, setIsPanelOpen] = useState(true)
  const [copiedInvite, setCopiedInvite] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [startedAt, setStartedAt] = useState<Date | null>(null)
  const [endedAt, setEndedAt] = useState<Date | null>(null)
  const [endedByHost, setEndedByHost] = useState(false)
  const [removedByHost, setRemovedByHost] = useState(false)
  const [showHostLeaveModal, setShowHostLeaveModal] = useState(false)

  // Live synced participants & waiting room queue (waitingGuests only populated for Admin/Creator!)
  const [participants, setParticipants] = useState<MeetParticipant[]>([])
  const [waitingGuests, setWaitingGuests] = useState<WaitingGuest[]>([])

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsPanelOpen(false)
    }
  }, [])

  const syncRoomState = useCallback(
    async (pid?: string | null) => {
      try {
        const query = pid ? `?participantId=${encodeURIComponent(pid)}` : ""
        const res = await fetch(`/api/meet/${encodeURIComponent(roomId)}${query}`)
        const data = await res.json()

        if (!res.ok || !data.success) {
          setNotFoundError(data.error || "Meeting not found.")
          return null
        }

        setMeetingTitle(data.meeting.title)
        if (data.meeting.hostName) setHostName(data.meeting.hostName)
        if (data.meeting.accessMode) setAccessMode(data.meeting.accessMode)
        setRequireHostApproval(Boolean(data.meeting.requireHostApproval))
        setAccessDenied(Boolean(data.accessDenied))
        setRequiresAuth(Boolean(data.requiresAuth))
        setAccessDeniedReason(data.accessDeniedReason || null)
        setIsHost(Boolean(data.canControlRoom))
        if (data.staffName) setStaffName(data.staffName)
        if (data.staffEmail) setStaffEmail(data.staffEmail)
        setParticipants(data.participants || [])
        setWaitingGuests(data.canControlRoom ? data.waitingGuests || [] : [])

        if (data.accessDenied) {
          return data
        }

        if (data.meeting.startedAt) {
          setStartedAt(new Date(data.meeting.startedAt))
        }

        if (data.meeting.status === "ended") {
          setEndedAt(data.meeting.endedAt ? new Date(data.meeting.endedAt) : new Date())
          setEndedByHost(true)
          setStage("summary")
          return data
        }

        // Sync self waiting / admitted / declined / removed / muted state
        if (pid && data.myStatus) {
          if (data.myStatus === "admitted") {
            setWaitingStatus(null)
            const selfEntry = (data.participants || []).find((p: MeetParticipant) => p.id === pid)
            if (selfEntry) {
              setIsMuted(Boolean(selfEntry.isMuted))
            }
            setStage((prev) => (prev === "lobby" ? "in_call" : prev))
          } else if (data.myStatus === "declined") {
            setWaitingStatus("declined")
          } else if (data.myStatus === "removed") {
            setRemovedByHost(true)
            setEndedAt(new Date())
            setStage("summary")
          }
        }

        return data
      } catch {
        return null
      }
    },
    [roomId]
  )

  // Initial room load + auto-join for authenticated Host launching from /admin/meet
  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    const urlHost = params.get("host") === "1"
    const urlPid = params.get("pid")
    const urlName = params.get("name")
    const urlMuted = params.get("muted") === "1"

    if (urlName) setDisplayName(urlName)
    if (urlMuted) setIsMuted(true)
    if (urlPid) setSelfParticipantId(urlPid)

    let active = true

    syncRoomState(urlPid).then(async (data) => {
      if (!active || !data) {
        if (active) setLoadingRoom(false)
        return
      }

      if (data.meeting.status === "ended") {
        setLoadingRoom(false)
        return
      }

      if (data.canControlRoom && urlHost) {
        if (urlPid) {
          setStage("in_call")
        } else {
          // Join immediately as Host
          try {
            const joinRes = await fetch(`/api/meet/${encodeURIComponent(roomId)}/join`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                displayName: data.staffName || "I-IMPACT Host",
                joinMuted: urlMuted,
              }),
            })
            const joinData = await joinRes.json()
            if (active && joinRes.ok && joinData.success) {
              setSelfParticipantId(joinData.participantId)
              setDisplayName(joinData.displayName)
              setStage("in_call")
              await syncRoomState(joinData.participantId)
            }
          } catch {
            // Fall back to lobby
          }
        }
      }

      if (active) setLoadingRoom(false)
    })

    return () => {
      active = false
    }
  }, [roomId, syncRoomState])

  // Real-time polling while in waiting room or active call
  useEffect(() => {
    if (loadingRoom || stage === "summary" || notFoundError || accessDenied) return
    if (stage === "lobby" && waitingStatus !== "waiting" && !isHost) return

    const interval = setInterval(() => {
      syncRoomState(selfParticipantId)
    }, 2500)

    return () => clearInterval(interval)
  }, [loadingRoom, stage, waitingStatus, isHost, notFoundError, accessDenied, selfParticipantId, syncRoomState])

  // LiveKit real-time voice & active speaker detection
  const { connectionState, micError, audioBlocked, unlockAudio, speakingIds } = useMeetLiveKit({
    roomId,
    selfParticipantId,
    isInCall: stage === "in_call",
    isMuted,
    selectedMicId,
  })

  // Clean up participant session if tab is closed while in call or waiting
  useEffect(() => {
    if (typeof window === "undefined" || !selfParticipantId || stage === "summary") return
    const handleBeforeUnload = () => {
      const payload = new Blob([JSON.stringify({ participantId: selfParticipantId })], {
        type: "application/json",
      })
      navigator.sendBeacon(`/api/meet/${encodeURIComponent(roomId)}/leave`, payload)
    }
    window.addEventListener("pagehide", handleBeforeUnload)
    return () => window.removeEventListener("pagehide", handleBeforeUnload)
  }, [roomId, selfParticipantId, stage])

  // Elapsed timer while in call
  useEffect(() => {
    if (stage !== "in_call") return
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [stage])

  const handleLobbyEnter = async ({
    displayName: chosenName,
    joinMuted,
    selectedMicId: chosenMicId,
  }: {
    roomId: string
    displayName: string
    joinMuted: boolean
    selectedMicId: string
  }) => {
    setJoining(true)
    setJoinError(null)
    setSelectedMicId(chosenMicId || undefined)
    try {
      const res = await fetch(`/api/meet/${encodeURIComponent(roomId)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: chosenName, joinMuted }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to join meeting.")
      }

      setSelfParticipantId(data.participantId)
      setDisplayName(data.displayName)
      setIsMuted(Boolean(joinMuted))

      if (data.status === "waiting") {
        setWaitingStatus("waiting")
      } else {
        setWaitingStatus(null)
        setStage("in_call")
      }

      await syncRoomState(data.participantId)
    } catch (err: any) {
      setJoinError(err?.message || "Unable to join meeting.")
    } finally {
      setJoining(false)
    }
  }

  const handleCancelWaiting = async () => {
    if (selfParticipantId) {
      await fetch(`/api/meet/${encodeURIComponent(roomId)}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId: selfParticipantId }),
      }).catch(() => {})
    }
    setSelfParticipantId(null)
    setWaitingStatus(null)
  }

  const handleCopyInvite = () => {
    if (typeof window === "undefined" || !navigator.clipboard) return
    const url = `${window.location.origin}/meet/room/${roomId}`
    navigator.clipboard.writeText(url)
    setCopiedInvite(true)
    setTimeout(() => setCopiedInvite(false), 2500)
  }

  const handleToggleSelfMute = async () => {
    const nextMuted = !isMuted
    setIsMuted(nextMuted)
    setParticipants((prev) =>
      prev.map((p) =>
        p.id === selfParticipantId
          ? { ...p, isMuted: nextMuted, isSpeaking: !nextMuted && p.isSpeaking }
          : p
      )
    )
    if (selfParticipantId) {
      await fetch(`/api/meet/${encodeURIComponent(roomId)}/mute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantId: selfParticipantId,
          selfParticipantId,
          isMuted: nextMuted,
        }),
      }).catch(() => {})
    }
  }

  const handleAdmitGuest = async (guestId: string) => {
    setWaitingGuests((prev) => prev.filter((g) => g.id !== guestId))
    await fetch(`/api/meet/${encodeURIComponent(roomId)}/admit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: guestId, action: "admit" }),
    }).catch(() => {})
    await syncRoomState(selfParticipantId)
  }

  const handleDeclineGuest = async (guestId: string) => {
    setWaitingGuests((prev) => prev.filter((g) => g.id !== guestId))
    await fetch(`/api/meet/${encodeURIComponent(roomId)}/admit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: guestId, action: "decline" }),
    }).catch(() => {})
  }

  const handleToggleParticipantMute = async (participantId: string) => {
    const target = participants.find((p) => p.id === participantId)
    if (!target) return
    const nextMuted = !target.isMuted
    setParticipants((prev) =>
      prev.map((p) =>
        p.id === participantId ? { ...p, isMuted: nextMuted, isSpeaking: false } : p
      )
    )
    await fetch(`/api/meet/${encodeURIComponent(roomId)}/mute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId, isMuted: nextMuted }),
    }).catch(() => {})
  }

  const handleMuteAllGuests = async () => {
    setParticipants((prev) =>
      prev.map((p) => (p.role === "host" ? p : { ...p, isMuted: true, isSpeaking: false }))
    )
    await fetch(`/api/meet/${encodeURIComponent(roomId)}/mute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ muteAll: true }),
    }).catch(() => {})
  }

  const handleRemoveParticipant = async (participantId: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== participantId))
    await fetch(`/api/meet/${encodeURIComponent(roomId)}/remove`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId }),
    }).catch(() => {})
  }

  // Enrich participants with live WebRTC speaking activity
  const liveParticipants = participants.map((p) => ({
    ...p,
    isSpeaking: !p.isMuted && (p.isSpeaking || speakingIds.has(p.id)),
  }))

  // Stage-based rendering: up to 150 participants on stage (100+ on mobile, more on desktop)
  // while keeping 1,000+ listeners smooth via the overflow counter + searchable People panel
  const stageParticipants = liveParticipants.filter(
    (p, idx) =>
      p.role === "host" || p.id === selfParticipantId || !p.isMuted || p.isSpeaking || idx < 150
  )
  const overflowListenersCount = Math.max(0, liveParticipants.length - stageParticipants.length)

  // Dynamic density scale as participant count grows
  const stageCount = stageParticipants.length
  const density: "spacious" | "medium" | "compact" | "mini" =
    stageCount <= 2
      ? "spacious"
      : stageCount <= 6
      ? "medium"
      : stageCount <= 20
      ? "compact"
      : "mini"

  const gridColumns =
    density === "spacious"
      ? { base: 1, sm: stageCount > 1 ? 2 : 1 }
      : density === "medium"
      ? { base: 2, sm: 3, lg: 3 }
      : density === "compact"
      ? { base: 3, sm: 4, md: 5, lg: 6 }
      : { base: 4, sm: 6, md: 8, lg: 10, xl: 12 }

  const handleFinishCall = async (endForAll: boolean) => {
    setShowHostLeaveModal(false)
    if (endForAll && isHost) {
      await fetch(`/api/meet/${encodeURIComponent(roomId)}/end`, {
        method: "POST",
      }).catch(() => {})
      setEndedByHost(true)
    } else if (selfParticipantId) {
      await fetch(`/api/meet/${encodeURIComponent(roomId)}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId: selfParticipantId }),
      }).catch(() => {})
    }
    setEndedAt(new Date())
    setStage("summary")
  }

  // Loading state
  if (loadingRoom) {
    return (
      <Flex minH="100vh" bg="#F8FAFC" align="center" justify="center" p="4">
        <VStack gap="3">
          <Spinner size="md" color="#051B64" />
          <Text fontSize="14px" color="#64748B" fontWeight="600">
            Connecting to I-IMPACT Meet...
          </Text>
        </VStack>
      </Flex>
    )
  }

  // Not found state
  if (notFoundError) {
    return (
      <Flex minH="100vh" bg="#F8FAFC" align="center" justify="center" p="4">
        <Box bg="#FFFFFF" borderRadius="24px" border="1px solid #E2E8F0" p={{ base: "6", sm: "9" }} maxW="460px" w="100%" textAlign="center">
          <Heading as="h1" fontSize="22px" fontWeight="800" color="#0F172A" mb="2">
            Meeting Not Found
          </Heading>
          <Text fontSize="14px" color="#64748B" mb="6">
            {notFoundError}
          </Text>
          <Link href="/meet">
            <Button bg="#051B64" color="white" px="6" h="44px" borderRadius="12px" fontWeight="700">
              Return to Meet Dashboard
            </Button>
          </Link>
        </Box>
      </Flex>
    )
  }

  // Access Denied / Sign-In Required Gate
  if (accessDenied) {
    const accessMeta = ACCESS_MODE_META[accessMode]
    return (
      <Flex minH="100vh" bg="#F8FAFC" align="center" justify="center" p="4">
        <Box
          bg="#FFFFFF"
          borderRadius="24px"
          border="1px solid #E2E8F0"
          boxShadow="0 12px 32px rgba(15, 23, 42, 0.06)"
          p={{ base: "6", sm: "9" }}
          maxW="480px"
          w="100%"
          textAlign="center"
        >
          <Flex
            w="60px"
            h="60px"
            borderRadius="full"
            bg={accessMeta.bg}
            border={`1px solid ${accessMeta.border}`}
            align="center"
            justify="center"
            mx="auto"
            mb="4"
          >
            <LockIcon size={26} color={accessMeta.color} />
          </Flex>

          <Badge
            bg={accessMeta.bg}
            color={accessMeta.color}
            border={`1px solid ${accessMeta.border}`}
            px="3"
            py="1"
            borderRadius="full"
            fontSize="11px"
            fontWeight="800"
            mb="3"
          >
            {accessMeta.label.toUpperCase()}
          </Badge>

          <Heading as="h1" fontSize="22px" fontWeight="900" color="#0F172A" mb="1.5">
            {requiresAuth ? "Sign In Required to Join" : "Access Restricted"}
          </Heading>

          <Text fontSize="13.5px" fontWeight="700" color="#334155" mb="2">
            {meetingTitle} · Hosted by {hostName}
          </Text>

          <Text fontSize="13.5px" color="#64748B" lineHeight="1.6" mb="5">
            {accessDeniedReason ||
              "You do not have permission to attend this restricted meeting."}
          </Text>

          {!requiresAuth && staffName && (
            <Box bg="#F8FAFC" border="1px solid #E2E8F0" borderRadius="12px" p="3" mb="5" fontSize="12px" color="#475569">
              Signed in as <strong style={{ color: "#0F172A" }}>{staffName}</strong>
              {staffEmail ? ` (${staffEmail})` : ""}
            </Box>
          )}

          <HStack justify="center" gap="3" wrap="wrap">
            {requiresAuth ? (
              <Link href={`/admin/login?from=${encodeURIComponent(`/meet/room/${roomId}`)}`}>
                <Button
                  bg="#051B64"
                  color="white"
                  px="6"
                  h="44px"
                  borderRadius="12px"
                  fontWeight="700"
                  _hover={{ bg: "#0A257F" }}
                >
                  Sign In to Continue →
                </Button>
              </Link>
            ) : (
              <Link href={`/admin/login?from=${encodeURIComponent(`/meet/room/${roomId}`)}`}>
                <Button
                  variant="outline"
                  borderColor="#CBD5E1"
                  color="#334155"
                  px="5"
                  h="44px"
                  borderRadius="12px"
                  fontWeight="700"
                >
                  Switch Account
                </Button>
              </Link>
            )}

            <Link href="/meet">
              <Button
                variant="outline"
                borderColor="#CBD5E1"
                color="#475569"
                px="5"
                h="44px"
                borderRadius="12px"
                fontWeight="700"
              >
                Back to Meet
              </Button>
            </Link>
          </HStack>
        </Box>
      </Flex>
    )
  }

  // 1. Pre-call Lobby Stage
  if (stage === "lobby") {
    return (
      <MeetingLobby
        initialRoomId={roomId}
        meetingTitle={meetingTitle}
        accessMode={accessMode}
        requireHostApproval={requireHostApproval}
        isHost={isHost}
        defaultDisplayName={displayName || staffName || ""}
        externalWaitingStatus={waitingStatus}
        joining={joining}
        externalError={joinError}
        onCancelWaiting={handleCancelWaiting}
        onEnterRoom={handleLobbyEnter}
      />
    )
  }

  // 2. Post-Meeting Summary Stage
  if (stage === "summary") {
    return (
      <Box minH="100vh" bg="#F8FAFC" display="flex" alignItems="center" justifyContent="center" p="5">
        <Box
          w="100%"
          maxW="520px"
          bg="#FFFFFF"
          borderRadius="24px"
          border="1px solid #E2E8F0"
          boxShadow="0 12px 32px rgba(15, 23, 42, 0.07)"
          p={{ base: "6", sm: "9" }}
          textAlign="center"
        >
          <Flex
            w="64px"
            h="64px"
            borderRadius="full"
            bg="#ECFDF5"
            align="center"
            justify="center"
            mx="auto"
            mb="4"
          >
            <CheckCircleIcon size={32} color="#059669" />
          </Flex>

          <Badge bg="#F1F5F9" color="#051B64" px="3" py="1" borderRadius="full" fontSize="11px" fontWeight="800" mb="3">
            {removedByHost
              ? "REMOVED FROM MEETING"
              : endedByHost
              ? "MEETING ENDED BY HOST"
              : "YOU LEFT THE MEETING"}
          </Badge>

          <Heading as="h1" fontSize="24px" fontWeight="900" color="#0F172A" mb="2">
            {meetingTitle}
          </Heading>
          <Text fontSize="14px" color="#64748B" mb="6">
            Thank you for connecting with the I-IMPACT community.
          </Text>

          <Box bg="#F8FAFC" border="1px solid #E2E8F0" borderRadius="16px" p="4" textAlign="left" mb="6">
            <HStack justify="space-between" pb="2.5" mb="2.5" borderBottom="1px dashed #E2E8F0">
              <HStack gap="1.5" color="#64748B" fontSize="13px">
                <ClockIcon size={14} />
                <Text>Duration</Text>
              </HStack>
              <Text fontSize="13px" fontWeight="800" color="#0F172A">
                {formatDuration(elapsedSeconds)}
              </Text>
            </HStack>

            <HStack justify="space-between" pb="2.5" mb="2.5" borderBottom="1px dashed #E2E8F0">
              <HStack gap="1.5" color="#64748B" fontSize="13px">
                <UsersIcon size={14} />
                <Text>Participants</Text>
              </HStack>
              <Text fontSize="13px" fontWeight="800" color="#0F172A">
                {participants.length}
              </Text>
            </HStack>

            <HStack justify="space-between" fontSize="13px">
              <Text color="#64748B">Time Window</Text>
              <Text fontWeight="700" color="#334155">
                {startedAt?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) || "—"} –{" "}
                {endedAt?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) || "—"}
              </Text>
            </HStack>
          </Box>

          <HStack justify="center" gap="3" wrap="wrap">
            {!endedByHost && !removedByHost && (
              <Button
                bg="#149191"
                color="white"
                px="5"
                h="44px"
                borderRadius="12px"
                fontWeight="700"
                onClick={() => setStage("lobby")}
                _hover={{ bg: "#0F766E" }}
              >
                Rejoin Meeting
              </Button>
            )}
            <Link href="/meet">
              <Button
                bg="#051B64"
                color="white"
                px="5"
                h="44px"
                borderRadius="12px"
                fontWeight="700"
                _hover={{ bg: "#0A257F" }}
              >
                Return to Meet Dashboard
              </Button>
            </Link>
          </HStack>
        </Box>
      </Box>
    )
  }

  // 3. Active Voice Meeting Room
  return (
    <Flex
      direction="column"
      position="fixed"
      inset="0"
      h="100dvh"
      w="100%"
      bg="#F1F5F9"
      overflow="hidden"
    >
      {/* Top Room Info Bar */}
      <Box bg="#FFFFFF" borderBottom="1px solid #E2E8F0" px={{ base: "3.5", sm: "6" }} py="3" zIndex={20} flexShrink={0}>
        <Flex align="center" justify="space-between" gap="3">
          <HStack gap="3" minW="0">
            <Box display={{ base: "none", sm: "inline-flex" }} alignItems="center">
              <Image
                src="/iimpact-logo2.png"
                alt="I-IMPACT"
                width={100}
                height={28}
                style={{ height: "24px", width: "auto", objectFit: "contain" }}
              />
            </Box>
            <Box w="1px" h="22px" bg="#E2E8F0" display={{ base: "none", sm: "block" }} />
            <Box minW="0">
              <HStack gap="2">
                <Heading as="h1" fontSize={{ base: "14px", sm: "16px" }} fontWeight="800" color="#0F172A" truncate>
                  {meetingTitle}
                </Heading>
                <Badge
                  bg="#ECFDF5"
                  color="#047857"
                  borderRadius="full"
                  px="2"
                  py="0.5"
                  fontSize="10px"
                  fontWeight="800"
                  display={{ base: "none", md: "inline-flex" }}
                >
                  <HStack gap="1">
                    <HeadphonesIcon size={11} />
                    <Text>VOICE</Text>
                  </HStack>
                </Badge>
                {accessMode !== "everyone" && (
                  <Badge
                    bg={ACCESS_MODE_META[accessMode].bg}
                    color={ACCESS_MODE_META[accessMode].color}
                    border={`1px solid ${ACCESS_MODE_META[accessMode].border}`}
                    borderRadius="full"
                    px="2"
                    py="0.5"
                    fontSize="10px"
                    fontWeight="800"
                    display={{ base: "none", md: "inline-flex" }}
                  >
                    {ACCESS_MODE_META[accessMode].shortLabel}
                  </Badge>
                )}
              </HStack>
              <Text fontSize="11.5px" color="#64748B" fontFamily="monospace">
                {roomId} · {formatDuration(elapsedSeconds)}
                {connectionState === ConnectionState.Reconnecting
                  ? " · Reconnecting..."
                  : connectionState === ConnectionState.Connecting
                  ? " · Connecting voice..."
                  : ""}
              </Text>
            </Box>
          </HStack>

          <HStack gap="2" flexShrink={0}>
            {isHost && waitingGuests.length > 0 && (
              <Button
                size="xs"
                bg="#F0FDFA"
                color="#0F766E"
                border="1px solid #99F6E4"
                px="3"
                h="32px"
                borderRadius="full"
                fontWeight="800"
                onClick={() => setIsPanelOpen(true)}
              >
                <HStack gap="1.5">
                  <UserPlusIcon size={13} />
                  <Text>{waitingGuests.length} waiting</Text>
                </HStack>
              </Button>
            )}

            <Button
              size="xs"
              variant="outline"
              borderColor="#CBD5E1"
              color="#051B64"
              px="3"
              h="32px"
              borderRadius="full"
              fontWeight="700"
              display={{ base: "none", sm: "inline-flex" }}
              onClick={handleCopyInvite}
            >
              <HStack gap="1.5">
                {copiedInvite ? <CheckIcon size={13} color="#059669" /> : <CopyIcon size={13} />}
                <Text>{copiedInvite ? "Copied" : "Invite"}</Text>
              </HStack>
            </Button>
          </HStack>
        </Flex>
      </Box>

      {/* Main Content Area: Voice Avatar Stage + Side Participants Panel */}
      <Flex flex="1" minH="0" overflow="hidden" position="relative">
        {/* Voice-First Participant Avatar Stage */}
        <Box flex="1" overflowY="auto" p={density === "mini" ? { base: "2.5", sm: "4", md: "6" } : { base: "4", sm: "6", md: "8" }}>
          <Box maxW={density === "mini" || density === "compact" ? "1280px" : "980px"} mx="auto">
            {(audioBlocked || micError) && (
              <VStack align="stretch" gap="2" mb="4">
                {audioBlocked && (
                  <Flex
                    bg="#EFF6FF"
                    border="1px solid #BFDBFE"
                    borderRadius="14px"
                    px="4"
                    py="2.5"
                    align="center"
                    justify="space-between"
                    gap="3"
                    wrap="wrap"
                  >
                    <Text fontSize="13px" fontWeight="700" color="#1E3A8A">
                      Browser paused incoming voice audio.
                    </Text>
                    <Button
                      size="xs"
                      bg="#051B64"
                      color="white"
                      px="3.5"
                      h="30px"
                      borderRadius="full"
                      fontWeight="700"
                      onClick={unlockAudio}
                    >
                      Tap to Enable Audio
                    </Button>
                  </Flex>
                )}
                {micError && (
                  <Box
                    bg="#FFFBEB"
                    border="1px solid #FDE68A"
                    borderRadius="14px"
                    px="4"
                    py="2.5"
                  >
                    <Text fontSize="12.5px" fontWeight="600" color="#92400E">
                      {micError}
                    </Text>
                  </Box>
                )}
              </VStack>
            )}
            <SimpleGrid
              columns={gridColumns}
              gap={
                density === "spacious"
                  ? { base: "4", md: "6" }
                  : density === "medium"
                  ? { base: "3", md: "4" }
                  : density === "compact"
                  ? { base: "2", md: "3" }
                  : { base: "1.5", md: "2" }
              }
            >
              {stageParticipants.map((p) => {
                const isSelf = p.id === selfParticipantId
                const activeSpeaking = p.isSpeaking && !p.isMuted
                const isMini = density === "mini"
                const isCompact = density === "compact"
                const isMedium = density === "medium"

                return (
                  <Box
                    key={p.id}
                    bg="#FFFFFF"
                    borderRadius={isMini ? "14px" : isCompact ? "18px" : "24px"}
                    p={
                      isMini
                        ? "2"
                        : isCompact
                        ? { base: "2.5", sm: "3.5" }
                        : isMedium
                        ? { base: "4", sm: "5" }
                        : { base: "6", sm: "8" }
                    }
                    border={isMini ? "1.5px solid" : "2px solid"}
                    borderColor={activeSpeaking ? "#149191" : "#E2E8F0"}
                    boxShadow={
                      activeSpeaking
                        ? isMini
                          ? "0 0 0 2px rgba(20, 145, 145, 0.22)"
                          : "0 0 0 4px rgba(20, 145, 145, 0.16), 0 10px 25px rgba(15, 23, 42, 0.06)"
                        : "0 2px 10px rgba(15, 23, 42, 0.04)"
                    }
                    position="relative"
                    transition="all 0.2s ease"
                    display="flex"
                    flexDirection="column"
                    alignItems="center"
                    justifyContent="center"
                    minH={
                      isMini
                        ? { base: "82px", sm: "92px" }
                        : isCompact
                        ? { base: "112px", sm: "128px" }
                        : isMedium
                        ? { base: "145px", sm: "170px" }
                        : { base: "190px", sm: "230px" }
                    }
                    minW="0"
                  >
                    {/* Top-right Mic Indicator */}
                    <Flex
                      position="absolute"
                      top={isMini ? "6px" : isCompact ? "10px" : "16px"}
                      right={isMini ? "6px" : isCompact ? "10px" : "16px"}
                      w={isMini ? "20px" : isCompact ? "26px" : "34px"}
                      h={isMini ? "20px" : isCompact ? "26px" : "34px"}
                      borderRadius="full"
                      bg={p.isMuted ? "#FEF2F2" : "#ECFDF5"}
                      color={p.isMuted ? "#DC2626" : "#059669"}
                      align="center"
                      justify="center"
                    >
                      {p.isMuted ? (
                        <MicOffIcon size={isMini ? 11 : isCompact ? 13 : 16} />
                      ) : (
                        <MicIcon size={isMini ? 11 : isCompact ? 13 : 16} />
                      )}
                    </Flex>

                    {/* Avatar Circle with Speaking Ring */}
                    <Flex
                      w={
                        isMini
                          ? { base: "32px", sm: "38px" }
                          : isCompact
                          ? { base: "44px", sm: "50px" }
                          : isMedium
                          ? { base: "56px", sm: "64px" }
                          : { base: "76px", sm: "88px" }
                      }
                      h={
                        isMini
                          ? { base: "32px", sm: "38px" }
                          : isCompact
                          ? { base: "44px", sm: "50px" }
                          : isMedium
                          ? { base: "56px", sm: "64px" }
                          : { base: "76px", sm: "88px" }
                      }
                      borderRadius="full"
                      bg={
                        p.role === "host"
                          ? "linear-gradient(135deg, #051B64 0%, #0A2E9C 100%)"
                          : "linear-gradient(135deg, #0F766E 0%, #149191 100%)"
                      }
                      color="#FFFFFF"
                      align="center"
                      justify="center"
                      fontSize={
                        isMini
                          ? "11px"
                          : isCompact
                          ? "15px"
                          : isMedium
                          ? "18px"
                          : { base: "24px", sm: "28px" }
                      }
                      fontWeight="900"
                      mb={isMini ? "1.5" : isCompact ? "2" : "4"}
                      boxShadow={
                        activeSpeaking
                          ? isMini
                            ? "0 0 0 3px rgba(20, 145, 145, 0.25)"
                            : "0 0 0 6px rgba(20, 145, 145, 0.22)"
                          : "none"
                      }
                      transition="box-shadow 0.2s ease"
                    >
                      {getInitials(p.displayName)}
                    </Flex>

                    {/* Name & Role */}
                    <HStack gap="1" justify="center" mb={isMini ? "0" : "1"} maxW="100%" px="1">
                      <Text
                        fontSize={isMini ? "10.5px" : isCompact ? "12px" : isMedium ? "14px" : "16px"}
                        fontWeight="800"
                        color="#0F172A"
                        truncate
                      >
                        {p.displayName} {isSelf && !isMini ? "(You)" : ""}
                      </Text>
                      {p.role === "host" && <CrownIcon size={isMini ? 10 : 15} color="#F59E0B" />}
                    </HStack>

                    {!isMini && (
                      <Text
                        fontSize={isCompact ? "10.5px" : "12px"}
                        fontWeight="700"
                        color={p.isMuted ? "#94A3B8" : activeSpeaking ? "#0F766E" : "#64748B"}
                        truncate
                        maxW="100%"
                      >
                        {p.isMuted
                          ? "Muted"
                          : activeSpeaking
                          ? "Speaking..."
                          : p.role === "host"
                          ? "Host"
                          : "Connected"}
                      </Text>
                    )}
                  </Box>
                )
              })}
            </SimpleGrid>

            {overflowListenersCount > 0 && (
              <Box
                mt="5"
                bg="#FFFFFF"
                border="1px solid #E2E8F0"
                borderRadius="16px"
                p="4"
                textAlign="center"
              >
                <Text fontSize="13.5px" fontWeight="700" color="#051B64">
                  + {overflowListenersCount.toLocaleString()} additional listening participants
                </Text>
                <Text fontSize="12px" color="#64748B" mt="0.5">
                  Open the Participants panel to search or manage anyone in the audience.
                </Text>
              </Box>
            )}
          </Box>
        </Box>

        {/* Side Participants & Host Control Panel */}
        <ParticipantList
          isOpen={isPanelOpen}
          isHost={isHost}
          participants={liveParticipants}
          waitingGuests={waitingGuests}
          onClose={() => setIsPanelOpen(false)}
          onAdmitGuest={handleAdmitGuest}
          onDeclineGuest={handleDeclineGuest}
          onToggleParticipantMute={handleToggleParticipantMute}
          onMuteAllGuests={handleMuteAllGuests}
          onRemoveParticipant={handleRemoveParticipant}
        />
      </Flex>

      {/* Bottom Sticky Control Bar */}
      <MeetingControls
        isMuted={isMuted}
        isHost={isHost}
        participantCount={participants.length}
        waitingCount={waitingGuests.length}
        isPanelOpen={isPanelOpen}
        copiedInvite={copiedInvite}
        onToggleMute={handleToggleSelfMute}
        onTogglePanel={() => setIsPanelOpen((o) => !o)}
        onCopyInvite={handleCopyInvite}
        onLeaveOrEndClick={() => {
          if (isHost) {
            setShowHostLeaveModal(true)
          } else {
            handleFinishCall(false)
          }
        }}
      />

      {/* Host Leave vs End Meeting Confirmation Modal */}
      {showHostLeaveModal && (
        <Flex
          position="fixed"
          inset="0"
          bg="rgba(15, 23, 42, 0.55)"
          backdropFilter="blur(4px)"
          zIndex={60}
          align="center"
          justify="center"
          p="4"
        >
          <Box
            bg="#FFFFFF"
            borderRadius="20px"
            p="6"
            maxW="400px"
            w="100%"
            boxShadow="0 20px 40px rgba(15, 23, 42, 0.2)"
          >
            <Heading as="h3" fontSize="18px" fontWeight="800" color="#0F172A" mb="2">
              Leave or End Meeting?
            </Heading>
            <Text fontSize="13.5px" color="#64748B" mb="5" lineHeight="1.5">
              Ending the meeting will disconnect all participants immediately. Leaving keeps the room
              open for remaining attendees.
            </Text>

            <VStack align="stretch" gap="2.5">
              <Button
                w="100%"
                h="44px"
                bg="#DC2626"
                color="white"
                borderRadius="12px"
                fontWeight="700"
                onClick={() => handleFinishCall(true)}
                _hover={{ bg: "#B91C1C" }}
              >
                End Meeting for Everyone
              </Button>
              <Button
                w="100%"
                h="44px"
                bg="#051B64"
                color="white"
                borderRadius="12px"
                fontWeight="700"
                onClick={() => handleFinishCall(false)}
                _hover={{ bg: "#0A257F" }}
              >
                Just Leave Meeting
              </Button>
              <Button
                w="100%"
                h="40px"
                variant="ghost"
                color="#475569"
                borderRadius="12px"
                fontWeight="600"
                onClick={() => setShowHostLeaveModal(false)}
              >
                Cancel
              </Button>
            </VStack>
          </Box>
        </Flex>
      )}
    </Flex>
  )
}
