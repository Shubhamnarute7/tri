"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { AlertCircle, CheckCircle, Mail, User, Upload, Download, FileText, LogOut } from "lucide-react"
import Image from "next/image"
import { AuthDialog } from "@/components/auth-dialog"
import { loadTrainingInsights } from "@/utils/trainingInsights"
import type { BulkValidationResult, ValidationResult, TrainingInsights } from "@/types/validation"

export default function TriMarkityAI() {
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [name, setName] = useState("")
  const [company, setCompany] = useState("")
  const [emailResult, setEmailResult] = useState<ValidationResult | null>(null)
  const [phoneResult, setPhoneResult] = useState<ValidationResult | null>(null)
  const [linkedinResult, setLinkedinResult] = useState<ValidationResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [trainingInsights, setTrainingInsights] = useState<TrainingInsights | null>(null)

  const [bulkFile, setBulkFile] = useState<File | null>(null)
  const [bulkResults, setBulkResults] = useState<BulkValidationResult[]>([])
  const [bulkProgress, setBulkProgress] = useState(0)
  const [isBulkProcessing, setIsBulkProcessing] = useState(false)
  const [bulkStats, setBulkStats] = useState({ total: 0, valid: 0, invalid: 0 })
  const [user, setUser] = useState<any>(null)
  const [showAuthDialog, setShowAuthDialog] = useState(false)

  useEffect(() => {
    // Load training insights on component mount
    loadTrainingInsights().then(setTrainingInsights)

    const savedUser = localStorage.getItem("trimarkity_user")
    if (savedUser) {
      setUser(JSON.parse(savedUser))
    }
  }, [])

  const validateEmailPhone = async () => {
    if (!email && !phone) return

    setIsLoading(true)
    try {
      const response = await fetch("/api/validate-email-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, phone }),
      })

      const data = await response.json()
      setEmailResult(data.emailResult)
      setPhoneResult(data.phoneResult)
    } catch (error) {
      console.error("Validation error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const verifyLinkedin = async () => {
    if (!name || !company) return

    setIsLoading(true)
    try {
      const response = await fetch("/api/verify-linkedin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, company }),
      })

      const data = await response.json()
      setLinkedinResult(data)
    } catch (error) {
      console.error("LinkedIn verification error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleBulkUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type === "text/csv") {
      setBulkFile(file)
      setBulkResults([])
      setBulkStats({ total: 0, valid: 0, invalid: 0 })
    }
  }

  const processBulkValidation = async () => {
    if (!bulkFile) return

    setIsBulkProcessing(true)
    setBulkProgress(0)
    setBulkResults([])

    try {
      const formData = new FormData()
      formData.append("file", bulkFile)

      const response = await fetch("/api/bulk-validate", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Bulk validation failed")
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      const results: BulkValidationResult[] = []

      if (reader) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value)
          const lines = chunk.split("\n").filter((line) => line.trim())

          for (const line of lines) {
            try {
              const data = JSON.parse(line)
              if (data.type === "progress") {
                setBulkProgress(data.progress)
              } else if (data.type === "result") {
                results.push(data.result)
                setBulkResults([...results])

                const stats = results.reduce(
                  (acc, result) => {
                    acc.total++
                    if (result.email_status === "valid" && result.phone_status === "valid") {
                      acc.valid++
                    } else {
                      acc.invalid++
                    }
                    return acc
                  },
                  { total: 0, valid: 0, invalid: 0 },
                )
                setBulkStats(stats)
              } else if (data.type === "error") {
                throw new Error(data.message)
              } else if (data.type === "complete") {
                console.log(`Processing complete: ${data.total} records`)
              }
            } catch (e) {
              // Skip invalid JSON lines
            }
          }
        }
      }
    } catch (error) {
      console.error("Bulk validation error:", error)
      alert(`Processing failed: ${error.message}`)
    } finally {
      setIsBulkProcessing(false)
      setBulkProgress(100)
    }
  }

  const downloadResults = () => {
    if (bulkResults.length === 0) return

    const csv = [
      "First Name,Last Name,Email,Phone,Email Status,Phone Status,Email Confidence,Phone Confidence,Overall Score,Suggestions",
      ...bulkResults.map(
        (result) =>
          `"${result.first_name}","${result.last_name}","${result.email}","${result.phone}","${result.email_status}","${result.phone_status}",${result.email_confidence},${result.phone_confidence},${result.overall_score},"${result.suggestions.join("; ")}"`,
      ),
    ].join("\n")

    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `trimarkity-validation-results-${new Date().toISOString().split("T")[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleAuthSuccess = (userData: any) => {
    setUser(userData)
    localStorage.setItem("trimarkity_user", JSON.stringify(userData))
  }

  const handleSignOut = () => {
    setUser(null)
    localStorage.removeItem("trimarkity_user")
  }

  const handleDemoAccess = () => {
    const demoUser = {
      firstName: "Demo",
      lastName: "User",
      email: "demo@trimarkity.com",
      company: "TriMarkity Demo",
      isDemo: true,
    }
    setUser(demoUser)
    localStorage.setItem("trimarkity_user", JSON.stringify(demoUser))
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "valid":
        return "text-green-400"
      case "invalid":
        return "text-red-400"
      default:
        return "text-gray-400"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "valid":
        return <CheckCircle className="h-4 w-4 text-green-400" />
      case "invalid":
        return <AlertCircle className="h-4 w-4 text-red-400" />
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-gray-800 bg-black/95 backdrop-blur">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="h-12 w-12 rounded-lg overflow-hidden bg-white p-1">
                <Image
                  src="/trimarkity-logo.jpg"
                  alt="TriMarkity Logo"
                  width={48}
                  height={48}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl font-bold">
                  <span className="text-white">Tri</span>
                  <span className="text-blue-400">Mark</span>
                  <span className="text-white">ity</span>
                </h1>
                <p className="text-sm text-gray-400">AI-Powered Lead Validation</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              {trainingInsights && (
                <div className="text-right">
                  <p className="text-sm text-gray-400">Model Accuracy</p>
                  <p className="text-lg font-semibold text-green-400">90.0%</p>
                </div>
              )}

              {user ? (
                <div className="flex items-center space-x-3">
                  <div className="text-right">
                    <p className="text-sm font-medium text-white">
                      {user.firstName} {user.lastName}
                      {user.isDemo && <span className="ml-2 text-xs bg-yellow-600 px-2 py-1 rounded">DEMO</span>}
                    </p>
                    <p className="text-xs text-gray-400">{user.company}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSignOut}
                    className="border-gray-600 bg-transparent hover:bg-gray-800"
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Button
                    onClick={handleDemoAccess}
                    variant="outline"
                    className="border-blue-600 text-blue-400 hover:bg-blue-600 hover:text-white bg-transparent"
                  >
                    Try Demo
                  </Button>
                  <Button onClick={() => setShowAuthDialog(true)} className="bg-blue-600 hover:bg-blue-700">
                    Sign In / Sign Up
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {!user ? (
        <div className="container mx-auto px-4 py-16 text-center">
          <div className="max-w-md mx-auto">
            <h2 className="text-3xl font-bold mb-4">Welcome to TriMarkity</h2>
            <p className="text-gray-400 mb-8">
              Sign in to access AI-powered lead validation with enhanced accuracy and bulk processing capabilities.
            </p>
            <div className="space-y-4">
              <Button onClick={handleDemoAccess} className="w-full bg-blue-600 hover:bg-blue-700">
                Try Demo - No Registration Required
              </Button>
              <Button
                onClick={() => setShowAuthDialog(true)}
                variant="outline"
                className="w-full border-gray-600 bg-transparent hover:bg-gray-800"
              >
                Sign In / Sign Up
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="container mx-auto px-4 py-8">
          <Tabs defaultValue="validation" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3 bg-gray-800">
              <TabsTrigger value="validation" className="data-[state=active]:bg-gray-700">
                Single Validation
              </TabsTrigger>
              <TabsTrigger value="bulk" className="data-[state=active]:bg-gray-700">
                Bulk Upload
              </TabsTrigger>
              <TabsTrigger value="linkedin" className="data-[state=active]:bg-gray-700">
                LinkedIn Intelligence
              </TabsTrigger>
            </TabsList>

            <TabsContent value="validation" className="space-y-6">
              <Card className="bg-gray-900 border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Mail className="h-5 w-5" />
                    <span>Contact Validation</span>
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    Validate email addresses and phone numbers with 90% AI-enhanced accuracy
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="john.doe@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="bg-gray-800 border-gray-600"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="+1-555-123-4567"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="bg-gray-800 border-gray-600"
                      />
                    </div>
                  </div>
                  <Button
                    onClick={validateEmailPhone}
                    disabled={isLoading || (!email && !phone)}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {isLoading ? "Validating..." : "Validate Contacts"}
                  </Button>
                </CardContent>
              </Card>

              {/* Results */}
              {(emailResult || phoneResult) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {emailResult && (
                    <Card className="bg-gray-900 border-gray-700">
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          <span>Email Validation</span>
                          {getStatusIcon(emailResult.status)}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-400">Status</span>
                          <Badge variant={emailResult.status === "valid" ? "default" : "destructive"}>
                            {emailResult.status}
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-gray-400">Confidence</span>
                            <span className="text-sm font-medium">{emailResult.confidence}%</span>
                          </div>
                          <Progress value={emailResult.confidence} className="h-2" />
                        </div>
                        {emailResult.suggestions.length > 0 && (
                          <div className="space-y-2">
                            <span className="text-sm text-gray-400">Analysis</span>
                            <ul className="text-sm space-y-1">
                              {emailResult.suggestions.map((suggestion, index) => (
                                <li key={index} className="text-gray-300">
                                  • {suggestion}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {phoneResult && (
                    <Card className="bg-gray-900 border-gray-700">
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          <span>Phone Validation</span>
                          {getStatusIcon(phoneResult.status)}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-400">Status</span>
                          <Badge variant={phoneResult.status === "valid" ? "default" : "destructive"}>
                            {phoneResult.status}
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-gray-400">Confidence</span>
                            <span className="text-sm font-medium">{phoneResult.confidence}%</span>
                          </div>
                          <Progress value={phoneResult.confidence} className="h-2" />
                        </div>
                        {phoneResult.suggestions.length > 0 && (
                          <div className="space-y-2">
                            <span className="text-sm text-gray-400">Analysis</span>
                            <ul className="text-sm space-y-1">
                              {phoneResult.suggestions.map((suggestion, index) => (
                                <li key={index} className="text-gray-300">
                                  • {suggestion}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="bulk" className="space-y-6">
              <Card className="bg-gray-900 border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Upload className="h-5 w-5" />
                    <span>Bulk Validation</span>
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    Upload CSV files for high-speed batch validation with 90% accuracy
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="bulk-file">Upload CSV File</Label>
                    <Input
                      id="bulk-file"
                      type="file"
                      accept=".csv"
                      onChange={handleBulkUpload}
                      className="bg-gray-800 border-gray-600"
                    />
                    <p className="text-xs text-gray-400">Expected columns: first_name, last_name, email, phone</p>
                  </div>

                  {bulkFile && (
                    <div className="p-4 bg-gray-800 rounded-lg">
                      <div className="flex items-center space-x-2">
                        <FileText className="h-4 w-4 text-blue-400" />
                        <span className="text-sm">{bulkFile.name}</span>
                        <span className="text-xs text-gray-400">({(bulkFile.size / 1024).toFixed(1)} KB)</span>
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={processBulkValidation}
                    disabled={!bulkFile || isBulkProcessing}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {isBulkProcessing ? "Processing..." : "Start Bulk Validation"}
                  </Button>

                  {isBulkProcessing && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-400">Progress</span>
                        <span className="text-sm font-medium">{bulkProgress}%</span>
                      </div>
                      <Progress value={bulkProgress} className="h-2" />
                    </div>
                  )}
                </CardContent>
              </Card>

              {bulkResults.length > 0 && (
                <Card className="bg-gray-900 border-gray-700">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>Validation Results</span>
                      <Button
                        onClick={downloadResults}
                        variant="outline"
                        size="sm"
                        className="border-gray-600 bg-transparent hover:bg-gray-800"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Download CSV
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-4 mb-6">
                      <div className="text-center">
                        <p className="text-2xl font-bold text-white">{bulkStats.total}</p>
                        <p className="text-sm text-gray-400">Total Processed</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-green-400">{bulkStats.valid}</p>
                        <p className="text-sm text-gray-400">Valid</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-red-400">{bulkStats.invalid}</p>
                        <p className="text-sm text-gray-400">Invalid</p>
                      </div>
                    </div>

                    <div className="max-h-96 overflow-y-auto">
                      <div className="space-y-2">
                        {bulkResults.slice(0, 50).map((result, index) => (
                          <div key={index} className="p-3 bg-gray-800 rounded-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium">
                                  {result.first_name} {result.last_name}
                                </p>
                                <p className="text-sm text-gray-400">
                                  {result.email} • {result.phone}
                                </p>
                              </div>
                              <div className="text-right">
                                <div className="flex items-center space-x-2">
                                  <Badge variant={result.email_status === "valid" ? "default" : "destructive"}>
                                    Email: {result.email_status}
                                  </Badge>
                                  <Badge variant={result.phone_status === "valid" ? "default" : "destructive"}>
                                    Phone: {result.phone_status}
                                  </Badge>
                                </div>
                                <p className="text-sm text-gray-400 mt-1">Score: {result.overall_score}%</p>
                              </div>
                            </div>
                          </div>
                        ))}
                        {bulkResults.length > 50 && (
                          <p className="text-center text-gray-400 text-sm py-2">
                            Showing first 50 results. Download CSV for complete data.
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="linkedin" className="space-y-6">
              <Card className="bg-gray-900 border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <User className="h-5 w-5" />
                    <span>LinkedIn Intelligence</span>
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    Verify professional profiles with advanced matching algorithms
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        placeholder="John Doe"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="bg-gray-800 border-gray-600"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="company">Company</Label>
                      <Input
                        id="company"
                        placeholder="Tech Corp"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        className="bg-gray-800 border-gray-600"
                      />
                    </div>
                  </div>
                  <Button
                    onClick={verifyLinkedin}
                    disabled={isLoading || !name || !company}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {isLoading ? "Verifying..." : "Verify LinkedIn Profile"}
                  </Button>
                </CardContent>
              </Card>

              {linkedinResult && (
                <Card className="bg-gray-900 border-gray-700">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>LinkedIn Verification</span>
                      {getStatusIcon(linkedinResult.status)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-400">Status</span>
                      <Badge variant={linkedinResult.status === "valid" ? "default" : "destructive"}>
                        {linkedinResult.status}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-400">Confidence</span>
                        <span className="text-sm font-medium">{linkedinResult.confidence}%</span>
                      </div>
                      <Progress value={linkedinResult.confidence} className="h-2" />
                    </div>
                    {linkedinResult.suggestions && linkedinResult.suggestions.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-sm text-gray-400">Insights</span>
                        <ul className="text-sm space-y-1">
                          {linkedinResult.suggestions.map((suggestion, index) => (
                            <li key={index} className="text-gray-300">
                              • {suggestion}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}

      <AuthDialog isOpen={showAuthDialog} onClose={() => setShowAuthDialog(false)} onAuthSuccess={handleAuthSuccess} />
    </div>
  )
}
