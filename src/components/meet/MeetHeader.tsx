"use client"

import React from "react"
import { Box, Container, Flex, HStack, Text, Button } from "@chakra-ui/react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeftIcon } from "@/components/icons"

interface MeetHeaderProps {
  backHref?: string
  backLabel?: string
}

export function MeetHeader({
  backHref = "/meet",
  backLabel = "Back to Meet",
}: MeetHeaderProps) {
  return (
    <Box
      as="header"
      bg="#FFFFFF"
      borderBottom="1px solid"
      borderColor="#E2E8F0"
      position="sticky"
      top="0"
      zIndex={40}
    >
      <Container maxW="1240px" mx="auto" px={{ base: "4", sm: "6", md: "8" }} py="3.5">
        <Flex align="center" justify="space-between" gap="3">
          {/* Top-left Brand Logo + Clean Professional Wordmark */}
          <Link href="/meet" style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
            <Image
              src="/iimpact-logo2.png"
              alt="I-IMPACT Initiative"
              width={116}
              height={32}
              style={{ height: "26px", width: "auto", objectFit: "contain" }}
              priority
            />
            <Box w="1px" h="18px" bg="#CBD5E1" />
            <Text fontSize="15px" fontWeight="700" color="#051B64" letterSpacing="-0.01em">
              Meet
            </Text>
          </Link>

          <Link href={backHref}>
            <Button
              size="xs"
              variant="ghost"
              color="#475569"
              borderRadius="lg"
              px="3"
              h="32px"
              fontSize="12.5px"
              fontWeight="600"
              _hover={{ bg: "#F1F5F9", color: "#051B64" }}
            >
              <HStack gap="1.5">
                <ArrowLeftIcon size={14} />
                <Text>{backLabel}</Text>
              </HStack>
            </Button>
          </Link>
        </Flex>
      </Container>
    </Box>
  )
}
