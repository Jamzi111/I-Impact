"use client"

import React, { useState, useEffect, useCallback } from "react"
import {
  Box,
  Container,
  Heading,
  Text,
  Button,
  Flex,
  HStack,
  VStack,
  SimpleGrid,
  Badge,
  Input,
  Spinner,
} from "@chakra-ui/react"
import {
  BanknoteIcon,
  RefreshCwIcon,
  CheckCircleIcon,
  HeartIcon,
} from "@/components/icons"

interface DonationRecord {
  _id: string
  reference: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  amount: number
  currency: "NGN" | "USD" | "GBP"
  frequency: "once" | "monthly"
  designationLabel: string
  isAnonymous: boolean
  isDedication: boolean
  dedicationName?: string
  status: "pending" | "success" | "failed" | "abandoned"
  channel?: string
  isRenewal?: boolean
  paidAt?: string
  createdAt: string
}

interface DonationSummary {
  totalCount: number
  successfulCount: number
  monthlyChampionsCount: number
  totalsByCurrency: {
    NGN: number
    USD: number
    GBP: number
  }
}

const CURRENCY_SYMBOL: Record<string, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
}

export default function AdminDonationsPage() {
  const [donations, setDonations] = useState<DonationRecord[]>([])
  const [summary, setSummary] = useState<DonationSummary>({
    totalCount: 0,
    successfulCount: 0,
    monthlyChampionsCount: 0,
    totalsByCurrency: { NGN: 0, USD: 0, GBP: 0 },
  })
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "pending" | "failed">("all")
  const [freqFilter, setFreqFilter] = useState<"all" | "monthly" | "once">("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const fetchDonations = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const res = await fetch("/api/admin/donations")
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load donations.")
      }
      setDonations(data.donations || [])
      if (data.summary) setSummary(data.summary)
    } catch (err: any) {
      setErrorMessage(err?.message || "Unable to load donations from MongoDB.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDonations()
  }, [fetchDonations])

  const filtered = donations.filter((d) => {
    if (statusFilter !== "all" && d.status !== statusFilter) return false
    if (freqFilter !== "all" && d.frequency !== freqFilter) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const fullName = `${d.firstName} ${d.lastName}`.toLowerCase()
      return (
        fullName.includes(q) ||
        d.email.toLowerCase().includes(q) ||
        d.reference.toLowerCase().includes(q) ||
        d.designationLabel.toLowerCase().includes(q)
      )
    }
    return true
  })

  return (
    <Box minH="100vh" bg="#F8FAFC" color="#0F172A" pb="20">
      {/* Page Header */}
      <Box
        bg="linear-gradient(135deg, #051B64 0%, #0a2a7a 100%)"
        color="white"
        py="6"
        px={{ base: "4", md: "8" }}
        borderBottom="1px solid rgba(255,255,255,0.1)"
      >
        <Container maxW="1300px">
          <Flex justify="space-between" align="center" wrap="wrap" gap="4">
            <HStack gap="3">
              <Box bg="rgba(20,145,145,0.3)" p="2.5" borderRadius="xl">
                <BanknoteIcon size={22} color="#34D399" />
              </Box>
              <Box>
                <Heading fontSize={{ base: "lg", md: "xl" }} fontWeight="800" color="white">
                  Donations &amp; Finance
                </Heading>
                <Text fontSize="xs" color="whiteAlpha.800">
                  Live Paystack contributions, recurring Monthly Champions &amp; receipts
                </Text>
              </Box>
            </HStack>

            <Button
              size="sm"
              bg="rgba(255,255,255,0.14)"
              color="white"
              border="1px solid rgba(255,255,255,0.22)"
              _hover={{ bg: "rgba(255,255,255,0.22)" }}
              px="3.5"
              borderRadius="lg"
              onClick={fetchDonations}
              disabled={loading}
            >
              <HStack gap="2">
                <RefreshCwIcon size={14} />
                <Text fontSize="xs" fontWeight="700">
                  Refresh
                </Text>
              </HStack>
            </Button>
          </Flex>
        </Container>
      </Box>

      <Container maxW="1300px" py="8" px={{ base: "4", md: "8" }}>
        {errorMessage && (
          <Box
            bg="#FEF2F2"
            border="1px solid #FECACA"
            color="#991B1B"
            p="4"
            borderRadius="xl"
            mb="6"
            fontSize="sm"
            fontWeight="600"
          >
            {errorMessage}
          </Box>
        )}

        {/* Summary KPI Cards */}
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap="4" mb="8">
          <Box bg="white" p="5" borderRadius="2xl" border="1px solid #E2E8F0">
            <Text fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase" mb="1">
              Total Raised (NGN)
            </Text>
            <Heading fontSize="24px" fontWeight="900" color="#051B64">
              ₦{summary.totalsByCurrency.NGN.toLocaleString()}
            </Heading>
            {(summary.totalsByCurrency.USD > 0 || summary.totalsByCurrency.GBP > 0) && (
              <Text fontSize="xs" color="#059669" fontWeight="700" mt="1">
                {summary.totalsByCurrency.USD > 0 ? `$${summary.totalsByCurrency.USD.toLocaleString()} USD ` : ""}
                {summary.totalsByCurrency.GBP > 0 ? `£${summary.totalsByCurrency.GBP.toLocaleString()} GBP` : ""}
              </Text>
            )}
          </Box>

          <Box bg="white" p="5" borderRadius="2xl" border="1px solid #E2E8F0">
            <HStack gap="1.5" mb="1">
              <CheckCircleIcon size={14} color="#059669" />
              <Text fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                Verified Donations
              </Text>
            </HStack>
            <Heading fontSize="24px" fontWeight="900" color="#0F172A">
              {summary.successfulCount}
            </Heading>
            <Text fontSize="xs" color="#64748B" mt="1">
              Out of {summary.totalCount} initiated
            </Text>
          </Box>

          <Box bg="white" p="5" borderRadius="2xl" border="1px solid #E2E8F0">
            <HStack gap="1.5" mb="1">
              <HeartIcon size={14} color="#059669" />
              <Text fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                Monthly Champions
              </Text>
            </HStack>
            <Heading fontSize="24px" fontWeight="900" color="#059669">
              {summary.monthlyChampionsCount}
            </Heading>
            <Text fontSize="xs" color="#64748B" mt="1">
              Active recurring supporters
            </Text>
          </Box>

          <Box bg="white" p="5" borderRadius="2xl" border="1px solid #E2E8F0">
            <Text fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase" mb="1">
              Payment Gateway
            </Text>
            <Heading fontSize="20px" fontWeight="800" color="#0F172A">
              Paystack Live
            </Heading>
            <Text fontSize="xs" color="#059669" fontWeight="600" mt="1">
              Auto-receipts via Resend enabled
            </Text>
          </Box>
        </SimpleGrid>

        {/* Filters & Search */}
        <Box bg="white" p="4" borderRadius="2xl" border="1px solid #E2E8F0" mb="6">
          <Flex justify="space-between" align="center" wrap="wrap" gap="3">
            <HStack gap="2" wrap="wrap">
              {(["all", "success", "pending", "failed"] as const).map((s) => (
                <Button
                  key={s}
                  size="xs"
                  px="3"
                  h="30px"
                  borderRadius="full"
                  bg={statusFilter === s ? "#051B64" : "#F1F5F9"}
                  color={statusFilter === s ? "white" : "#475569"}
                  fontWeight="700"
                  textTransform="capitalize"
                  onClick={() => setStatusFilter(s)}
                >
                  {s === "all" ? "All Statuses" : s}
                </Button>
              ))}

              <Box w="1px" h="20px" bg="#E2E8F0" mx="1" />

              {(["all", "monthly", "once"] as const).map((f) => (
                <Button
                  key={f}
                  size="xs"
                  px="3"
                  h="30px"
                  borderRadius="full"
                  bg={freqFilter === f ? "#059669" : "#F1F5F9"}
                  color={freqFilter === f ? "white" : "#475569"}
                  fontWeight="700"
                  onClick={() => setFreqFilter(f)}
                >
                  {f === "all" ? "All Types" : f === "monthly" ? "Monthly" : "One-Time"}
                </Button>
              ))}
            </HStack>

            <Input
              placeholder="Search donor, email, or reference..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              maxW={{ base: "100%", md: "300px" }}
              h="36px"
              px="3.5"
              fontSize="sm"
              bg="#F8FAFC"
              borderColor="#CBD5E1"
              borderRadius="lg"
            />
          </Flex>
        </Box>

        {/* Donations Table */}
        <Box bg="white" borderRadius="2xl" border="1px solid #E2E8F0" overflowX="auto">
          {loading ? (
            <VStack py="16" gap="3">
              <Spinner size="md" color="#051B64" />
              <Text fontSize="sm" color="#64748B">
                Loading donation transactions...
              </Text>
            </VStack>
          ) : filtered.length === 0 ? (
            <VStack py="16" gap="2" px="4" textAlign="center">
              <Text fontSize="md" fontWeight="700" color="#334155">
                No matching donations found
              </Text>
              <Text fontSize="sm" color="#64748B">
                Contributions submitted on /donate via Paystack will appear here automatically.
              </Text>
            </VStack>
          ) : (
            <Box as="table" w="100%" style={{ borderCollapse: "collapse" }}>
              <Box as="thead" bg="#F8FAFC" borderBottom="1px solid #E2E8F0">
                <Box as="tr">
                  <Box as="th" textAlign="left" py="3.5" px="4" fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                    Donor
                  </Box>
                  <Box as="th" textAlign="left" py="3.5" px="4" fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                    Amount
                  </Box>
                  <Box as="th" textAlign="left" py="3.5" px="4" fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                    Frequency
                  </Box>
                  <Box as="th" textAlign="left" py="3.5" px="4" fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                    Designation
                  </Box>
                  <Box as="th" textAlign="left" py="3.5" px="4" fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                    Status
                  </Box>
                  <Box as="th" textAlign="left" py="3.5" px="4" fontSize="xs" fontWeight="700" color="#64748B" textTransform="uppercase">
                    Reference &amp; Date
                  </Box>
                </Box>
              </Box>
              <Box as="tbody">
                {filtered.map((item) => {
                  const sym = CURRENCY_SYMBOL[item.currency] || item.currency
                  const statusColor =
                    item.status === "success"
                      ? { bg: "#ECFDF5", color: "#047857" }
                      : item.status === "pending"
                      ? { bg: "#FEF3C7", color: "#B45309" }
                      : { bg: "#FEF2F2", color: "#B91C1C" }

                  return (
                    <Box as="tr" key={item._id} borderBottom="1px solid #F1F5F9" _hover={{ bg: "#F8FAFC" }}>
                      <Box as="td" py="3.5" px="4">
                        <Text fontSize="sm" fontWeight="700" color="#0F172A">
                          {item.firstName} {item.lastName}
                          {item.isAnonymous && (
                            <Badge ml="2" bg="#F1F5F9" color="#475569" fontSize="10px">
                              Anonymous
                            </Badge>
                          )}
                        </Text>
                        <Text fontSize="xs" color="#64748B">
                          {item.email}
                        </Text>
                      </Box>

                      <Box as="td" py="3.5" px="4">
                        <Text fontSize="sm" fontWeight="800" color="#051B64">
                          {sym}
                          {item.amount.toLocaleString()} {item.currency}
                        </Text>
                        {item.channel && (
                          <Text fontSize="11px" color="#64748B" textTransform="capitalize">
                            via {item.channel.replace("_", " ")}
                          </Text>
                        )}
                      </Box>

                      <Box as="td" py="3.5" px="4">
                        <Badge
                          bg={item.frequency === "monthly" ? "#EFF6FF" : "#F1F5F9"}
                          color={item.frequency === "monthly" ? "#1D4ED8" : "#475569"}
                          px="2.5"
                          py="0.5"
                          borderRadius="full"
                          fontSize="11px"
                          fontWeight="700"
                        >
                          {item.frequency === "monthly"
                            ? item.isRenewal
                              ? "Monthly Renewal"
                              : "Monthly Champion"
                            : "One-Time"}
                        </Badge>
                      </Box>

                      <Box as="td" py="3.5" px="4" maxW="240px">
                        <Text fontSize="xs" color="#334155" fontWeight="600">
                          {item.designationLabel}
                        </Text>
                      </Box>

                      <Box as="td" py="3.5" px="4">
                        <Badge
                          bg={statusColor.bg}
                          color={statusColor.color}
                          px="2.5"
                          py="0.5"
                          borderRadius="full"
                          fontSize="11px"
                          fontWeight="800"
                          textTransform="uppercase"
                        >
                          {item.status}
                        </Badge>
                      </Box>

                      <Box as="td" py="3.5" px="4">
                        <Text fontSize="xs" fontFamily="monospace" fontWeight="700" color="#334155">
                          {item.reference}
                        </Text>
                        <Text fontSize="11px" color="#64748B">
                          {new Date(item.paidAt || item.createdAt).toLocaleString()}
                        </Text>
                      </Box>
                    </Box>
                  )
                })}
              </Box>
            </Box>
          )}
        </Box>
      </Container>
    </Box>
  )
}
