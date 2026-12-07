"use client"

import React, { useState, useEffect, useRef } from "react"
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
  MicOffIcon,
  Volume2Icon,
  ShieldCheckIcon,
  LockIcon,
  ArrowRightIcon,
  CheckCircleIcon,
} from "@/components/icons"
import { MeetHeader } from "./MeetHeader"
import { ACCESS_MODE_META, MeetingAccessMode, extractRoomIdFromInput } from "./types"

interface MeetingLobbyProps {
  initialRoomId?: string
  meetingTitle?: string
  accessMode?: MeetingAccessMode
  requireHostApproval?: boolean
  isHost?: boolean
  defaultDisplayName?: string
  externalWaitingStatus?: "waiting" | "declined" | null
  joining?: boolean
  externalError?: string | null
  onCancelWaiting?: () => void
  onEnterRoom?: (payload: {
    roomId: string
    displayName: string
    joinMuted: boolean
    selectedMicId: string
  }) => void
}

export function MeetingLobby({
  initialRoomId = "",
  meetingTitle,
  accessMode = "everyone",
  requireHostApproval = false,
  isHost = false,
  defaultDisplayName = "",
  externalWaitingStatus = null,
  joining = false,
  externalError = null,
  onCancelWaiting,
  onEnterRoom,
}: MeetingLobbyProps) {
  const router = useRouter()
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomId)
  const [displayName, setDisplayName] = useState(defaultDisplayName)
  const [joinMuted, setJoinMuted] = useState(false)

  // Microphone permission & Web Audio tester state
  const [micPermission, setMicPermission] = useState<"prompt" | "granted" | "denied">("prompt")
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedMicId, setSelectedMicId] = useState<string>("")
  const [audioLevel, setAudioLevel] = useState<number>(0)
  const [micError, setMicError] = useState<string | null>(null)
  const [waitingForApproval, setWaitingForApproval] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)

  const stopAudioMonitor = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
  }

  const startMicCheck = async (deviceId?: string) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Your browser does not support microphone access.")
      return
    }

    stopAudioMonitor()
    setMicError(null)

    try {
      const constraints: MediaStreamConstraints = {
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
        video: false,
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      setMicPermission("granted")

      const allDevices = await navigator.mediaDevices.enumerateDevices()
      const audioInputs = allDevices.filter((d) => d.kind === "audioinput")
      setMicDevices(audioInputs)
      if (!deviceId && audioInputs[0]?.deviceId) {
        setSelectedMicId(audioInputs[0].deviceId)
      }

      // Live audio level meter using Web Audio API
      const AudioContextCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AudioContextCtor) {
        const ctx = new AudioContextCtor()
        audioCtxRef.current = ctx
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)

        const dataArray = new Uint8Array(analyser.frequencyBinCount)
        const tick = () => {
          analyser.getByteFrequencyData(dataArray)
          let sum = 0
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i]
          const avg = sum / dataArray.length
          setAudioLevel(Math.min(100, Math.round((avg / 64) * 100)))
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      }
    } catch (err: any) {
      setMicPermission("denied")
      setMicError(
        err?.name === "NotAllowedError"
          ? "Microphone permission was denied. Please allow microphone access in your browser settings."
          : "Could not access a microphone. Check that a mic is connected."
      )
    }
  }

  useEffect(() => {
    if (defaultDisplayName) {
      setDisplayName(defaultDisplayName)
    }
  }, [defaultDisplayName])

  useEffect(() => {
    return () => stopAudioMonitor()
  }, [])

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const resolvedRoomId = initialRoomId || extractRoomIdFromInput(roomCodeInput)

    if (!resolvedRoomId || resolvedRoomId.length < 4) {
      setFormError("Please enter a valid meeting code or invitation link.")
      return
    }
    if (!displayName.trim()) {
      setFormError("Please enter your display name so participants know who you are.")
      return
    }

    setFormError(null)
    stopAudioMonitor()

    // Standalone /meet/join navigates to the room URL with pre-checked preferences
    if (!onEnterRoom) {
      const params = new URLSearchParams({
        name: displayName.trim(),
        muted: joinMuted ? "1" : "0",
      })
      router.push(`/meet/room/${encodeURIComponent(resolvedRoomId)}?${params.toString()}`)
      return
    }

    onEnterRoom({
      roomId: resolvedRoomId,
      displayName: displayName.trim(),
      joinMuted,
      selectedMicId,
    })
  }

  return (
    <Box minH="100vh" bg="#F8FAFC" color="#0F172A">
      <MeetHeader backHref="/meet" backLabel="Meet Dashboard" />

      <Container maxW="640px" mx="auto" px={{ base: "4", sm: "6" }} py={{ base: "8", md: "12" }}>
        <Box
          bg="#FFFFFF"
          borderRadius="24px"
          border="1px solid #E2E8F0"
          boxShadow="0 12px 32px rgba(15, 23, 42, 0.06)"
          p={{ base: "6", sm: "8" }}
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

          {externalWaitingStatus === "declined" ? (
            <VStack py="8" gap="4" textAlign="center">
              <Badge bg="#FEF2F2" color="#DC2626" px="3" py="1" borderRadius="full" fontSize="11px" fontWeight="800">
                REQUEST DECLINED
              </Badge>
              <Heading as="h2" fontSize="22px" fontWeight="800" color="#0F172A">
                Unable to Join This Meeting
              </Heading>
              <Text fontSize="14px" color="#64748B" maxW="420px" lineHeight="1.6">
                The meeting host declined your entry request. Please check with the organizer if you believe this was a mistake.
              </Text>
              <Link href="/meet">
                <Button bg="#051B64" color="white" px="5" h="42px" borderRadius="xl" fontWeight="700">
                  Return to Meet Dashboard
                </Button>
              </Link>
            </VStack>
          ) : externalWaitingStatus === "waiting" || waitingForApproval ? (
            <VStack py="8" gap="4" textAlign="center">
              <Flex
                w="64px"
                h="64px"
                borderRadius="full"
                bg="#F0FDFA"
                border="2px solid #99F6E4"
                align="center"
                justify="center"
              >
                <Spinner size="md" color="#149191" />
              </Flex>

              <Badge bg="#ECFDF5" color="#047857" px="3" py="1" borderRadius="full" fontSize="11px" fontWeight="800">
                WAITING ROOM
              </Badge>

              <Heading as="h2" fontSize="22px" fontWeight="800" color="#0F172A">
                Asking Host to Admit You...
              </Heading>

              <Text fontSize="14px" color="#64748B" maxW="420px" lineHeight="1.6">
                You are requesting to join as <strong style={{ color: "#0F172A" }}>{displayName}</strong>.
                You&apos;ll enter the voice meeting automatically as soon as the host admits you.
              </Text>

              <HStack gap="3" pt="3" wrap="wrap" justify="center">
                <Button
                  size="sm"
                  variant="outline"
                  borderColor="#CBD5E1"
                  color="#475569"
                  px="4"
                  h="40px"
                  borderRadius="xl"
                  onClick={() => {
                    setWaitingForApproval(false)
                    onCancelWaiting?.()
                  }}
                >
                  Cancel Request
                </Button>
              </HStack>
            </VStack>
          ) : (
            <form onSubmit={handleJoinSubmit}>
              <VStack align="stretch" gap="5">
                {/* Header */}
                <Box>
                  <HStack gap="2" mb="2" wrap="wrap">
                    <Badge bg="#EFF6FF" color="#051B64" px="2.5" py="0.5" borderRadius="full" fontSize="11px" fontWeight="800">
                      PRE-CALL AUDIO LOBBY
                    </Badge>
                    <Badge
                      bg={ACCESS_MODE_META[accessMode].bg}
                      color={ACCESS_MODE_META[accessMode].color}
                      border={`1px solid ${ACCESS_MODE_META[accessMode].border}`}
                      px="2.5"
                      py="0.5"
                      borderRadius="full"
                      fontSize="11px"
                      fontWeight="800"
                    >
                      {ACCESS_MODE_META[accessMode].shortLabel}
                    </Badge>
                    {initialRoomId && (
                      <Badge bg="#F1F5F9" color="#475569" px="2.5" py="0.5" borderRadius="full" fontSize="11px" fontFamily="monospace">
                        {initialRoomId}
                      </Badge>
                    )}
                  </HStack>

                  <Heading as="h1" fontSize={{ base: "22px", sm: "26px" }} fontWeight="900" color="#0F172A">
                    {meetingTitle || "Ready to Join Voice Meeting?"}
                  </Heading>
                  <Text fontSize="13.5px" color="#64748B" mt="1">
                    Check your microphone and choose how you want to enter the room.
                  </Text>
                </Box>

                {/* Room Code input only when accessed directly via /meet/join without roomId */}
                {!initialRoomId && (
                  <Box>
                    <Text as="label" fontSize="13px" fontWeight="700" color="#334155" mb="1.5" display="block">
                      Meeting Code or Invite Link *
                    </Text>
                    <Input
                      required
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value)}
                      placeholder="e.g. imp-7k4m-9p2q"
                      h="46px"
                      px="4"
                      fontSize="14px"
                      borderColor="#CBD5E1"
                      borderRadius="12px"
                    />
                  </Box>
                )}

                {/* Display Name */}
                <Box>
                  <Text as="label" fontSize="13px" fontWeight="700" color="#334155" mb="1.5" display="block">
                    Your Display Name *
                  </Text>
                  <Input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your full name (e.g. Amina Bello)"
                    h="46px"
                    px="4"
                    fontSize="14px"
                    borderColor="#CBD5E1"
                    borderRadius="12px"
                  />
                </Box>

                {/* Microphone Permission & Audio Level Tester */}
                <Box bg="#F8FAFC" border="1px solid #E2E8F0" borderRadius="16px" p="4">
                  <Flex justify="space-between" align="center" mb="3" wrap="wrap" gap="2">
                    <HStack gap="2">
                      <Volume2Icon size={17} color="#051B64" />
                      <Text fontSize="13.5px" fontWeight="800" color="#0F172A">
                        Microphone Check
                      </Text>
                    </HStack>

                    {micPermission === "granted" ? (
                      <HStack gap="1" color="#059669" fontSize="12px" fontWeight="700">
                        <CheckCircleIcon size={14} color="#059669" />
                        <Text>Mic Active</Text>
                      </HStack>
                    ) : (
                      <Button
                        type="button"
                        size="xs"
                        bg="#051B64"
                        color="white"
                        px="3"
                        h="30px"
                        borderRadius="lg"
                        fontWeight="700"
                        onClick={() => startMicCheck()}
                      >
                        Test Microphone
                      </Button>
                    )}
                  </Flex>

                  {/* Device Selector */}
                  {micDevices.length > 0 && (
                    <Box mb="3">
                      <select
                        value={selectedMicId}
                        onChange={(e) => {
                          setSelectedMicId(e.target.value)
                          startMicCheck(e.target.value)
                        }}
                        style={{
                          width: "100%",
                          padding: "9px 12px",
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "#0F172A",
                          backgroundColor: "#FFFFFF",
                          border: "1px solid #CBD5E1",
                          borderRadius: "10px",
                        }}
                      >
                        {micDevices.map((device, i) => (
                          <option key={device.deviceId || i} value={device.deviceId}>
                            {device.label || `Microphone ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    </Box>
                  )}

                  {/* Live Level Meter Bar */}
                  <Box>
                    <Flex justify="space-between" fontSize="11px" color="#64748B" mb="1">
                      <Text>
                        {micPermission === "granted"
                          ? "Speak to verify your audio input level"
                          : "Click Test Microphone to grant mic permission"}
                      </Text>
                      <Text fontWeight="700">{micPermission === "granted" ? `${audioLevel}%` : "—"}</Text>
                    </Flex>
                    <Box h="8px" w="100%" bg="#E2E8F0" borderRadius="full" overflow="hidden">
                      <Box
                        h="100%"
                        w={`${micPermission === "granted" ? Math.max(6, audioLevel) : 0}%`}
                        bg={audioLevel > 65 ? "#10B981" : "#149191"}
                        borderRadius="full"
                        transition="width 0.1s ease"
                      />
                    </Box>
                  </Box>

                  {micError && (
                    <Text fontSize="12px" color="#DC2626" fontWeight="600" mt="2.5">
                      {micError}
                    </Text>
                  )}
                </Box>

                {/* Join Muted Toggle */}
                <Flex
                  as="label"
                  align="center"
                  justify="space-between"
                  p="3.5"
                  borderRadius="12px"
                  border="1px solid #E2E8F0"
                  cursor="pointer"
                  bg={joinMuted ? "#F8FAFC" : "#FFFFFF"}
                >
                  <HStack gap="2.5">
                    {joinMuted ? <MicOffIcon size={18} color="#DC2626" /> : <MicIcon size={18} color="#059669" />}
                    <Box>
                      <Text fontSize="13.5px" fontWeight="700" color="#0F172A">
                        Join with microphone muted
                      </Text>
                      <Text fontSize="12px" color="#64748B">
                        You can unmute yourself anytime once inside
                      </Text>
                    </Box>
                  </HStack>
                  <input
                    type="checkbox"
                    checked={joinMuted}
                    onChange={(e) => setJoinMuted(e.target.checked)}
                    style={{ width: "18px", height: "18px", accentColor: "#051B64", cursor: "pointer" }}
                  />
                </Flex>

                {/* Waiting Room Security Notice */}
                <HStack
                  gap="2"
                  bg={requireHostApproval && !isHost ? "#F0FDFA" : "#F8FAFC"}
                  border="1px solid"
                  borderColor={requireHostApproval && !isHost ? "#CCFBF1" : "#E2E8F0"}
                  p="3"
                  borderRadius="12px"
                  fontSize="12px"
                  color="#334155"
                >
                  {requireHostApproval && !isHost ? (
                    <LockIcon size={15} color="#0F766E" />
                  ) : (
                    <ShieldCheckIcon size={15} color="#059669" />
                  )}
                  <Text>
                    {isHost
                      ? "You are joining as the Meeting Host with full room controls."
                      : requireHostApproval
                      ? "Waiting room enabled: the host will admit you once you request to join."
                      : accessMode === "everyone"
                      ? "Open link access: you will enter the voice room directly."
                      : "Access verified: you will enter the voice room directly."}
                  </Text>
                </HStack>

                {(formError || externalError) && (
                  <Text fontSize="13px" color="#DC2626" fontWeight="600">
                    {formError || externalError}
                  </Text>
                )}

                <Button
                  type="submit"
                  disabled={joining}
                  w="100%"
                  h="50px"
                  bg="#051B64"
                  color="white"
                  borderRadius="14px"
                  fontSize="15px"
                  fontWeight="800"
                  _hover={{ bg: "#0A257F" }}
                >
                  <HStack gap="2">
                    <Text>
                      {joining
                        ? "Connecting..."
                        : isHost
                        ? "Enter Voice Room as Host"
                        : requireHostApproval
                        ? "Request to Join Meeting"
                        : "Join Voice Meeting"}
                    </Text>
                    <ArrowRightIcon size={16} />
                  </HStack>
                </Button>

                <Box textAlign="center">
                  <Link href="/meet">
                    <Text fontSize="12.5px" color="#64748B" _hover={{ color: "#051B64" }}>
                      Return to I-IMPACT Meet Dashboard
                    </Text>
                  </Link>
                </Box>
              </VStack>
            </form>
          )}
        </Box>
      </Container>
    </Box>
  )
}
