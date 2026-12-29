"use client"

import React, { useEffect, useRef } from "react"
import { Box, Flex, HStack, Text, Button } from "@chakra-ui/react"
import type { VideoTrack } from "livekit-client"
import {
  MicIcon,
  MicOffIcon,
  CrownIcon,
  MaximizeIcon,
  MinimizeIcon,
  VideoOffIcon,
} from "@/components/icons"
import { MeetParticipant, getInitials } from "./types"

interface ParticipantTileProps {
  participant: MeetParticipant
  isSelf: boolean
  isVideoMeeting: boolean
  videoTrack?: VideoTrack
  density: "spacious" | "medium" | "compact" | "mini"
  isFullscreen?: boolean
  onToggleFullscreen?: () => void
}

export function ParticipantTile({
  participant,
  isSelf,
  isVideoMeeting,
  videoTrack,
  density,
  isFullscreen = false,
  onToggleFullscreen,
}: ParticipantTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const el = videoRef.current
    if (!el || !videoTrack) return

    videoTrack.attach(el)
    return () => {
      videoTrack.detach(el)
    }
  }, [videoTrack])

  const activeSpeaking = participant.isSpeaking && !participant.isMuted
  const isMini = !isFullscreen && density === "mini"
  const isCompact = !isFullscreen && density === "compact"
  const isMedium = !isFullscreen && density === "medium"
  const hasVideo = Boolean(videoTrack)

  if (isVideoMeeting && !hasVideo) {
    return (
      <Box
        bg="#0b0f19"
        borderRadius={isFullscreen ? "none" : "2xl"}
        minH={
          isFullscreen
            ? "100%"
            : isMini
            ? "92px"
            : isCompact
            ? "145px"
            : isMedium
            ? "180px"
            : "220px"
        }
        h="100%"
        w="100%"
        display="flex"
        alignItems="center"
        justifyContent="center"
        color="#94a3b8"
        fontSize="sm"
        fontWeight="600"
      >
        Starting camera...
      </Box>
    )
  }

  if (hasVideo) {
    return (
      <Box
        bg="#0F172A"
        borderRadius={isFullscreen ? "24px" : isMini ? "14px" : isCompact ? "18px" : "22px"}
        border={isMini ? "2px solid" : "2.5px solid"}
        borderColor={activeSpeaking ? "#149191" : "#1E293B"}
        boxShadow={
          activeSpeaking
            ? "0 0 0 4px rgba(20, 145, 145, 0.28), 0 12px 28px rgba(15, 23, 42, 0.22)"
            : "0 8px 24px rgba(15, 23, 42, 0.14)"
        }
        position="relative"
        overflow="hidden"
        minH={
          isFullscreen
            ? { base: "320px", sm: "440px", md: "540px" }
            : isMini
            ? { base: "110px", sm: "130px" }
            : isCompact
            ? { base: "145px", sm: "175px" }
            : isMedium
            ? { base: "190px", sm: "230px" }
            : { base: "240px", sm: "320px" }
        }
        h={isFullscreen ? "100%" : "auto"}
        aspectRatio={isFullscreen ? undefined : "16 / 10"}
        w="100%"
        maxW="100%"
        minW="0"
        onDoubleClick={onToggleFullscreen}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: isSelf ? "scaleX(-1)" : undefined,
            display: "block",
          }}
        />

        {/* Subtle gradient overlay at bottom for legible name & mic status */}
        <Box
          position="absolute"
          insetX="0"
          bottom="0"
          h="72px"
          bg="linear-gradient(to top, rgba(2, 6, 23, 0.78) 0%, transparent 100%)"
          pointerEvents="none"
        />

        {/* Top-right: Full-Screen Expand / Exit Button */}
        {onToggleFullscreen && (
          <Button
            type="button"
            size="xs"
            position="absolute"
            top="10px"
            right="10px"
            w="32px"
            h="32px"
            minW="auto"
            p="0"
            borderRadius="full"
            bg="rgba(15, 23, 42, 0.65)"
            color="#FFFFFF"
            border="1px solid rgba(255, 255, 255, 0.18)"
            backdropFilter="blur(6px)"
            _hover={{ bg: "rgba(15, 23, 42, 0.88)" }}
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Exit full screen" : "Expand video full screen"}
            title={isFullscreen ? "Exit full screen" : "Expand video"}
          >
            {isFullscreen ? <MinimizeIcon size={14} /> : <MaximizeIcon size={14} />}
          </Button>
        )}

        {/* Bottom-left: Participant Name + Role */}
        <HStack
          position="absolute"
          bottom="10px"
          left="10px"
          right="52px"
          gap="1.5"
          bg="rgba(15, 23, 42, 0.68)"
          backdropFilter="blur(6px)"
          px="2.5"
          py="1"
          borderRadius="full"
          w="fit-content"
          maxW="calc(100% - 64px)"
        >
          {participant.role === "host" && <CrownIcon size={12} color="#FACC15" />}
          <Text fontSize="12px" fontWeight="700" color="#FFFFFF" truncate>
            {participant.displayName} {isSelf ? "(You)" : ""}
          </Text>
          {activeSpeaking && (
            <Box w="7px" h="7px" borderRadius="full" bg="#2DD4BF" flexShrink={0} />
          )}
        </HStack>

        {/* Bottom-right: Mic Status */}
        <Flex
          position="absolute"
          bottom="10px"
          right="10px"
          w="30px"
          h="30px"
          borderRadius="full"
          bg={participant.isMuted ? "rgba(220, 38, 38, 0.9)" : "rgba(5, 150, 105, 0.9)"}
          color="#FFFFFF"
          align="center"
          justify="center"
        >
          {participant.isMuted ? <MicOffIcon size={14} /> : <MicIcon size={14} />}
        </Flex>
      </Box>
    )
  }

  // Avatar Tile (Audio-only or Camera Off)
  return (
    <Box
      bg="#FFFFFF"
      borderRadius={isFullscreen ? "24px" : isMini ? "14px" : isCompact ? "18px" : "24px"}
      p={
        isFullscreen
          ? { base: "6", sm: "10" }
          : isMini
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
        isFullscreen
          ? { base: "320px", sm: "440px" }
          : isMini
          ? { base: "82px", sm: "92px" }
          : isCompact
          ? { base: "112px", sm: "128px" }
          : isMedium
          ? { base: "145px", sm: "170px" }
          : { base: "190px", sm: "230px" }
      }
      minW="0"
    >
      {/* Top-left: Full-screen toggle on video meetings */}
      {isVideoMeeting && !isMini && onToggleFullscreen && (
        <Button
          type="button"
          size="xs"
          position="absolute"
          top={isCompact ? "10px" : "16px"}
          left={isCompact ? "10px" : "16px"}
          w="28px"
          h="28px"
          minW="auto"
          p="0"
          borderRadius="full"
          bg="#F1F5F9"
          color="#475569"
          _hover={{ bg: "#E2E8F0", color: "#051B64" }}
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? "Exit full screen" : "Expand tile"}
        >
          {isFullscreen ? <MinimizeIcon size={13} /> : <MaximizeIcon size={13} />}
        </Button>
      )}

      {/* Top-right Mic Indicator */}
      <Flex
        position="absolute"
        top={isMini ? "6px" : isCompact ? "10px" : "16px"}
        right={isMini ? "6px" : isCompact ? "10px" : "16px"}
        w={isMini ? "20px" : isCompact ? "26px" : "34px"}
        h={isMini ? "20px" : isCompact ? "26px" : "34px"}
        borderRadius="full"
        bg={participant.isMuted ? "#FEF2F2" : "#ECFDF5"}
        color={participant.isMuted ? "#DC2626" : "#059669"}
        align="center"
        justify="center"
      >
        {participant.isMuted ? (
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
          participant.role === "host"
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
        {getInitials(participant.displayName)}
      </Flex>

      {/* Name & Role */}
      <HStack gap="1" justify="center" mb={isMini ? "0" : "1"} maxW="100%" px="1">
        <Text
          fontSize={isMini ? "10.5px" : isCompact ? "12px" : isMedium ? "14px" : "16px"}
          fontWeight="800"
          color="#0F172A"
          truncate
        >
          {participant.displayName} {isSelf && !isMini ? "(You)" : ""}
        </Text>
        {participant.role === "host" && <CrownIcon size={isMini ? 10 : 15} color="#F59E0B" />}
      </HStack>

      {!isMini && (
        <HStack gap="1.5" justify="center" maxW="100%">
          {isVideoMeeting && <VideoOffIcon size={11} color="#94A3B8" />}
          <Text
            fontSize={isCompact ? "10.5px" : "12px"}
            fontWeight="700"
            color={participant.isMuted ? "#94A3B8" : activeSpeaking ? "#0F766E" : "#64748B"}
            truncate
          >
            {participant.isMuted
              ? "Muted"
              : activeSpeaking
              ? "Speaking..."
              : participant.role === "host"
              ? "Host"
              : isVideoMeeting
              ? "Camera off"
              : "Connected"}
          </Text>
        </HStack>
      )}
    </Box>
  )
}