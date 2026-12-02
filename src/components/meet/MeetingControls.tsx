"use client"

import React from "react"
import { Box, Flex, HStack, Button, Text, Badge } from "@chakra-ui/react"
import {
  MicIcon,
  MicOffIcon,
  UsersIcon,
  CopyIcon,
  CheckIcon,
  PhoneOffIcon,
} from "@/components/icons"

interface MeetingControlsProps {
  isMuted: boolean
  isHost: boolean
  participantCount: number
  waitingCount: number
  isPanelOpen: boolean
  copiedInvite: boolean
  onToggleMute: () => void
  onTogglePanel: () => void
  onCopyInvite: () => void
  onLeaveOrEndClick: () => void
}

export function MeetingControls({
  isMuted,
  isHost,
  participantCount,
  waitingCount,
  isPanelOpen,
  copiedInvite,
  onToggleMute,
  onTogglePanel,
  onCopyInvite,
  onLeaveOrEndClick,
}: MeetingControlsProps) {
  return (
    <Box
      bg="#FFFFFF"
      borderTop="1px solid #E2E8F0"
      px={{ base: "3", sm: "6" }}
      py={{ base: "3", sm: "4" }}
      position="sticky"
      bottom="0"
      zIndex={30}
      boxShadow="0 -4px 16px rgba(15, 23, 42, 0.05)"
    >
      <Flex
        maxW="900px"
        mx="auto"
        align="center"
        justify="space-between"
        gap={{ base: "2", sm: "4" }}
      >
        {/* Left: Mic Toggle (Primary Control) */}
        <Button
          type="button"
          onClick={onToggleMute}
          h={{ base: "48px", sm: "50px" }}
          px={{ base: "4", sm: "6" }}
          borderRadius="full"
          bg={isMuted ? "#FEF2F2" : "#051B64"}
          color={isMuted ? "#DC2626" : "#FFFFFF"}
          border="1.5px solid"
          borderColor={isMuted ? "#FECACA" : "#051B64"}
          fontSize="13.5px"
          fontWeight="800"
          _hover={{ bg: isMuted ? "#FEE2E2" : "#0A257F" }}
        >
          <HStack gap="2">
            {isMuted ? <MicOffIcon size={18} /> : <MicIcon size={18} />}
            <Text>{isMuted ? "Unmute" : "Mute"}</Text>
          </HStack>
        </Button>

        {/* Center Controls: Participants + Copy Link */}
        <HStack gap={{ base: "2", sm: "3" }}>
          <Button
            type="button"
            onClick={onTogglePanel}
            position="relative"
            h={{ base: "46px", sm: "48px" }}
            px={{ base: "3.5", sm: "4.5" }}
            borderRadius="full"
            bg={isPanelOpen ? "#EFF6FF" : "#F1F5F9"}
            color={isPanelOpen ? "#051B64" : "#334155"}
            border="1px solid"
            borderColor={isPanelOpen ? "#BFDBFE" : "#E2E8F0"}
            fontSize="13px"
            fontWeight="700"
            _hover={{ bg: "#E2E8F0" }}
          >
            <HStack gap="2">
              <UsersIcon size={17} />
              <Text display={{ base: "none", sm: "inline" }}>Participants</Text>
              <Badge bg="#FFFFFF" color="#051B64" borderRadius="full" px="2" fontSize="11px" fontWeight="800">
                {participantCount}
              </Badge>
            </HStack>

            {isHost && waitingCount > 0 && (
              <Box
                position="absolute"
                top="-4px"
                right="-4px"
                bg="#149191"
                color="white"
                fontSize="10px"
                fontWeight="800"
                px="1.5"
                borderRadius="full"
                border="2px solid white"
              >
                {waitingCount}
              </Box>
            )}
          </Button>

          <Button
            type="button"
            onClick={onCopyInvite}
            h={{ base: "46px", sm: "48px" }}
            px={{ base: "3.5", sm: "4.5" }}
            borderRadius="full"
            bg={copiedInvite ? "#ECFDF5" : "#F1F5F9"}
            color={copiedInvite ? "#047857" : "#334155"}
            border="1px solid"
            borderColor={copiedInvite ? "#A7F3D0" : "#E2E8F0"}
            fontSize="13px"
            fontWeight="700"
            _hover={{ bg: copiedInvite ? "#D1FAE5" : "#E2E8F0" }}
          >
            <HStack gap="1.5">
              {copiedInvite ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
              <Text display={{ base: "none", md: "inline" }}>
                {copiedInvite ? "Link Copied" : "Copy Invite"}
              </Text>
            </HStack>
          </Button>
        </HStack>

        {/* Right: Leave / End Call */}
        <Button
          type="button"
          onClick={onLeaveOrEndClick}
          h={{ base: "48px", sm: "50px" }}
          px={{ base: "4", sm: "6" }}
          borderRadius="full"
          bg="#DC2626"
          color="#FFFFFF"
          fontSize="13.5px"
          fontWeight="800"
          _hover={{ bg: "#B91C1C" }}
        >
          <HStack gap="2">
            <PhoneOffIcon size={17} />
            <Text>{isHost ? "End / Leave" : "Leave"}</Text>
          </HStack>
        </Button>
      </Flex>
    </Box>
  )
}
