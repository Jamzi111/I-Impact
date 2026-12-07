"use client"

import React, { useState, Suspense } from "react"
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  Input,
  Badge,
  Spinner,
} from "@chakra-ui/react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  LockIcon,
  MailIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
  ShieldIcon,
} from "@/components/icons"

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const from = searchParams.get("from") || "/admin"

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMessage(null)

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Authentication failed. Please check your credentials.")
      }

      // Hard redirect to load workspace with session cookies set
      const explicitFrom = searchParams.get("from")
      const target =
        explicitFrom || (data.admin?.role === "member" ? "/meet" : "/admin")
      window.location.href = target
    } catch (err: any) {
      console.error("Login submission error:", err)
      setErrorMessage(err.message || "An unexpected error occurred. Please try again.")
      setLoading(false)
    }
  }

  return (
    <Box minH="100vh" bg="#FFFFFF" position="relative">
      <Flex direction={{ base: "column", md: "row" }} minH="100vh">
        {/* ================= LEFT SIDE: Fixed Brand Showcase & Statement (Tablet & Desktop only) ================= */}
        <Box
          display={{ base: "none", md: "flex" }}
          w={{ md: "46%", lg: "44%", xl: "40%" }}
          h="100vh"
          position="fixed"
          top="0"
          left="0"
          bottom="0"
          zIndex={10}
          bg="linear-gradient(145deg, #020922 0%, #051B64 55%, #0B257A 100%)"
          color="white"
          p={{ md: "10", lg: "12", xl: "14" }}
          flexDirection="column"
          justifyContent="space-between"
          overflow="hidden"
        >
          {/* Subtle decorative background glows */}
          <Box
            position="absolute"
            top="-15%"
            left="-10%"
            w="450px"
            h="450px"
            borderRadius="full"
            bg="radial-gradient(circle, rgba(45, 212, 191, 0.15) 0%, transparent 70%)"
            pointerEvents="none"
          />
          <Box
            position="absolute"
            bottom="-15%"
            right="-10%"
            w="500px"
            h="500px"
            borderRadius="full"
            bg="radial-gradient(circle, rgba(20, 145, 145, 0.2) 0%, transparent 70%)"
            pointerEvents="none"
          />

          {/* Top: Logo & Portal Tag */}
          <Box position="relative" zIndex={1}>
            <HStack gap="3" align="center">
              <Box
                bg="white"
                px="3.5"
                py="2"
                borderRadius="12px"
                boxShadow="0 4px 14px rgba(0,0,0,0.2)"
                display="inline-flex"
                alignItems="center"
              >
                <Image
                  src="/iimpact-logo2.png"
                  alt="I-IMPACT Initiative Logo"
                  width={120}
                  height={34}
                  style={{ height: "28px", width: "auto", objectFit: "contain" }}
                  priority
                />
              </Box>

              <Badge
                bg="rgba(45, 212, 191, 0.15)"
                color="#2DD4BF"
                border="1px solid rgba(45, 212, 191, 0.3)"
                px="3"
                py="1"
                borderRadius="full"
                fontSize="11px"
                fontWeight="800"
                letterSpacing="0.08em"
                textTransform="uppercase"
              >
                ADMIN PORTAL
              </Badge>
            </HStack>
          </Box>

          {/* Middle: Reduced, concise welcome message & impact statement */}
          <Box position="relative" zIndex={1} my="auto" maxW="440px">
            <Text
              fontSize="12px"
              fontWeight="800"
              color="#2DD4BF"
              textTransform="uppercase"
              letterSpacing="0.1em"
              mb="2.5"
            >
              Leadership Workspace
            </Text>

            <Heading
              as="h1"
              fontSize={{ md: "28px", lg: "32px", xl: "36px" }}
              fontWeight="900"
              lineHeight="1.25"
              letterSpacing="-0.02em"
              color="#FFFFFF"
              mb="4"
            >
              Managing the Initiative&apos;s Impact.
            </Heading>

            <Text fontSize="15px" color="#CBD5E1" lineHeight="1.7">
              Oversee youth leadership cohorts, manage community programs, and guide verified transformation data across Nigeria.
            </Text>
          </Box>

          {/* Bottom: Confidentiality & Copyright */}
          <Box position="relative" zIndex={1} pt="5" borderTop="1px solid rgba(255,255,255,0.12)">
            <Text fontSize="12px" color="#94A3B8">
              &copy; {new Date().getFullYear()} I-IMPACT Initiative. Restricted administrative access.
            </Text>
          </Box>
        </Box>

        {/* ================= RIGHT SIDE: Scrollable Login Form ================= */}
        <Box
          ml={{ base: "0", md: "46%", lg: "44%", xl: "40%" }}
          w={{ base: "100%", md: "54%", lg: "56%", xl: "60%" }}
          minH="100vh"
          bg="#F8FAFC"
          display="flex"
          alignItems="center"
          justifyContent="center"
          position="relative"
          p={{ base: "5", sm: "8", md: "10", lg: "14", xl: "16" }}
          pt={{ base: "24", sm: "24", md: "10", lg: "14" }}
          overflowY="auto"
        >
          {/* Mobile-only Top Left Logo Header */}
          <Box
            display={{ base: "block", md: "none" }}
            position="absolute"
            top="0"
            left="0"
            p={{ base: "5", sm: "6" }}
            zIndex={10}
          >
            <HStack gap="2.5" align="center">
              <Link href="/">
                <Box
                  bg="white"
                  px="3"
                  py="1.5"
                  borderRadius="10px"
                  border="1px solid #E2E8F0"
                  display="inline-flex"
                  alignItems="center"
                  boxShadow="0 2px 8px rgba(0,0,0,0.05)"
                >
                  <Image
                    src="/iimpact-logo2.png"
                    alt="I-IMPACT Initiative Logo"
                    width={110}
                    height={30}
                    style={{ height: "26px", width: "auto", objectFit: "contain" }}
                    priority
                  />
                </Box>
              </Link>
              <Badge
                bg="rgba(5, 27, 100, 0.08)"
                color="#051B64"
                border="1px solid rgba(5, 27, 100, 0.15)"
                px="2.5"
                py="0.5"
                borderRadius="full"
                fontSize="10px"
                fontWeight="800"
                letterSpacing="0.06em"
                textTransform="uppercase"
              >
                ADMIN
              </Badge>
            </HStack>
          </Box>

          <Box w="full" maxW="440px" py={{ base: "4", sm: "8" }}>
            {/* Form Card */}
            <Box
              bg="white"
              borderRadius="20px"
              p={{ base: "6", sm: "9" }}
              border="1px solid #E2E8F0"
              boxShadow="0 10px 30px rgba(15, 23, 42, 0.05)"
            >
              {/* Header */}
              <VStack gap="1.5" align="flex-start" mb="6">
                <Heading as="h2" fontSize="22px" fontWeight="800" color="#0F172A">
                  Administrator Sign In
                </Heading>
                <Text fontSize="13.5px" color="#64748B">
                  Please enter your credentials to access the management portal.
                </Text>
              </VStack>

              {/* Error Notification */}
              {errorMessage && (
                <Box
                  bg="#FEF2F2"
                  border="1px solid #FECACA"
                  p="3.5"
                  borderRadius="10px"
                  mb="5"
                  color="#991B1B"
                  fontSize="13px"
                  fontWeight="600"
                >
                  {errorMessage}
                </Box>
              )}

              {/* Login Form */}
              <form onSubmit={handleSubmit}>
                <VStack gap="4.5" align="stretch">
                  {/* Email Address */}
                  <Box>
                    <Text as="label" fontSize="13px" fontWeight="700" color="#334155" mb="1.5" display="block">
                      Email address
                    </Text>
                    <Box position="relative">
                      <Box position="absolute" left="14px" top="13px" color="#94A3B8" pointerEvents="none">
                        <MailIcon size={16} />
                      </Box>
                      <Input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@i-impact.org"
                        pl="42px"
                        pr="14px"
                        h="46px"
                        fontSize="14px"
                        bg="#FFFFFF"
                        borderColor="#CBD5E1"
                        borderRadius="10px"
                        _focus={{ borderColor: "#051B64", boxShadow: "0 0 0 1px #051B64" }}
                      />
                    </Box>
                  </Box>

                  {/* Password */}
                  <Box>
                    <Text as="label" fontSize="13px" fontWeight="700" color="#334155" mb="1.5" display="block">
                      Password
                    </Text>
                    <Box position="relative">
                      <Box position="absolute" left="14px" top="13px" color="#94A3B8" pointerEvents="none">
                        <LockIcon size={16} />
                      </Box>
                      <Input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        pl="42px"
                        pr="44px"
                        h="46px"
                        fontSize="14px"
                        bg="#FFFFFF"
                        borderColor="#CBD5E1"
                        borderRadius="10px"
                        _focus={{ borderColor: "#051B64", boxShadow: "0 0 0 1px #051B64" }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        position="absolute"
                        right="8px"
                        top="8px"
                        p="1.5"
                        h="30px"
                        w="30px"
                        minW="auto"
                        color="#64748B"
                        _hover={{ color: "#0F172A", bg: "#F1F5F9" }}
                        borderRadius="md"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                      </Button>
                    </Box>
                  </Box>

                  {/* Remember Me & Forgot Password Row */}
                  <Flex justify="space-between" align="center" pt="0.5">
                    <HStack gap="2" as="label" cursor="pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        style={{
                          width: "16px",
                          height: "16px",
                          accentColor: "#051B64",
                          cursor: "pointer",
                          borderRadius: "4px",
                        }}
                      />
                      <Text fontSize="13px" color="#475569" fontWeight="600">
                        Remember me
                      </Text>
                    </HStack>

                    <Link
                      href="/admin/forgot-password"
                      style={{
                        fontSize: "13px",
                        color: "#051B64",
                        fontWeight: "700",
                        textDecoration: "none",
                      }}
                    >
                      Forgot password?
                    </Link>
                  </Flex>

                  {/* Sign In Button */}
                  <Button
                    type="submit"
                    w="full"
                    h="48px"
                    bg="#051B64"
                    color="white"
                    borderRadius="10px"
                    fontSize="14px"
                    fontWeight="700"
                    _hover={{ bg: "#0A2580" }}
                    _active={{ bg: "#031245" }}
                    boxShadow="0 4px 12px rgba(5, 27, 100, 0.2)"
                    disabled={loading}
                    mt="2"
                  >
                    {loading ? (
                      <HStack gap="2">
                        <Spinner size="xs" color="white" />
                        <Text>Authenticating...</Text>
                      </HStack>
                    ) : (
                      <HStack gap="2">
                        <Text>Sign in</Text>
                        <ArrowRightIcon size={15} />
                      </HStack>
                    )}
                  </Button>
                </VStack>
              </form>

              {/* Authorized Personnel Notice (Strictly No Public Registration) */}
              <Box
                mt="6"
                pt="5"
                borderTop="1px solid #F1F5F9"
                textAlign="center"
              >
                <HStack justify="center" gap="1.5" color="#64748B" mb="1">
                  <ShieldIcon size={14} color="#64748B" />
                  <Text fontSize="12px" fontWeight="700" textTransform="uppercase" letterSpacing="0.04em">
                    Restricted Environment
                  </Text>
                </HStack>
                <Text fontSize="12px" color="#64748B" lineHeight="1.5">
                  Authorized personnel only. Access is restricted to approved I&nbsp;IMPACT administrators.
                </Text>
              </Box>
            </Box>
          </Box>
        </Box>
      </Flex>
    </Box>
  )
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <Box
          minH="100vh"
          bg="#F8FAFC"
          display="flex"
          alignItems="center"
          justifyContent="center"
        >
          <HStack gap="3">
            <Spinner size="sm" color="#051B64" />
            <Text color="#051B64" fontSize="14px" fontWeight="600">
              Loading Administrator Portal...
            </Text>
          </HStack>
        </Box>
      }
    >
      <LoginForm />
    </Suspense>
  )
}
