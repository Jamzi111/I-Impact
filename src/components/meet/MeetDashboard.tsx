"use client"

import React, { useState, useEffect } from "react"
import {
  Box,
  Flex,
  Heading,
  Text,
  HStack,
  VStack,
  SimpleGrid,
  Button,
  Input,
  Badge,
} from "@chakra-ui/react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  HomeIcon,
  CalendarIcon,
  ClockIcon,
  LinkIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  UsersIcon,
  MenuIcon,
  CloseIcon,
  Volume2Icon,
  LockIcon,
  CheckCircleIcon,
} from "@/components/icons"
import { MeetRoomSummary, extractRoomIdFromInput } from "./types"
import { MicTestModal } from "./MicTestModal"

type MeetTab = "home" | "upcoming" | "previous"

export function MeetDashboard() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<MeetTab>("home")
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isMicTestOpen, setIsMicTestOpen] = useState(false)
  const [joinInput, setJoinInput] = useState("")
  const [joinError, setJoinError] = useState<string | null>(null)

  const [upcomingMeetings, setUpcomingMeetings] = useState<MeetRoomSummary[]>([])
  const [previousMeetings, setPreviousMeetings] = useState<MeetRoomSummary[]>([])

  useEffect(() => {
    let active = true
    fetch("/api/meet")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return
        setUpcomingMeetings(data.upcoming || [])
        setPreviousMeetings(data.previous || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const roomId = extractRoomIdFromInput(joinInput)
    if (!roomId || roomId.length < 4) {
      setJoinError("Enter a valid meeting code (e.g. imp-7k4m-9p2q) or paste an invitation link.")
      return
    }
    setJoinError(null)
    router.push(`/meet/room/${encodeURIComponent(roomId)}`)
  }

  const navItems: { id: MeetTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "home", label: "Home", icon: <HomeIcon size={18} /> },
    { id: "upcoming", label: "Upcoming Meetings", icon: <CalendarIcon size={18} />, count: upcomingMeetings.length },
    { id: "previous", label: "Previous Meetings", icon: <ClockIcon size={18} />, count: previousMeetings.length },
  ]

  const SidebarContent = (
    <Flex
      direction="column"
      h="100%"
      w="264px"
      bg="#FFFFFF"
      borderRight="1px solid #E2E8F0"
      justify="space-between"
    >
      <Box>
        {/* Top-Left Corner Logo + Refined Meet Brand */}
        <Flex px="5" py="5" align="center" justify="space-between" borderBottom="1px solid #F1F5F9">
          <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
            <Image
              src="/iimpact-logo2.png"
              alt="I-IMPACT"
              width={110}
              height={30}
              style={{ height: "25px", width: "auto", objectFit: "contain" }}
              priority
            />
            <Box w="1px" h="18px" bg="#CBD5E1" />
            <Text fontSize="15px" fontWeight="800" color="#051B64" letterSpacing="-0.01em">
              Meet
            </Text>
          </Link>

          <Button
            display={{ base: "inline-flex", lg: "none" }}
            size="xs"
            variant="ghost"
            p="1"
            h="28px"
            w="28px"
            minW="auto"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-label="Close menu"
          >
            <CloseIcon size={16} color="#475569" />
          </Button>
        </Flex>

        {/* Navigation Links */}
        <VStack align="stretch" gap="1.5" p="4">
          <Text fontSize="11px" fontWeight="700" color="#94A3B8" textTransform="uppercase" letterSpacing="0.06em" px="3" mb="1">
            Workspace
          </Text>

          {navItems.map((item) => {
            const isActive = activeTab === item.id
            return (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                justifyContent="space-between"
                w="100%"
                h="44px"
                px="3.5"
                borderRadius="12px"
                bg={isActive ? "rgba(5, 27, 100, 0.07)" : "transparent"}
                color={isActive ? "#051B64" : "#475569"}
                fontWeight={isActive ? "800" : "600"}
                fontSize="13.5px"
                _hover={{ bg: isActive ? "rgba(5, 27, 100, 0.09)" : "#F8FAFC", color: "#051B64" }}
                onClick={() => {
                  setActiveTab(item.id)
                  setIsMobileSidebarOpen(false)
                }}
              >
                <HStack gap="3">
                  <Box color={isActive ? "#149191" : "#64748B"}>{item.icon}</Box>
                  <Text>{item.label}</Text>
                </HStack>

                {typeof item.count === "number" && item.count > 0 && (
                  <Badge
                    bg={isActive ? "#051B64" : "#F1F5F9"}
                    color={isActive ? "#FFFFFF" : "#64748B"}
                    borderRadius="full"
                    px="2"
                    py="0.5"
                    fontSize="10.5px"
                    fontWeight="700"
                  >
                    {item.count}
                  </Badge>
                )}
              </Button>
            )
          })}
        </VStack>
      </Box>

      {/* Sidebar Footer: Pre-call Check Modal + Return to Main Website */}
      <Box p="4" borderTop="1px solid #F1F5F9">
        <VStack align="stretch" gap="2">
          <Button
            type="button"
            w="100%"
            h="40px"
            bg="#F0FDFA"
            color="#0F766E"
            border="1px solid #CCFBF1"
            borderRadius="10px"
            fontSize="12.5px"
            fontWeight="700"
            _hover={{ bg: "#CCFBF1" }}
            onClick={() => {
              setIsMobileSidebarOpen(false)
              setIsMicTestOpen(true)
            }}
          >
            <HStack gap="2">
              <Volume2Icon size={15} />
              <Text>Test Microphone</Text>
            </HStack>
          </Button>

          <Link href="/" style={{ width: "100%" }}>
            <Button
              w="100%"
              h="38px"
              variant="ghost"
              color="#64748B"
              borderRadius="10px"
              fontSize="12.5px"
              fontWeight="600"
              _hover={{ bg: "#F8FAFC", color: "#051B64" }}
            >
              <HStack gap="1.5">
                <ArrowLeftIcon size={14} />
                <Text>Return to I-IMPACT</Text>
              </HStack>
            </Button>
          </Link>
        </VStack>
      </Box>
    </Flex>
  )

  return (
    <Box minH="100vh" bg="#F8FAFC" color="#0F172A">
      {/* Desktop Fixed Sidebar */}
      <Box display={{ base: "none", lg: "block" }} position="fixed" top="0" left="0" bottom="0" zIndex={40}>
        {SidebarContent}
      </Box>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {isMobileSidebarOpen && (
        <Box display={{ base: "block", lg: "none" }} position="fixed" inset="0" zIndex={60}>
          <Box
            position="absolute"
            inset="0"
            bg="rgba(15, 23, 42, 0.45)"
            backdropFilter="blur(3px)"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <Box position="absolute" top="0" left="0" bottom="0" zIndex={61}>
            {SidebarContent}
          </Box>
        </Box>
      )}

      {/* Main Content Area */}
      <Box ml={{ base: "0", lg: "264px" }} minH="100vh" display="flex" flexDirection="column">
        {/* Mobile Top Header */}
        <Box
          display={{ base: "block", lg: "none" }}
          bg="#FFFFFF"
          borderBottom="1px solid #E2E8F0"
          px="4"
          py="3"
          position="sticky"
          top="0"
          zIndex={30}
        >
          <Flex align="center" justify="space-between">
            <HStack gap="3">
              <Button
                size="sm"
                variant="ghost"
                p="1.5"
                h="36px"
                w="36px"
                minW="auto"
                borderRadius="lg"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-label="Open navigation"
              >
                <MenuIcon size={20} color="#051B64" />
              </Button>

              <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <Image
                  src="/iimpact-logo2.png"
                  alt="I-IMPACT"
                  width={102}
                  height={28}
                  style={{ height: "23px", width: "auto", objectFit: "contain" }}
                />
                <Box w="1px" h="16px" bg="#CBD5E1" />
                <Text fontSize="14px" fontWeight="800" color="#051B64">
                  Meet
                </Text>
              </Link>
            </HStack>

            <Link href="/">
              <Text fontSize="12.5px" fontWeight="600" color="#64748B">
                Home Site
              </Text>
            </Link>
          </Flex>
        </Box>

        {/* Workspace Container */}
        <Box flex="1" p={{ base: "5", sm: "8", lg: "10" }} maxW="1040px" w="100%" mx="auto">
          {/* ================= TAB 1: HOME ================= */}
          {activeTab === "home" && (
            <VStack align="stretch" gap="7">
              <Box>
                <Heading as="h1" fontSize={{ base: "24px", sm: "28px" }} fontWeight="900" color="#0F172A" mb="1.5">
                  I-IMPACT Meet
                </Heading>
                <Text fontSize={{ base: "14px", sm: "15px" }} color="#64748B">
                  Join a mentoring session, team discussion, or community voice meeting directly in your browser.
                </Text>
              </Box>

              {/* Join Meeting Card */}
              <Box
                bg="#FFFFFF"
                borderRadius="22px"
                border="1px solid #E2E8F0"
                boxShadow="0 8px 24px -6px rgba(15, 23, 42, 0.05)"
                p={{ base: "5", sm: "8" }}
              >
                <HStack gap="3" mb="4">
                  <Flex
                    w="44px"
                    h="44px"
                    borderRadius="12px"
                    bg="rgba(20, 145, 145, 0.12)"
                    align="center"
                    justify="center"
                    flexShrink={0}
                  >
                    <LinkIcon size={20} color="#149191" />
                  </Flex>
                  <Box>
                    <Heading as="h2" fontSize="18px" fontWeight="800" color="#0F172A">
                      Join a Meeting
                    </Heading>
                    <Text fontSize="13px" color="#64748B">
                      Paste your invitation link or enter the room code provided by your host.
                    </Text>
                  </Box>
                </HStack>

                <form onSubmit={handleJoinSubmit}>
                  <Flex direction={{ base: "column", sm: "row" }} gap="3">
                    <Input
                      value={joinInput}
                      onChange={(e) => {
                        setJoinInput(e.target.value)
                        if (joinError) setJoinError(null)
                      }}
                      placeholder="Enter meeting code (e.g. imp-7k4m-9p2q) or link"
                      h="48px"
                      px="4"
                      bg="#F8FAFC"
                      borderColor="#CBD5E1"
                      borderRadius="12px"
                      fontSize="14px"
                      _focus={{ borderColor: "#051B64", bg: "#FFFFFF" }}
                    />
                    <Button
                      type="submit"
                      h="48px"
                      px="7"
                      bg="#051B64"
                      color="#FFFFFF"
                      borderRadius="12px"
                      fontSize="14px"
                      fontWeight="700"
                      flexShrink={0}
                      _hover={{ bg: "#0A257F" }}
                    >
                      <HStack gap="2">
                        <Text>Join Meeting</Text>
                        <ArrowRightIcon size={15} />
                      </HStack>
                    </Button>
                  </Flex>

                  {joinError && (
                    <Text fontSize="12.5px" color="#DC2626" fontWeight="600" mt="2.5">
                      {joinError}
                    </Text>
                  )}
                </form>

                <Flex
                  mt="5"
                  pt="4"
                  borderTop="1px solid #F1F5F9"
                  justify="space-between"
                  align="center"
                  wrap="wrap"
                  gap="3"
                >
                  <HStack gap="2" fontSize="12.5px" color="#64748B">
                    <LockIcon size={14} color="#149191" />
                    <Text>No account needed · Guests enter with display name &amp; host admission</Text>
                  </HStack>

                  <Button
                    type="button"
                    variant="plain"
                    h="auto"
                    p="0"
                    fontSize="12.5px"
                    fontWeight="700"
                    color="#051B64"
                    _hover={{ textDecoration: "underline" }}
                    onClick={() => setIsMicTestOpen(true)}
                  >
                    Test Microphone First →
                  </Button>
                </Flex>
              </Box>
            </VStack>
          )}

          {/* ================= TAB 2: UPCOMING MEETINGS ================= */}
          {activeTab === "upcoming" && (
            <VStack align="stretch" gap="6">
              <Box>
                <Heading as="h1" fontSize={{ base: "22px", sm: "26px" }} fontWeight="900" color="#0F172A" mb="1">
                  Upcoming Meetings
                </Heading>
                <Text fontSize="14px" color="#64748B">
                  Live and scheduled voice meetings organized by I-IMPACT staff.
                </Text>
              </Box>

              {upcomingMeetings.length === 0 ? (
                <Box bg="#FFFFFF" borderRadius="18px" border="1px dashed #CBD5E1" p="10" textAlign="center">
                  <Flex w="48px" h="48px" borderRadius="full" bg="#F1F5F9" align="center" justify="center" mx="auto" mb="3">
                    <CalendarIcon size={22} color="#64748B" />
                  </Flex>
                  <Heading as="h3" fontSize="16px" fontWeight="800" color="#0F172A" mb="1">
                    No Upcoming Meetings Yet
                  </Heading>
                  <Text fontSize="13.5px" color="#64748B" maxW="420px" mx="auto" mb="4">
                    Scheduled community sessions will appear here. If you received an invitation link or room code, enter it on the Home tab.
                  </Text>
                  <Button
                    size="sm"
                    bg="#051B64"
                    color="white"
                    px="4"
                    h="36px"
                    borderRadius="lg"
                    fontWeight="700"
                    onClick={() => setActiveTab("home")}
                  >
                    Go to Join Meeting
                  </Button>
                </Box>
              ) : (
                <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
                  {upcomingMeetings.map((meeting) => (
                    <MeetingCard key={meeting.roomId} meeting={meeting} />
                  ))}
                </SimpleGrid>
              )}
            </VStack>
          )}

          {/* ================= TAB 3: PREVIOUS MEETINGS ================= */}
          {activeTab === "previous" && (
            <VStack align="stretch" gap="6">
              <Box>
                <Heading as="h1" fontSize={{ base: "22px", sm: "26px" }} fontWeight="900" color="#0F172A" mb="1">
                  Previous Meetings
                </Heading>
                <Text fontSize="14px" color="#64748B">
                  Completed voice sessions and attendance summaries.
                </Text>
              </Box>

              {previousMeetings.length === 0 ? (
                <Box bg="#FFFFFF" borderRadius="18px" border="1px dashed #CBD5E1" p="10" textAlign="center">
                  <Flex w="48px" h="48px" borderRadius="full" bg="#F1F5F9" align="center" justify="center" mx="auto" mb="3">
                    <ClockIcon size={22} color="#64748B" />
                  </Flex>
                  <Heading as="h3" fontSize="16px" fontWeight="800" color="#0F172A" mb="1">
                    No Previous Meetings Recorded
                  </Heading>
                  <Text fontSize="13.5px" color="#64748B" maxW="400px" mx="auto">
                    Completed I-IMPACT voice meetings will appear here once sessions conclude.
                  </Text>
                </Box>
              ) : (
                <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
                  {previousMeetings.map((meeting) => (
                    <MeetingCard key={meeting.roomId} meeting={meeting} />
                  ))}
                </SimpleGrid>
              )}
            </VStack>
          )}
        </Box>
      </Box>

      {/* Dedicated Centered Microphone Test Modal */}
      <MicTestModal isOpen={isMicTestOpen} onClose={() => setIsMicTestOpen(false)} />
    </Box>
  )
}

function MeetingCard({ meeting }: { meeting: MeetRoomSummary }) {
  const isEnded = meeting.status === "ended"
  const isLive = meeting.status === "active"

  return (
    <Box
      bg="#FFFFFF"
      borderRadius="18px"
      border="1px solid #E2E8F0"
      p="5"
      display="flex"
      flexDirection="column"
      justifyContent="space-between"
      gap="4"
    >
      <Box>
        <HStack justify="space-between" align="center" mb="2" wrap="wrap" gap="2">
          <Badge
            bg={isLive ? "#ECFDF5" : isEnded ? "#F1F5F9" : "#EFF6FF"}
            color={isLive ? "#047857" : isEnded ? "#475569" : "#1D4ED8"}
            px="2.5"
            py="0.5"
            borderRadius="full"
            fontSize="10.5px"
            fontWeight="800"
            textTransform="uppercase"
          >
            {isLive ? "● Live Now" : isEnded ? "Completed" : "Scheduled"}
          </Badge>

          <Text fontSize="11.5px" fontFamily="monospace" color="#64748B" fontWeight="600">
            {meeting.roomId}
          </Text>
        </HStack>

        <Heading as="h4" fontSize="15.5px" fontWeight="800" color="#0F172A" mb="1.5" lineHeight="1.35">
          {meeting.title}
        </Heading>

        <Text fontSize="12.5px" color="#64748B">
          Hosted by <strong style={{ color: "#334155" }}>{meeting.hostName}</strong>
        </Text>
      </Box>

      <Flex justify="space-between" align="center" pt="3" borderTop="1px solid #F1F5F9" wrap="wrap" gap="3">
        <HStack gap="3.5" fontSize="12px" color="#64748B">
          <HStack gap="1">
            <ClockIcon size={13.5} />
            <Text>{meeting.scheduledFor || meeting.createdAt}</Text>
          </HStack>
          {isEnded && meeting.durationLabel && (
            <HStack gap="1">
              <UsersIcon size={13.5} />
              <Text>
                {meeting.participantCount} · {meeting.durationLabel}
              </Text>
            </HStack>
          )}
        </HStack>

        {!isEnded ? (
          <Link href={`/meet/room/${meeting.roomId}`}>
            <Button
              size="xs"
              bg={isLive ? "#051B64" : "#149191"}
              color="white"
              px="3.5"
              h="32px"
              borderRadius="lg"
              fontWeight="700"
              _hover={{ bg: isLive ? "#0A257F" : "#0F766E" }}
            >
              Join Lobby →
            </Button>
          </Link>
        ) : (
          <HStack gap="1" fontSize="12px" color="#059669" fontWeight="700">
            <CheckCircleIcon size={14} />
            <Text>Ended</Text>
          </HStack>
        )}
      </Flex>
    </Box>
  )
}
