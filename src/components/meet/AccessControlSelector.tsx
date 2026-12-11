"use client"

import React, { useState, useEffect } from "react"
import {
  Box,
  Flex,
  Text,
  HStack,
  VStack,
  Badge,
  Input,
  Button,
  Spinner,
} from "@chakra-ui/react"
import {
  UsersIcon,
  ShieldCheckIcon,
  CheckIcon,
  CloseIcon,
  MicIcon,
  VideoIcon,
} from "@/components/icons"
import { ACCESS_MODE_META, MeetingAccessMode } from "./types"

interface RosterPerson {
  _id: string
  name: string
  email: string
  role: string
  groups?: string[]
  isActive: boolean
}

interface AccessControlSelectorProps {
  meetingType?: "audio" | "video"
  onMeetingTypeChange?: (type: "audio" | "video") => void
  allowParticipantVideo?: boolean
  onAllowParticipantVideoChange?: (val: boolean) => void
  accessMode: MeetingAccessMode
  onAccessModeChange: (mode: MeetingAccessMode) => void
  requireHostApproval: boolean
  onRequireHostApprovalChange: (val: boolean) => void
  selectedUserIds: string[]
  onSelectedUserIdsChange: (ids: string[]) => void
  selectedEmails: string[]
  onSelectedEmailsChange: (emails: string[]) => void
}

const ACCESS_MODES: MeetingAccessMode[] = [
  "everyone",
  "administrators",
  "escos",
  "selected",
]

export function AccessControlSelector({
  meetingType = "audio",
  onMeetingTypeChange,
  allowParticipantVideo = true,
  onAllowParticipantVideoChange,
  accessMode,
  onAccessModeChange,
  requireHostApproval,
  onRequireHostApprovalChange,
  selectedUserIds,
  onSelectedUserIdsChange,
  selectedEmails,
  onSelectedEmailsChange,
}: AccessControlSelectorProps) {
  const [roster, setRoster] = useState<RosterPerson[] | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [emailInput, setEmailInput] = useState("")
  const loadingRoster = accessMode === "selected" && roster === null

  useEffect(() => {
    if (accessMode !== "selected" || roster !== null) return
    let active = true
    fetch("/api/admin/team")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return
        if (data?.success) {
          setRoster((data.admins || []).filter((a: RosterPerson) => a.isActive))
        } else {
          setRoster([])
        }
      })
      .catch(() => {
        if (active) setRoster([])
      })
    return () => {
      active = false
    }
  }, [accessMode, roster])

  const filteredRoster = (roster || []).filter((person) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      person.name.toLowerCase().includes(q) ||
      person.email.toLowerCase().includes(q) ||
      person.role.toLowerCase().includes(q) ||
      (person.groups || []).some((g) => g.toLowerCase().includes(q))
    )
  })

  const toggleUser = (id: string) => {
    if (selectedUserIds.includes(id)) {
      onSelectedUserIdsChange(selectedUserIds.filter((item) => item !== id))
    } else {
      onSelectedUserIdsChange([...selectedUserIds, id])
    }
  }

  const handleAddEmail = () => {
    const clean = emailInput.toLowerCase().trim()
    if (!clean || !clean.includes("@")) return
    if (!selectedEmails.includes(clean)) {
      onSelectedEmailsChange([...selectedEmails, clean])
    }
    setEmailInput("")
  }

  const selectedMeta = ACCESS_MODE_META[accessMode]

  return (
    <VStack align="stretch" gap="3.5">
      {/* 0. Meeting Type: Audio (Voice Only) vs Video (Camera Enabled) */}
      {onMeetingTypeChange && (
        <Box>
          <Text fontSize="12.5px" fontWeight="700" color="#334155" mb="1.5" display="block">
            Meeting Type
          </Text>
          <Flex gap="2.5">
            <Button
              type="button"
              flex="1"
              h="46px"
              borderRadius="11px"
              bg={meetingType === "audio" ? "#051B64" : "#F8FAFC"}
              color={meetingType === "audio" ? "#FFFFFF" : "#334155"}
              border="1.5px solid"
              borderColor={meetingType === "audio" ? "#051B64" : "#E2E8F0"}
              fontSize="13px"
              fontWeight="700"
              onClick={() => onMeetingTypeChange("audio")}
              _hover={{ bg: meetingType === "audio" ? "#0A257F" : "#F1F5F9" }}
            >
              <HStack gap="2">
                <MicIcon size={15} />
                <Box textAlign="left" lineHeight="1.2">
                  <Text fontSize="12.5px" fontWeight="800">
                    Audio
                  </Text>
                  <Text fontSize="10px" opacity={0.85} fontWeight="600">
                    Voice only
                  </Text>
                </Box>
              </HStack>
            </Button>

            <Button
              type="button"
              flex="1"
              h="46px"
              borderRadius="11px"
              bg={meetingType === "video" ? "#0F766E" : "#F8FAFC"}
              color={meetingType === "video" ? "#FFFFFF" : "#334155"}
              border="1.5px solid"
              borderColor={meetingType === "video" ? "#0F766E" : "#E2E8F0"}
              fontSize="13px"
              fontWeight="700"
              onClick={() => onMeetingTypeChange("video")}
              _hover={{ bg: meetingType === "video" ? "#115E59" : "#F1F5F9" }}
            >
              <HStack gap="2">
                <VideoIcon size={15} />
                <Box textAlign="left" lineHeight="1.2">
                  <Text fontSize="12.5px" fontWeight="800">
                    Video
                  </Text>
                  <Text fontSize="10px" opacity={0.85} fontWeight="600">
                    Camera enabled
                  </Text>
                </Box>
              </HStack>
            </Button>
          </Flex>

          {meetingType === "video" && onAllowParticipantVideoChange && (
            <Flex
              mt="2.5"
              justify="space-between"
              align="center"
              gap="3"
              p="3"
              borderRadius="10px"
              border="1px solid"
              borderColor={allowParticipantVideo ? "#99F6E4" : "#E2E8F0"}
              bg={allowParticipantVideo ? "#F0FDFA" : "#F8FAFC"}
            >
              <Box minW="0">
                <Text fontSize="12px" fontWeight="800" color="#0F172A">
                  Allow Participants to Turn On Camera
                </Text>
                <Text fontSize="11px" color="#475569">
                  {allowParticipantVideo
                    ? "Both host and participants can share camera video."
                    : "Only the host can turn on camera; attendees join with audio."}
                </Text>
              </Box>
              <HStack gap="2" flexShrink={0}>
                <Text
                  fontSize="11px"
                  fontWeight="800"
                  color={allowParticipantVideo ? "#0F766E" : "#64748B"}
                  minW="24px"
                  textAlign="right"
                >
                  {allowParticipantVideo ? "ON" : "OFF"}
                </Text>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowParticipantVideo}
                  aria-label="Allow participants to turn on camera"
                  onClick={() => onAllowParticipantVideoChange(!allowParticipantVideo)}
                  style={{
                    position: "relative",
                    width: "44px",
                    height: "24px",
                    borderRadius: "9999px",
                    border: "none",
                    padding: "2px",
                    cursor: "pointer",
                    backgroundColor: allowParticipantVideo ? "#0F766E" : "#CBD5E1",
                    transition: "background-color 0.2s ease",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      width: "20px",
                      height: "20px",
                      borderRadius: "9999px",
                      backgroundColor: "#FFFFFF",
                      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.25)",
                      transform: allowParticipantVideo ? "translateX(20px)" : "translateX(0px)",
                      transition: "transform 0.2s ease",
                    }}
                  />
                </button>
              </HStack>
            </Flex>
          )}
        </Box>
      )}

      {/* 1. Who can attend this meeting? (Dropdown) */}
      <Box>
        <Text as="label" fontSize="12.5px" fontWeight="700" color="#334155" mb="1.5" display="block">
          Who can attend this meeting?
        </Text>
        <select
          value={accessMode}
          onChange={(e) => onAccessModeChange(e.target.value as MeetingAccessMode)}
          style={{
            width: "100%",
            height: "44px",
            padding: "0 12px",
            fontSize: "13.5px",
            fontWeight: 600,
            color: "#0F172A",
            backgroundColor: "#FFFFFF",
            border: "1px solid #CBD5E1",
            borderRadius: "10px",
            outline: "none",
            cursor: "pointer",
          }}
        >
          {ACCESS_MODES.map((modeKey) => (
            <option key={modeKey} value={modeKey}>
              {ACCESS_MODE_META[modeKey].label}
            </option>
          ))}
        </select>
        <Text fontSize="11.5px" color="#64748B" mt="1.5">
          {selectedMeta.description}
        </Text>
      </Box>

      {/* 2. Selected Participants Picker */}
      {accessMode === "selected" && (
        <Box bg="#F5F3FF" border="1px solid #DDD6FE" borderRadius="12px" p="3.5">
          <Flex justify="space-between" align="center" mb="2">
            <HStack gap="1.5">
              <UsersIcon size={14} color="#6D28D9" />
              <Text fontSize="12px" fontWeight="800" color="#4C1D95">
                Allowed Participants ({selectedUserIds.length + selectedEmails.length} selected)
              </Text>
            </HStack>
          </Flex>

          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search registered admins, ESCOs, or staff..."
            size="sm"
            h="36px"
            px="3"
            bg="#FFFFFF"
            borderColor="#DDD6FE"
            borderRadius="8px"
            fontSize="12.5px"
            mb="2.5"
          />

          {loadingRoster ? (
            <HStack py="3" justify="center" gap="2">
              <Spinner size="xs" color="#6D28D9" />
              <Text fontSize="12px" color="#6D28D9">
                Loading I-IMPACT accounts...
              </Text>
            </HStack>
          ) : (
            <VStack
              align="stretch"
              gap="1.5"
              maxH="165px"
              overflowY="auto"
              mb="3"
              pr="1"
            >
              {filteredRoster.length === 0 ? (
                <Text fontSize="12px" color="#64748B" textAlign="center" py="2">
                  No matching accounts found.
                </Text>
              ) : (
                filteredRoster.map((person) => {
                  const checked = selectedUserIds.includes(person._id)
                  return (
                    <Flex
                      key={person._id}
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleUser(person._id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          toggleUser(person._id)
                        }
                      }}
                      align="center"
                      justify="space-between"
                      p="2"
                      borderRadius="8px"
                      bg={checked ? "#EDE9FE" : "#FFFFFF"}
                      border="1px solid"
                      borderColor={checked ? "#8B5CF6" : "#E2E8F0"}
                      cursor="pointer"
                    >
                      <Box minW="0">
                        <HStack gap="1.5" wrap="wrap">
                          <Text fontSize="12.5px" fontWeight="700" color="#0F172A">
                            {person.name}
                          </Text>
                          <Badge fontSize="9.5px" bg="#F1F5F9" color="#475569" px="1.5">
                            {person.role}
                          </Badge>
                          {(person.groups || []).map((grp) => (
                            <Badge key={grp} fontSize="9.5px" bg="#CCFBF1" color="#0F766E" px="1.5">
                              {grp}
                            </Badge>
                          ))}
                        </HStack>
                        <Text fontSize="11px" color="#64748B">
                          {person.email}
                        </Text>
                      </Box>

                      <Flex
                        w="20px"
                        h="20px"
                        borderRadius="md"
                        bg={checked ? "#6D28D9" : "#F8FAFC"}
                        border="1px solid"
                        borderColor={checked ? "#6D28D9" : "#CBD5E1"}
                        align="center"
                        justify="center"
                        flexShrink={0}
                      >
                        {checked && <CheckIcon size={12} color="#FFFFFF" />}
                      </Flex>
                    </Flex>
                  )
                })
              )}
            </VStack>
          )}

          {/* Add by registered account email */}
          <HStack gap="2">
            <Input
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleAddEmail()
                }
              }}
              placeholder="Or add participant email..."
              size="sm"
              h="34px"
              px="3"
              bg="#FFFFFF"
              borderColor="#DDD6FE"
              borderRadius="8px"
              fontSize="12px"
            />
            <Button
              type="button"
              size="xs"
              h="34px"
              px="3"
              bg="#6D28D9"
              color="#FFFFFF"
              borderRadius="8px"
              fontWeight="700"
              onClick={handleAddEmail}
            >
              Add
            </Button>
          </HStack>

          {selectedEmails.length > 0 && (
            <HStack gap="1.5" wrap="wrap" mt="2">
              {selectedEmails.map((em) => (
                <Badge
                  key={em}
                  bg="#FFFFFF"
                  color="#5B21B6"
                  border="1px solid #C4B5FD"
                  borderRadius="full"
                  px="2.5"
                  py="0.5"
                  fontSize="11px"
                  display="inline-flex"
                  alignItems="center"
                  gap="1"
                >
                  <Text>{em}</Text>
                  <button
                    type="button"
                    style={{
                      background: "transparent",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                    }}
                    onClick={() => onSelectedEmailsChange(selectedEmails.filter((x) => x !== em))}
                  >
                    <CloseIcon size={10} />
                  </button>
                </Badge>
              ))}
            </HStack>
          )}
        </Box>
      )}

      {/* 3. Waiting Room (Require Host Approval) with ON/OFF Toggle Switch by the Side */}
      <Flex
        justify="space-between"
        align="center"
        gap="3"
        p="3.5"
        borderRadius="11px"
        border="1px solid"
        borderColor={requireHostApproval ? "#149191" : "#E2E8F0"}
        bg={requireHostApproval ? "#F0FDFA" : "#F8FAFC"}
      >
        <Box minW="0">
          <HStack gap="1.5">
            <ShieldCheckIcon size={15} color={requireHostApproval ? "#0F766E" : "#64748B"} />
            <Text fontSize="13px" fontWeight="800" color="#0F172A">
              Waiting Room (Require Host Approval)
            </Text>
          </HStack>
          <Text fontSize="11.5px" color="#475569" mt="0.5">
            {requireHostApproval
              ? "Eligible attendees wait in the lobby until you approve them."
              : "Eligible attendees can join the ongoing call immediately."}
          </Text>
        </Box>

        <HStack gap="2" flexShrink={0}>
          <Text
            fontSize="11px"
            fontWeight="800"
            color={requireHostApproval ? "#0F766E" : "#64748B"}
            minW="24px"
            textAlign="right"
          >
            {requireHostApproval ? "ON" : "OFF"}
          </Text>
          <button
            type="button"
            role="switch"
            aria-checked={requireHostApproval}
            aria-label="Toggle Waiting Room host approval"
            onClick={() => onRequireHostApprovalChange(!requireHostApproval)}
            style={{
              position: "relative",
              width: "44px",
              height: "24px",
              borderRadius: "9999px",
              border: "none",
              padding: "2px",
              cursor: "pointer",
              backgroundColor: requireHostApproval ? "#0F766E" : "#CBD5E1",
              transition: "background-color 0.2s ease",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            <span
              style={{
                width: "20px",
                height: "20px",
                borderRadius: "9999px",
                backgroundColor: "#FFFFFF",
                boxShadow: "0 1px 3px rgba(15, 23, 42, 0.25)",
                transform: requireHostApproval ? "translateX(20px)" : "translateX(0px)",
                transition: "transform 0.2s ease",
              }}
            />
          </button>
        </HStack>
      </Flex>
    </VStack>
  )
}