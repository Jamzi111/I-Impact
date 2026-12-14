"use client"

import React, { useState } from "react"
import { Box, Flex, Text, VStack, HStack, Button, Badge } from "@chakra-ui/react"
import Link from "next/link"
import Image from "next/image"
import {
  CloseIcon,
  ChevronDownIcon,
  SearchIcon,
  ArrowRightIcon,
  VideoIcon,
  SparklesIcon,
} from "../icons"
import { NAV_ITEMS, NavItem } from "./NavDropdown"
import { LiveDot } from "../LiveDot"
import { jumpToElement, setTargetHash } from "@/lib/scrollUtils"

interface MobileNavDrawerProps {
  isOpen: boolean
  onClose: () => void
  onOpenSearch?: () => void
  liveMeetings?: { roomId: string; title: string }[]
}

export function MobileNavDrawer({
  isOpen,
  onClose,
  liveMeetings = [],
}: MobileNavDrawerProps) {
  const [openAccordion, setOpenAccordion] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")

  if (!isOpen) return null

  const toggleAccordion = (label: string) => {
    setOpenAccordion(openAccordion === label ? null : label)
  }

  const filteredNavItems = searchQuery
    ? NAV_ITEMS.filter((item) => {
        const matchesLabel = item.label.toLowerCase().includes(searchQuery.toLowerCase())
        const matchesChild = item.children?.some(
          (c) =>
            c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.description.toLowerCase().includes(searchQuery.toLowerCase())
        )
        return matchesLabel || matchesChild
      })
    : NAV_ITEMS

  return (
    <Box
      position="fixed"
      inset="0"
      zIndex={1100}
      display="flex"
      justifyContent="flex-start"
    >
      {/* Backdrop */}
      <Box
        position="absolute"
        inset="0"
        bg="rgba(5, 27, 100, 0.4)"
        backdropFilter="blur(6px)"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <Box
        position="relative"
        w="100%"
        maxW="360px"
        h="100%"
        bg="white"
        boxShadow="10px 0 30px rgba(0, 0, 0, 0.15)"
        display="flex"
        flexDirection="column"
        zIndex={10}
        animation="slideRight 0.25s cubic-bezier(0.16, 1, 0.3, 1)"
      >
        {/* Drawer Header */}
        <Flex
          px="5"
          py="4"
          align="center"
          justify="space-between"
          borderBottom="1px solid"
          borderColor="gray.100"
        >
          <Link href="/" onClick={onClose} style={{ display: "flex", alignItems: "center" }}>
            <Box
              position="relative"
              w="130px"
              h="32px"
              cursor="pointer"
            >
              <Image
                src="/iimpact-logo2.png"
                alt="I-Impact - Raising Champions Everyday"
                fill
                sizes="130px"
                style={{ objectFit: "contain", objectPosition: "left" }}
                priority
              />
            </Box>
          </Link>

          <Box
            as="button"
            onClick={onClose}
            p="2"
            borderRadius="lg"
            color="gray.600"
            _hover={{ bg: "gray.100", color: "gray.900" }}
            cursor="pointer"
          >
            <CloseIcon size={18} />
          </Box>
        </Flex>

        {/* Live Search Input in Mobile Drawer */}
        <Box px="5" pt="4" pb="2">
          <Flex
            align="center"
            gap="2"
            px="3"
            py="2"
            borderRadius="xl"
            bg="gray.100"
            border="1px solid"
            borderColor="gray.200"
            _focusWithin={{ borderColor: "#149191", bg: "white" }}
          >
            <SearchIcon size={16} color="#149191" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search programs & events..."
              style={{
                width: "100%",
                border: "none",
                outline: "none",
                fontSize: "13px",
                fontWeight: "500",
                color: "#1F2937",
                background: "transparent",
              }}
            />
            {searchQuery && (
              <Box
                as="button"
                onClick={() => setSearchQuery("")}
                p="0.5"
                color="gray.400"
                _hover={{ color: "gray.600" }}
                cursor="pointer"
              >
                <CloseIcon size={14} />
              </Box>
            )}
          </Flex>
        </Box>

        {/* Nav Items List with Accordions & Action Buttons */}
        <Box flex="1" overflowY="auto" px="4" py="2">
          <VStack align="stretch" gap="1">
            {filteredNavItems.map((item: NavItem, idx) => {
              const hasChildren = item.children && item.children.length > 0
              const isExpanded = openAccordion === item.label || searchQuery.length > 0

              if (!hasChildren) {
                return (
                  <Link key={idx} href={item.href || "#"} onClick={onClose}>
                    <Flex
                      px="3"
                      py="2.5"
                      borderRadius="lg"
                      align="center"
                      justify="space-between"
                      fontSize="sm"
                      fontWeight="600"
                      color="gray.800"
                      _hover={{ bg: "rgba(20, 145, 145, 0.08)", color: "#149191" }}
                      cursor="pointer"
                    >
                      <Text>{item.label}</Text>
                      <ArrowRightIcon size={14} color="gray.400" />
                    </Flex>
                  </Link>
                )
              }

              return (
                <Box key={idx} borderRadius="lg" bg={isExpanded ? "rgba(20, 145, 145, 0.04)" : "transparent"}>
                  <Flex
                    w="100%"
                    px="3"
                    py="2.5"
                    borderRadius="lg"
                    align="center"
                    justify="space-between"
                    fontSize="sm"
                    fontWeight="600"
                    color={isExpanded ? "#051B64" : "gray.800"}
                  >
                    {item.href ? (
                      <Link
                        href={item.href}
                        onClick={onClose}
                        style={{ flex: 1, display: "flex", alignItems: "center" }}
                      >
                        <Text
                          _hover={{ color: "#149191" }}
                          transition="color 0.15s ease"
                        >
                          {item.label}
                        </Text>
                      </Link>
                    ) : (
                      <Text
                        flex="1"
                        onClick={() => toggleAccordion(item.label)}
                        cursor="pointer"
                      >
                        {item.label}
                      </Text>
                    )}

                    <Box
                      as="button"
                      aria-label={`Toggle ${item.label} sub-menu`}
                      onClick={() => toggleAccordion(item.label)}
                      p="1.5"
                      borderRadius="md"
                      color="gray.500"
                      _hover={{ bg: "gray.100", color: "#149191" }}
                      cursor="pointer"
                    >
                      <Box
                        transform={isExpanded ? "rotate(180deg)" : "rotate(0deg)"}
                        transition="transform 0.2s ease"
                      >
                        <ChevronDownIcon size={16} />
                      </Box>
                    </Box>
                  </Flex>

                  {/* Sub-menu items */}
                  {isExpanded && item.children && (
                    <VStack align="stretch" gap="1" pl="3" pr="1" pb="2">
                      {/* Top "Explore full page" item as requested by user */}
                      {item.href && (
                        <Link href={item.href} onClick={onClose}>
                          <Flex
                            p="2"
                            borderRadius="md"
                            gap="2"
                            align="center"
                            bg="rgba(20, 145, 145, 0.08)"
                            color="#0F766E"
                            _hover={{ bg: "rgba(20, 145, 145, 0.14)" }}
                            cursor="pointer"
                            mb="1"
                          >
                            <SparklesIcon size={14} color="#149191" />
                            <Text fontSize="12px" fontWeight="700">
                              {item.label === "About"
                                ? "Explore Full Story (About Overview) →"
                                : item.label === "Impact"
                                ? "Explore Full Impact Report & Scorecard →"
                                : `Explore Full ${item.label} Page →`}
                            </Text>
                          </Flex>
                        </Link>
                      )}

                      {item.children.map((child, cIdx) => (
                        <Link
                          key={cIdx}
                          href={child.href}
                          onClick={(e) => {
                            onClose()
                            if (child.href.includes("#")) {
                              const [path, hash] = child.href.split("#")
                              const currentPath = typeof window !== "undefined" ? window.location.pathname : ""
                              const isSamePage =
                                currentPath === path ||
                                (path === "" && currentPath === "/") ||
                                (currentPath === "/about/impact" && path === "/impact")

                              if (isSamePage && hash) {
                                e.preventDefault()
                                jumpToElement(hash)
                                window.history.pushState(null, "", child.href)
                              } else if (hash) {
                                setTargetHash(hash)
                              }
                            }
                          }}
                        >
                          <Flex
                            p="2"
                            borderRadius="md"
                            gap="2.5"
                            align="center"
                            _hover={{ bg: "gray.100" }}
                            cursor="pointer"
                          >
                            {child.icon && (
                              <Box
                                p="1.5"
                                bg="white"
                                borderRadius="md"
                                boxShadow="xs"
                                display="flex"
                                alignItems="center"
                              >
                                {child.icon}
                              </Box>
                            )}
                            <Box flex="1">
                              <HStack gap="2">
                                <Text fontSize="xs" fontWeight="600" color="gray.800">
                                  {child.title}
                                </Text>
                                {child.badge && (
                                  <Badge
                                    bg="rgba(20, 145, 145, 0.15)"
                                    color="#149191"
                                    fontSize="9px"
                                    px="1.5"
                                  >
                                    {child.badge}
                                  </Badge>
                                )}
                              </HStack>
                              <Text fontSize="10px" color="gray.500" lineClamp={1}>
                                {child.description}
                              </Text>
                            </Box>
                          </Flex>
                        </Link>
                      ))}
                    </VStack>
                  )}
                </Box>
              )
            })}
          </VStack>

          {/* Action CTAs (positioned immediately below Contact with tight spacing) */}
          <Box mt="3" pt="3" borderTop="1px solid" borderColor="gray.100">
            <VStack gap="2" w="100%">
              <Link
                href="/live"
                style={{ width: "100%" }}
                onClick={onClose}
              >
                <Button
                  w="100%"
                  size="sm"
                  bg="linear-gradient(135deg, #be123c 0%, #e11d48 100%)"
                  color="white"
                  _hover={{ bg: "#9f1239" }}
                  fontWeight="bold"
                  borderRadius="lg"
                >
                  <HStack gap="1.5">
                    <Box w="8px" h="8px" borderRadius="full" bg="white" />
                    <Text>I-IMPACT LIVE</Text>
                  </HStack>
                </Button>
              </Link>
              <Link
                href={liveMeetings.length === 1 ? `/meet/room/${encodeURIComponent(liveMeetings[0].roomId)}` : "/meet"}
                style={{ width: "100%" }}
                onClick={onClose}
              >
                <Button
                  w="100%"
                  size="sm"
                  bg="linear-gradient(135deg, #051B64 0%, #149191 100%)"
                  color="white"
                  _hover={{ bg: "#04154d" }}
                  fontWeight="bold"
                  borderRadius="lg"
                >
                  <HStack gap="1.5">
                    <VideoIcon size={14} color="#FACC15" />
                    <Text>I-IMPACT MEET</Text>
                    {liveMeetings.length > 0 && (
                      <HStack
                        gap="1"
                        bg="#059669"
                        color="white"
                        fontSize="9px"
                        px="1.5"
                        py="0.5"
                        borderRadius="full"
                        fontWeight="900"
                        letterSpacing="wider"
                      >
                        <LiveDot color="#A7F3D0" size={4} />
                        <Text fontSize="9px">LIVE</Text>
                      </HStack>
                    )}
                  </HStack>
                </Button>
              </Link>

              <Link href="/donate" style={{ width: "100%" }} onClick={onClose}>
                <Button
                  w="100%"
                  size="sm"
                  bg="#149191"
                  color="white"
                  _hover={{ bg: "#107979" }}
                  fontWeight="bold"
                  borderRadius="lg"
                >
                  Donate & Support
                </Button>
              </Link>
            </VStack>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
