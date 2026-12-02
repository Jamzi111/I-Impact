"use client"

import React, { useState, useMemo } from "react"
import { Box, Flex, Heading, Text, HStack, VStack, Button, Badge, Input } from "@chakra-ui/react"
import {
  CloseIcon,
  MicIcon,
  MicOffIcon,
  UserPlusIcon,
  UserXIcon,
  CrownIcon,
  CheckIcon,
} from "@/components/icons"
import { MeetParticipant, WaitingGuest, getInitials } from "./types"

interface ParticipantListProps {
  isOpen: boolean
  isHost: boolean
  participants: MeetParticipant[]
  waitingGuests: WaitingGuest[]
  onClose: () => void
  onAdmitGuest: (guestId: string) => void
  onDeclineGuest: (guestId: string) => void
  onToggleParticipantMute: (participantId: string) => void
  onMuteAllGuests?: () => void
  onRemoveParticipant: (participantId: string) => void
}

const MAX_RENDERED_PARTICIPANTS = 60

export function ParticipantList({
  isOpen,
  isHost,
  participants,
  waitingGuests,
  onClose,
  onAdmitGuest,
  onDeclineGuest,
  onToggleParticipantMute,
  onMuteAllGuests,
  onRemoveParticipant,
}: ParticipantListProps) {
  const [search, setSearch] = useState("")
  const [showAll, setShowAll] = useState(false)

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = q
      ? participants.filter((p) => p.displayName.toLowerCase().includes(q))
      : participants
    // Sort: Host first, then active speakers/unmuted, then raised hands, then listeners
    return [...list].sort((a, b) => {
      if (a.role !== b.role) return a.role === "host" ? -1 : 1
      if (a.isSpeaking !== b.isSpeaking) return a.isSpeaking ? -1 : 1
      if (a.isMuted !== b.isMuted) return a.isMuted ? 1 : -1
      if (Boolean(a.handRaised) !== Boolean(b.handRaised)) return a.handRaised ? -1 : 1
      return 0
    })
  }, [participants, search])

  if (!isOpen) return null

  const visibleParticipants = showAll
    ? filteredParticipants
    : filteredParticipants.slice(0, MAX_RENDERED_PARTICIPANTS)
  const hiddenCount = filteredParticipants.length - visibleParticipants.length

  return (
    <Box
      position={{ base: "fixed", lg: "relative" }}
      top={{ base: "0", lg: "auto" }}
      right={{ base: "0", lg: "auto" }}
      bottom={{ base: "0", lg: "auto" }}
      w={{ base: "100%", sm: "360px", lg: "340px" }}
      h={{ base: "100vh", lg: "auto" }}
      bg="#FFFFFF"
      borderLeft="1px solid #E2E8F0"
      zIndex={50}
      display="flex"
      flexDirection="column"
      boxShadow={{ base: "-8px 0 30px rgba(15, 23, 42, 0.14)", lg: "none" }}
    >
      {/* Header */}
      <Flex
        px="5"
        py="4"
        borderBottom="1px solid #E2E8F0"
        align="center"
        justify="space-between"
      >
        <HStack gap="2">
          <Heading as="h3" fontSize="15px" fontWeight="800" color="#0F172A">
            People
          </Heading>
          <Badge bg="#F1F5F9" color="#051B64" borderRadius="full" px="2.5" py="0.5" fontSize="11px" fontWeight="800">
            {participants.length.toLocaleString()}
          </Badge>
        </HStack>

        <Button
          size="xs"
          variant="ghost"
          color="#64748B"
          p="1.5"
          h="30px"
          w="30px"
          minW="auto"
          borderRadius="lg"
          onClick={onClose}
          aria-label="Close participants panel"
        >
          <CloseIcon size={16} />
        </Button>
      </Flex>

      {/* Search & Host Bulk Controls */}
      <Box px="4" pt="3.5" pb="2" borderBottom="1px solid #F1F5F9">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search participants..."
          h="36px"
          px="3"
          fontSize="12.5px"
          bg="#F8FAFC"
          borderColor="#E2E8F0"
          borderRadius="10px"
          mb={isHost && participants.length > 1 ? "2.5" : "1"}
        />

        {isHost && participants.length > 1 && onMuteAllGuests && (
          <Button
            type="button"
            size="xs"
            w="100%"
            h="30px"
            bg="#F8FAFC"
            color="#051B64"
            border="1px solid #CBD5E1"
            borderRadius="8px"
            fontSize="11.5px"
            fontWeight="700"
            onClick={onMuteAllGuests}
            _hover={{ bg: "#EFF6FF" }}
          >
            Mute All Participants
          </Button>
        )}
      </Box>

      {/* Scrollable Body */}
      <Box flex="1" overflowY="auto" p="4">
        {/* Host-only Waiting Room Queue */}
        {isHost && waitingGuests.length > 0 && (
          <Box
            mb="5"
            bg="#F0FDFA"
            border="1px solid #99F6E4"
            borderRadius="14px"
            p="3.5"
          >
            <Flex justify="space-between" align="center" mb="3">
              <HStack gap="1.5">
                <UserPlusIcon size={15} color="#0F766E" />
                <Text fontSize="12px" fontWeight="800" color="#0F766E" textTransform="uppercase">
                  Waiting Room
                </Text>
              </HStack>
              <Badge bg="#0F766E" color="white" borderRadius="full" px="2" fontSize="10px" fontWeight="800">
                {waitingGuests.length} waiting
              </Badge>
            </Flex>

            <VStack align="stretch" gap="2.5">
              {waitingGuests.map((guest) => (
                <Flex
                  key={guest.id}
                  bg="#FFFFFF"
                  p="2.5"
                  borderRadius="10px"
                  border="1px solid #CCFBF1"
                  align="center"
                  justify="space-between"
                  gap="2"
                >
                  <Box minW="0">
                    <Text fontSize="13px" fontWeight="700" color="#0F172A" truncate>
                      {guest.displayName}
                    </Text>
                    <Text fontSize="11px" color="#64748B">
                      Requested {guest.requestedAt}
                    </Text>
                  </Box>

                  <HStack gap="1.5" flexShrink={0}>
                    <Button
                      size="xs"
                      bg="#059669"
                      color="white"
                      px="2.5"
                      h="28px"
                      borderRadius="md"
                      fontSize="11px"
                      fontWeight="700"
                      onClick={() => onAdmitGuest(guest.id)}
                      _hover={{ bg: "#047857" }}
                    >
                      <HStack gap="1">
                        <CheckIcon size={12} />
                        <Text>Admit</Text>
                      </HStack>
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      borderColor="#FECACA"
                      color="#DC2626"
                      px="2"
                      h="28px"
                      borderRadius="md"
                      fontSize="11px"
                      fontWeight="700"
                      onClick={() => onDeclineGuest(guest.id)}
                      _hover={{ bg: "#FEF2F2" }}
                    >
                      Deny
                    </Button>
                  </HStack>
                </Flex>
              ))}
            </VStack>
          </Box>
        )}

        {/* Active Participants List */}
        <Text fontSize="11px" fontWeight="700" color="#64748B" textTransform="uppercase" letterSpacing="0.05em" mb="2.5">
          In This Call ({filteredParticipants.length.toLocaleString()})
        </Text>

        {visibleParticipants.length === 0 ? (
          <Text fontSize="12.5px" color="#94A3B8" textAlign="center" py="6">
            No participants match &ldquo;{search}&rdquo;.
          </Text>
        ) : (
          <VStack align="stretch" gap="2">
            {visibleParticipants.map((p) => (
              <Flex
                key={p.id}
                p="2.5"
                borderRadius="12px"
                bg={p.isSpeaking ? "#F0FDFA" : "#F8FAFC"}
                border="1px solid"
                borderColor={p.isSpeaking ? "#99F6E4" : "#E2E8F0"}
                align="center"
                justify="space-between"
                gap="2"
              >
                <HStack gap="2.5" minW="0">
                  <Flex
                    w="34px"
                    h="34px"
                    borderRadius="full"
                    bg={p.role === "host" ? "#051B64" : "#149191"}
                    color="white"
                    align="center"
                    justify="center"
                    fontSize="12px"
                    fontWeight="800"
                    flexShrink={0}
                  >
                    {getInitials(p.displayName)}
                  </Flex>

                  <Box minW="0">
                    <HStack gap="1.5">
                      <Text fontSize="13px" fontWeight="700" color="#0F172A" truncate>
                        {p.displayName}
                      </Text>
                      {p.role === "host" && <CrownIcon size={12} color="#F59E0B" />}
                      {p.handRaised && (
                        <Badge bg="#FEF3C7" color="#B45309" fontSize="9.5px" borderRadius="full" px="1.5">
                          Hand Raised
                        </Badge>
                      )}
                    </HStack>
                    <Text fontSize="11px" color={p.isSpeaking ? "#0F766E" : "#64748B"} fontWeight={p.isSpeaking ? "700" : "500"}>
                      {p.role === "host" ? "Host" : "Guest"} · {p.isMuted ? "Muted" : p.isSpeaking ? "Speaking" : "Mic on"}
                    </Text>
                  </Box>
                </HStack>

                <HStack gap="1" flexShrink={0}>
                  {isHost && p.role !== "host" ? (
                    <>
                      <Button
                        size="xs"
                        variant="ghost"
                        color={p.isMuted ? "#DC2626" : "#475569"}
                        p="1"
                        h="28px"
                        w="28px"
                        minW="auto"
                        borderRadius="md"
                        onClick={() => onToggleParticipantMute(p.id)}
                        aria-label={p.isMuted ? "Unmute participant" : "Mute participant"}
                        title={p.isMuted ? "Request Unmute" : "Mute Participant"}
                      >
                        {p.isMuted ? <MicOffIcon size={14} /> : <MicIcon size={14} />}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        color="#DC2626"
                        p="1"
                        h="28px"
                        w="28px"
                        minW="auto"
                        borderRadius="md"
                        _hover={{ bg: "#FEF2F2" }}
                        onClick={() => onRemoveParticipant(p.id)}
                        aria-label="Remove participant"
                        title="Remove from meeting"
                      >
                        <UserXIcon size={14} />
                      </Button>
                    </>
                  ) : (
                    <Box color={p.isMuted ? "#DC2626" : "#059669"} px="1.5">
                      {p.isMuted ? <MicOffIcon size={15} /> : <MicIcon size={15} />}
                    </Box>
                  )}
                </HStack>
              </Flex>
            ))}

            {hiddenCount > 0 && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                borderColor="#CBD5E1"
                color="#051B64"
                h="34px"
                borderRadius="lg"
                mt="1"
                onClick={() => setShowAll(true)}
              >
                Show all ({hiddenCount.toLocaleString()} more participants)
              </Button>
            )}
          </VStack>
        )}
      </Box>
    </Box>
  )
}
