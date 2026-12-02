"use client"

import React, { useState, useEffect, useRef } from "react"
import { Box, Flex, Heading, Text, HStack, VStack, Button } from "@chakra-ui/react"
import {
  CloseIcon,
  MicIcon,
  Volume2Icon,
  CheckCircleIcon,
} from "@/components/icons"

interface MicTestModalProps {
  isOpen: boolean
  onClose: () => void
}

export function MicTestModal({ isOpen, onClose }: MicTestModalProps) {
  const [micPermission, setMicPermission] = useState<"idle" | "granted" | "denied">("idle")
  const [audioLevel, setAudioLevel] = useState<number>(0)
  const [micError, setMicError] = useState<string | null>(null)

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
    setAudioLevel(0)
  }

  const startMicTest = async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Your browser does not support microphone access.")
      return
    }

    stopAudioMonitor()
    setMicError(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      })
      streamRef.current = stream
      setMicPermission("granted")

      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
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
          : "Could not access a microphone. Check that a microphone is connected."
      )
    }
  }

  useEffect(() => {
    if (!isOpen) {
      stopAudioMonitor()
      setMicPermission("idle")
      setMicError(null)
    }
    return () => stopAudioMonitor()
  }, [isOpen])

  if (!isOpen) return null

  return (
    <Flex
      position="fixed"
      inset="0"
      bg="rgba(15, 23, 42, 0.55)"
      backdropFilter="blur(4px)"
      zIndex={100}
      align="center"
      justify="center"
      p="4"
      onClick={onClose}
    >
      <Box
        bg="#FFFFFF"
        borderRadius="22px"
        border="1px solid #E2E8F0"
        boxShadow="0 20px 50px rgba(15, 23, 42, 0.22)"
        w="100%"
        maxW="460px"
        p={{ base: "5", sm: "7" }}
        position="relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <Flex justify="space-between" align="center" mb="4">
          <HStack gap="2.5">
            <Flex
              w="40px"
              h="40px"
              borderRadius="12px"
              bg="rgba(20, 145, 145, 0.12)"
              align="center"
              justify="center"
            >
              <Volume2Icon size={20} color="#149191" />
            </Flex>
            <Box>
              <Heading as="h3" fontSize="17px" fontWeight="800" color="#0F172A">
                Microphone &amp; Audio Test
              </Heading>
              <Text fontSize="12.5px" color="#64748B">
                Verify your mic input before joining a voice call.
              </Text>
            </Box>
          </HStack>

          <Button
            type="button"
            size="xs"
            variant="ghost"
            p="1.5"
            h="30px"
            w="30px"
            minW="auto"
            borderRadius="lg"
            color="#64748B"
            onClick={onClose}
            aria-label="Close microphone test"
          >
            <CloseIcon size={16} />
          </Button>
        </Flex>

        {/* Microphone Test Area */}
        <VStack align="stretch" gap="4">
          <Box bg="#F8FAFC" border="1px solid #E2E8F0" borderRadius="16px" p="4">
            <Flex justify="space-between" align="center" mb="3" gap="2" wrap="wrap">
              <HStack gap="2">
                <MicIcon size={16} color={micPermission === "granted" ? "#059669" : "#051B64"} />
                <Text fontSize="13.5px" fontWeight="700" color="#0F172A">
                  Input Device &amp; Level
                </Text>
              </HStack>

              {micPermission === "granted" ? (
                <HStack gap="1" color="#059669" fontSize="12px" fontWeight="700">
                  <CheckCircleIcon size={14} color="#059669" />
                  <Text>Microphone Active</Text>
                </HStack>
              ) : (
                <Button
                  type="button"
                  size="xs"
                  bg="#051B64"
                  color="white"
                  px="3.5"
                  h="32px"
                  borderRadius="lg"
                  fontWeight="700"
                  onClick={() => startMicTest()}
                  _hover={{ bg: "#0A257F" }}
                >
                  Start Mic Test
                </Button>
              )}
            </Flex>

            <Box>
              <Flex justify="space-between" fontSize="11.5px" color="#64748B" mb="1.5">
                <Text>
                  {micPermission === "granted"
                    ? audioLevel > 10
                      ? "Audio detected — your microphone is working!"
                      : "Speak normally into your microphone..."
                    : "Click Start Mic Test to allow browser mic access"}
                </Text>
                <Text fontWeight="800" color="#051B64">
                  {micPermission === "granted" ? `${audioLevel}%` : "—"}
                </Text>
              </Flex>

              <Box h="10px" w="100%" bg="#E2E8F0" borderRadius="full" overflow="hidden">
                <Box
                  h="100%"
                  w={`${micPermission === "granted" ? Math.max(5, audioLevel) : 0}%`}
                  bg={audioLevel > 65 ? "#10B981" : "#149191"}
                  borderRadius="full"
                  transition="width 0.08s ease"
                />
              </Box>
            </Box>

            {micError && (
              <Text fontSize="12px" color="#DC2626" fontWeight="600" mt="3">
                {micError}
              </Text>
            )}
          </Box>

          <Flex justify="flex-end" gap="2.5">
            {micPermission === "granted" && (
              <Button
                type="button"
                variant="outline"
                borderColor="#CBD5E1"
                color="#475569"
                h="40px"
                px="4"
                borderRadius="xl"
                fontSize="13px"
                fontWeight="700"
                onClick={() => {
                  stopAudioMonitor()
                  setMicPermission("idle")
                }}
              >
                Stop Test
              </Button>
            )}
            <Button
              type="button"
              bg="#051B64"
              color="white"
              h="40px"
              px="6"
              borderRadius="xl"
              fontSize="13px"
              fontWeight="700"
              onClick={onClose}
              _hover={{ bg: "#0A257F" }}
            >
              Done
            </Button>
          </Flex>
        </VStack>
      </Box>
    </Flex>
  )
}
