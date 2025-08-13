import { NextResponse } from "next/server"

export async function GET() {
  try {
    // Fetch and analyze the CSV data
    const csvUrl =
      "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/mix%20valid%20invalid-NcBEvzy4e1zG8vUFFgbxxDQXwcQEU2.csv"
    const response = await fetch(csvUrl)
    const csvText = await response.text()

    // Parse CSV data
    const lines = csvText.split("\n")
    const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""))
    const data = lines
      .slice(1)
      .filter((line) => line.trim())
      .map((line) => {
        const values = line.split(",").map((v) => v.trim().replace(/"/g, ""))
        const row: any = {}
        headers.forEach((header, index) => {
          row[header] = values[index] || ""
        })
        return row
      })

    // Analyze patterns
    const totalRecords = data.length
    const acceptedRecords = data.filter((row) => row["Custom Reason"] === "Accepted")
    const acceptanceRate = acceptedRecords.length / totalRecords

    // Extract domain patterns
    const validEmails = acceptedRecords.map((row) => row.email).filter((email) => email && email.includes("@"))
    const invalidEmails = data
      .filter((row) => row["Custom Reason"] !== "Accepted")
      .map((row) => row.email)
      .filter((email) => email && email.includes("@"))

    const validDomains = validEmails.map((email) => email.split("@")[1]?.toLowerCase()).filter(Boolean)
    const invalidDomains = invalidEmails.map((email) => email.split("@")[1]?.toLowerCase()).filter(Boolean)

    // Count domain frequencies
    const validDomainCounts = validDomains.reduce(
      (acc, domain) => {
        acc[domain] = (acc[domain] || 0) + 1
        return acc
      },
      {} as Record<string, number>,
    )

    const invalidDomainCounts = invalidDomains.reduce(
      (acc, domain) => {
        acc[domain] = (acc[domain] || 0) + 1
        return acc
      },
      {} as Record<string, number>,
    )

    const trustedDomains = Object.entries(validDomainCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([domain]) => domain)

    const suspiciousDomains = Object.entries(invalidDomainCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([domain]) => domain)

    // Analyze phone patterns
    const validPhones = acceptedRecords.map((row) => row.phone).filter(Boolean)
    const invalidPhones = data
      .filter((row) => row["Custom Reason"] !== "Accepted")
      .map((row) => row.phone)
      .filter(Boolean)

    const phonePatterns = {
      valid: analyzePhonePatterns(validPhones),
      invalid: analyzePhonePatterns(invalidPhones),
    }

    const insights = {
      total_records: totalRecords,
      acceptance_rate: acceptanceRate,
      valid_domains: validDomains.slice(0, 20),
      invalid_domains: invalidDomains.slice(0, 20),
      email_validation_rules: {
        trusted_domains: trustedDomains,
        suspicious_domains: suspiciousDomains,
        min_domain_confidence: 0.7,
      },
      phone_validation_rules: {
        preferred_formats: ["international", "domestic_10"],
        min_length: 10,
        max_length: 15,
        valid_patterns: phonePatterns.valid,
        invalid_patterns: phonePatterns.invalid,
      },
    }

    return NextResponse.json(insights)
  } catch (error) {
    console.error("Error analyzing training data:", error)
    return NextResponse.json({ error: "Failed to analyze training data" }, { status: 500 })
  }
}

function analyzePhonePatterns(phones: string[]) {
  const patterns = {
    international: 0,
    domestic_10: 0,
    domestic_11: 0,
    other: 0,
  }

  phones.forEach((phone) => {
    const phoneStr = String(phone).replace(/\D/g, "")
    if (phoneStr.startsWith("1") && phoneStr.length === 11) {
      patterns.international++
    } else if (phoneStr.length === 10) {
      patterns.domestic_10++
    } else if (phoneStr.length === 11) {
      patterns.domestic_11++
    } else {
      patterns.other++
    }
  })

  return patterns
}
