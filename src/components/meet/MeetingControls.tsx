"use client"

import React from "react"
import { Box, Flex, HStack, Button, Text, Badge } from "@chakra-ui/react"
import {
  MicIcon,
  MicOffIcon,
  VideoIcon,
  VideoOffIcon,
  SlidersIcon,
  UsersIcon,
  CopyIcon,
  CheckIcon,
  PhoneOffIcon,
} from "@/components/icons"

interface MeetingControlsProps {
  isMuted: boolean
  canUseCamera?: boolean
  isCameraOn?: boolean
  canRecord?: boolean
  isRecording?: boolean
  recordingBusy?: boolean
  isHost: boolean
  participantCount: number
  waitingCount: number
  isPanelOpen: boolean
  copiedInvite: boolean
  onToggleMute: () => void
  onToggleCamera?: () => void
  onToggleRecording?: () => void
  onOpenDevices?: () => void
  onTogglePanel: () => void
  onCopyInvite: () => void
  onLeaveOrEndClick: () => void
}

export function MeetingControls({
  isMuted,
  canUseCamera = false,
  isCameraOn = false,
  canRecord = false,
  isRecording = false,
  recordingBusy = false,
  isHost,
  participantCount,
  waitingCount,
  isPanelOpen,
  copiedInvite,
  onToggleMute,
  onToggleCamera,
  onToggleRecording,
  onOpenDevices,
  onTogglePanel,
  onCopyInvite,
  onLeaveOrEndClick,
}: MeetingControlsProps) {
  return (
    <Box
      position={{ base: "fixed", md: "relative" }}
      bottom={{ base: "0", md: "auto" }}
      left={{ base: "0", md: "auto" }}
      right={{ base: "0", md: "auto" }}
      bg={{ base: "transparent", md: "#FFFFFF" }}
      borderTop={{ base: "none", md: "1px solid #E2E8F0" }}
      px={{ base: "2.5", sm: "6" }}
      pt={{ base: "2.5", sm: "4" }}
      pb={{ base: "calc(12px + env(safe-area-inset-bottom, 0px))", sm: "4" }}
      flexShrink={0}
      w="100%"
      zIndex={30}
      boxShadow={{ base: "none", md: "0 -4px 16px rgba(15, 23, 42, 0.05)" }}
    >
      <Flex
        maxW="960px"
        mx="auto"
        align="center"
        justify="space-between"
        gap={{ base: "1.5", sm: "3" }}
        w="100%"
      >
        {/* Left: Mic + Camera Toggles */}
        <HStack gap={{ base: "1.5", sm: "2.5" }} flexShrink={0}>
          <Button
            type="button"
            onClick={onToggleMute}
            h={{ base: "42px", sm: "48px" }}
            px={{ base: "3", sm: "5" }}
            minW="0"
            borderRadius="full"
            bg={isMuted ? "#FEF2F2" : "#051B64"}
            color={isMuted ? "#DC2626" : "#FFFFFF"}
            border="1.5px solid"
            borderColor={isMuted ? "#FECACA" : "#051B64"}
            fontSize={{ base: "12px", sm: "13.5px" }}
            fontWeight="800"
            _hover={{ bg: isMuted ? "#FEE2E2" : "#0A257F" }}
            aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
          >
            <HStack gap={{ base: "1", sm: "2" }}>
              {isMuted ? <MicOffIcon size={16} /> : <MicIcon size={16} />}
              <Text display={{ base: canUseCamera ? "none" : "inline", sm: "inline" }}>
                {isMuted ? "Unmute" : "Mute"}
              </Text>
            </HStack>
          </Button>

          {canUseCamera && onToggleCamera && (
            <Button
              type="button"
              onClick={onToggleCamera}
              h={{ base: "42px", sm: "48px" }}
              px={{ base: "3", sm: "5" }}
              minW="0"
              borderRadius="full"
              bg={isCameraOn ? "#0F766E" : "#F1F5F9"}
              color={isCameraOn ? "#FFFFFF" : "#334155"}
              border="1.5px solid"
              borderColor={isCameraOn ? "#0F766E" : "#CBD5E1"}
              fontSize={{ base: "12px", sm: "13.5px" }}
              fontWeight="800"
              _hover={{ bg: isCameraOn ? "#115E59" : "#E2E8F0" }}
              aria-label={isCameraOn ? "Turn off camera" : "Turn on camera"}
            >
              <HStack gap={{ base: "1", sm: "2" }}>
                {isCameraOn ? <VideoIcon size={16} /> : <VideoOffIcon size={16} />}
                <Text display={{ base: "none", md: "inline" }}>
                  {isCameraOn ? "Stop Cam" : "Start Cam"}
                </Text>
              </HStack>
            </Button>
          )}
        </HStack>

        {/* Center Controls: Record (Host) + Devices + Participants + Copy Link */}
        <HStack gap={{ base: "1.5", sm: "2.5" }} flexShrink={0}>
          {canRecord && onToggleRecording && (
            <Button
              type="button"
              disabled={recordingBusy}
              onClick={onToggleRecording}
              h={{ base: "42px", sm: "48px" }}
              px={{ base: "2.5", sm: "4" }}
              minW="0"
              borderRadius="full"
              bg={isRecording ? "#FEF2F2" : "#F1F5F9"}
              color={isRecording ? "#DC2626" : "#334155"}
              border="1.5px solid"
              borderColor={isRecording ? "#FECACA" : "#E2E8F0"}
              fontSize="12.5px"
              fontWeight="800"
              _hover={{ bg: isRecording ? "#FEE2E2" : "#E2E8F0" }}
              aria-label={isRecording ? "Stop recording" : "Start recording"}
              title={isRecording ? "Stop Recording" : "Record Meeting"}
            >
              <HStack gap="1.5">
                <Box
                  w="10px"
                  h="10px"
                  borderRadius={isRecording ? "2px" : "full"}
                  bg="#DC2626"
                  flexShrink={0}
                />
                <Text display={{ base: "none", sm: "inline" }}>
                  {recordingBusy ? "..." : isRecording ? "Stop Rec" : "Record"}
                </Text>
              </HStack>
            </Button>
          )}

          {onOpenDevices && (
            <Button
              type="button"
              onClick={onOpenDevices}
              h={{ base: "42px", sm: "48px" }}
              w={{ base: "42px", md: "auto" }}
              px={{ base: "0", md: "4" }}
              minW="0"
              borderRadius="full"
              bg="#F1F5F9"
              color="#334155"
              border="1px solid #E2E8F0"
              fontSize="13px"
              fontWeight="700"
              _hover={{ bg: "#E2E8F0" }}
              aria-label="Audio & video devices"
              title="Audio & Camera Settings"
            >
              <HStack gap="1.5">
                <SlidersIcon size={15} />
                <Text display={{ base: "none", md: "inline" }}>Devices</Text>
              </HStack>
            </Button>
          )}

          <Button
            type="button"
            onClick={onTogglePanel}
            position="relative"
            h={{ base: "42px", sm: "48px" }}
            px={{ base: "2.5", sm: "4" }}
            minW="0"
            borderRadius="full"
            bg={isPanelOpen ? "#EFF6FF" : "#F1F5F9"}
            color={isPanelOpen ? "#051B64" : "#334155"}
            border="1px solid"
            borderColor={isPanelOpen ? "#BFDBFE" : "#E2E8F0"}
            fontSize="13px"
            fontWeight="700"
            _hover={{ bg: "#E2E8F0" }}
            aria-label={`Participants (${participantCount})`}
          >
            <HStack gap={{ base: "1", sm: "2" }}>
              <UsersIcon size={16} />
              <Text display={{ base: "none", sm: "inline" }}>Participants</Text>
              <Badge bg="#FFFFFF" color="#051B64" borderRadius="full" px={{ base: "1.5", sm: "2" }} fontSize="11px" fontWeight="800">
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
            h={{ base: "42px", sm: "48px" }}
            w={{ base: "42px", md: "auto" }}
            px={{ base: "0", md: "4" }}
            minW="0"
            borderRadius="full"
            bg={copiedInvite ? "#ECFDF5" : "#F1F5F9"}
            color={copiedInvite ? "#047857" : "#334155"}
            border="1px solid"
            borderColor={copiedInvite ? "#A7F3D0" : "#E2E8F0"}
            fontSize="13px"
            fontWeight="700"
            _hover={{ bg: copiedInvite ? "#D1FAE5" : "#E2E8F0" }}
            aria-label={copiedInvite ? "Link Copied" : "Copy Invite Link"}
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
          h={{ base: "42px", sm: "48px" }}
          px={{ base: "3", sm: "5" }}
          minW="0"
          flexShrink={0}
          borderRadius="full"
          bg="#DC2626"
          color="#FFFFFF"
          fontSize={{ base: "12px", sm: "13.5px" }}
          fontWeight="800"
          _hover={{ bg: "#B91C1C" }}
        >
          <HStack gap={{ base: "1", sm: "2" }}>
            <PhoneOffIcon size={16} />
            <Text display={{ base: "inline", sm: "none" }}>
              {isHost ? "End" : "Leave"}
            </Text>
            <Text display={{ base: "none", sm: "inline" }}>
              {isHost ? "End / Leave" : "Leave"}
            </Text>
          </HStack>
        </Button>
      </Flex>
    </Box>
  )
}