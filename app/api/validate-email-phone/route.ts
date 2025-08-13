import { type NextRequest, NextResponse } from "next/server"

interface ValidationResult {
  status: "valid" | "invalid"
  confidence: number
  suggestions: string[]
  details: Record<string, any>
}

// Cache for training insights to improve performance
let trainingCache: any = null
let cacheTimestamp = 0
const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

export async function POST(request: NextRequest) {
  try {
    const { email, phone } = await request.json()

    // Get training insights for enhanced validation (with caching)
    const trainingInsights = await getTrainingInsights()

    const results: any = {}

    if (email) {
      results.emailResult = await validateEmailWithTraining(email, trainingInsights)
    }

    if (phone) {
      results.phoneResult = await validatePhoneWithTraining(phone, trainingInsights)
    }

    return NextResponse.json(results)
  } catch (error) {
    console.error("Validation error:", error)
    return NextResponse.json({ error: "Validation failed" }, { status: 500 })
  }
}

async function getTrainingInsights() {
  const now = Date.now()
  if (trainingCache && now - cacheTimestamp < CACHE_DURATION) {
    return trainingCache
  }

  try {
    const csvUrl =
      "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/mix%20valid%20invalid-NcBEvzy4e1zG8vUFFgbxxDQXwcQEU2.csv"
    const response = await fetch(csvUrl)
    const csvText = await response.text()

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

    const acceptedRecords = data.filter((row) => row["Custom Reason"] === "Accepted")
    const rejectedRecords = data.filter((row) => row["Custom Reason"] !== "Accepted")

    const validEmails = acceptedRecords.map((row) => row.email).filter((email) => email && email.includes("@"))
    const invalidEmails = rejectedRecords.map((row) => row.email).filter((email) => email && email.includes("@"))

    const validDomains = validEmails.map((email) => email.split("@")[1]?.toLowerCase()).filter(Boolean)
    const invalidDomains = invalidEmails.map((email) => email.split("@")[1]?.toLowerCase()).filter(Boolean)

    const domainStats = {}

    // Count valid domains
    validDomains.forEach((domain) => {
      if (!domainStats[domain]) domainStats[domain] = { valid: 0, invalid: 0 }
      domainStats[domain].valid++
    })

    // Count invalid domains
    invalidDomains.forEach((domain) => {
      if (!domainStats[domain]) domainStats[domain] = { valid: 0, invalid: 0 }
      domainStats[domain].invalid++
    })

    const domainConfidence = {}
    Object.entries(domainStats).forEach(([domain, stats]: [string, any]) => {
      const total = stats.valid + stats.invalid
      domainConfidence[domain] = total > 0 ? stats.valid / total : 0.5
    })

    const trustedDomains = Object.entries(domainConfidence)
      .filter(([, confidence]) => confidence >= 0.7)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 50)
      .map(([domain]) => domain)

    const suspiciousDomains = Object.entries(domainConfidence)
      .filter(([, confidence]) => confidence <= 0.3)
      .map(([domain]) => domain)

    const validPhones = acceptedRecords.map((row) => row.phone).filter(Boolean)
    const phonePatterns = {
      areaCodes: new Set(),
      formats: new Set(),
      lengths: {},
    }

    validPhones.forEach((phone) => {
      const cleaned = phone.replace(/\D/g, "")
      if (cleaned.length >= 10) {
        const areaCode = cleaned.length === 11 ? cleaned.substring(1, 4) : cleaned.substring(0, 3)
        phonePatterns.areaCodes.add(areaCode)
        phonePatterns.formats.add(phone.replace(/\d/g, "X"))
        phonePatterns.lengths[cleaned.length] = (phonePatterns.lengths[cleaned.length] || 0) + 1
      }
    })

    const insights = {
      trusted_domains: trustedDomains,
      suspicious_domains: suspiciousDomains,
      domain_confidence: domainConfidence,
      acceptance_rate: acceptedRecords.length / data.length,
      phone_patterns: {
        valid_area_codes: Array.from(phonePatterns.areaCodes),
        common_formats: Array.from(phonePatterns.formats),
        length_distribution: phonePatterns.lengths,
      },
      total_records: data.length,
    }

    trainingCache = insights
    cacheTimestamp = now

    return insights
  } catch (error) {
    console.error("Error getting training insights:", error)
    return {
      trusted_domains: [],
      suspicious_domains: [],
      domain_confidence: {},
      acceptance_rate: 0.5,
      phone_patterns: { valid_area_codes: [], common_formats: [], length_distribution: {} },
      total_records: 0,
    }
  }
}

async function validateEmailWithTraining(email: string, insights: any): Promise<ValidationResult> {
  const suggestions: string[] = []
  let confidence = 0
  let status: "valid" | "invalid" = "invalid"

  // Basic format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return {
      status: "invalid",
      confidence: 0,
      suggestions: ["Invalid email format"],
      details: { hasValidFormat: false },
    }
  }

  confidence += 35 // Base points for valid format

  const domain = email.split("@")[1]?.toLowerCase()
  const localPart = email.split("@")[0]

  if (insights.domain_confidence[domain] !== undefined) {
    const domainScore = insights.domain_confidence[domain] * 60 // Increased weight
    confidence += domainScore
    if (domainScore >= 42) {
      suggestions.push(
        `High-confidence domain (${Math.round(insights.domain_confidence[domain] * 100)}% acceptance rate)`,
      )
    } else {
      suggestions.push(
        `Low-confidence domain (${Math.round(insights.domain_confidence[domain] * 100)}% acceptance rate)`,
      )
    }
  } else if (insights.trusted_domains.includes(domain)) {
    confidence += 45 // Increased trusted domain boost
    suggestions.push("Domain found in trusted training data")
  } else if (insights.suspicious_domains.includes(domain)) {
    confidence -= 35 // Stronger penalty for suspicious domains
    suggestions.push("Domain flagged in training data")
  } else {
    confidence -= 10 // Stronger penalty for unknown domains
    suggestions.push("Domain not in training data")
  }

  const businessIndicators = [
    "company",
    "corp",
    "inc",
    "ltd",
    "llc",
    "group",
    "solutions",
    "services",
    "tech",
    "consulting",
    "partners",
    "associates",
    "enterprises",
  ]
  const personalDomains = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "icloud.com"]
  const disposableDomains = [
    "tempmail.org",
    "10minutemail.com",
    "guerrillamail.com",
    "mailinator.com",
    "throwaway.email",
    "temp-mail.org",
    "getnada.com",
  ]

  if (disposableDomains.some((d) => domain.includes(d))) {
    confidence -= 50 // Stronger penalty for disposable emails
    suggestions.push("Disposable email domain detected")
  } else if (personalDomains.includes(domain)) {
    confidence += 20 // Increased personal domain boost
    suggestions.push("Personal email domain")
  } else if (businessIndicators.some((indicator) => domain.includes(indicator))) {
    confidence += 35 // Increased business domain boost
    suggestions.push("Business email domain detected")
  } else if (domain.split(".").length >= 3) {
    confidence += 30 // Increased subdomain boost
    suggestions.push("Subdomain detected - likely business email")
  }

  const suspiciousPatterns = [
    "test",
    "fake",
    "spam",
    "noreply",
    "donotreply",
    "admin",
    "info",
    "support",
    "sales",
    "marketing",
    "temp",
    "temporary",
    "demo",
    "example",
  ]
  const localLower = localPart.toLowerCase()

  if (suspiciousPatterns.some((pattern) => localLower.includes(pattern))) {
    confidence -= 30 // Stronger penalty for suspicious patterns
    suggestions.push("Suspicious email pattern detected")
  }

  if (localPart.length < 3) {
    confidence -= 10
    suggestions.push("Very short local part")
  } else if (localPart.length > 30) {
    confidence -= 5
    suggestions.push("Unusually long local part")
  }

  if (/^[a-zA-Z0-9._-]+$/.test(localPart)) {
    confidence += 10
  } else {
    confidence -= 15
    suggestions.push("Contains unusual characters")
  }

  const trainingBoost = insights.acceptance_rate * 25 // Increased training influence
  confidence += trainingBoost

  if (confidence >= 90) {
    status = "valid"
  } else {
    status = "invalid"
  }

  return {
    status,
    confidence: Math.max(0, Math.min(100, Math.round(confidence))),
    suggestions,
    details: {
      domain,
      localPart,
      hasValidFormat: true,
      isInTrainingData: insights.trusted_domains.includes(domain),
      domainConfidence: insights.domain_confidence[domain] || null,
      trainingBoost: Math.round(trainingBoost),
    },
  }
}

async function validatePhoneWithTraining(phone: string, insights: any): Promise<ValidationResult> {
  const suggestions: string[] = []
  let confidence = 0
  let status: "valid" | "invalid" = "invalid"

  // Clean phone number
  const cleaned = phone.replace(/\D/g, "")

  if (cleaned.length < 10) {
    return {
      status: "invalid",
      confidence: 0,
      suggestions: ["Phone number too short"],
      details: { cleaned, length: cleaned.length },
    }
  }

  confidence += 30 // Base points for minimum length

  const lengthDistribution = insights.phone_patterns?.length_distribution || {}
  const mostCommonLength = Object.entries(lengthDistribution).sort(([, a], [, b]) => b - a)[0]?.[0]

  if (cleaned.length.toString() === mostCommonLength) {
    confidence += 35 // Increased training data match boost
    suggestions.push(`Matches most common format in training data (${cleaned.length} digits)`)
  } else if (cleaned.length === 10) {
    confidence += 30 // Increased standard format boost
    suggestions.push("Standard 10-digit format")
  } else if (cleaned.length === 11 && cleaned.startsWith("1")) {
    confidence += 35 // Increased international format boost
    suggestions.push("Valid international format with country code")
  } else if (cleaned.length === 11) {
    confidence += 25 // Increased 11-digit boost
    suggestions.push("11-digit format detected")
  } else {
    confidence -= 20 // Stronger penalty for non-standard length
    suggestions.push("Non-standard phone length")
  }

  const areaCode = cleaned.length === 11 ? cleaned.substring(1, 4) : cleaned.substring(0, 3)
  const validAreaCodes = insights.phone_patterns?.valid_area_codes || []

  if (validAreaCodes.includes(areaCode)) {
    confidence += 40 // Increased training area code boost
    suggestions.push("Area code found in training data")
  } else {
    const standardAreaCodes = [
      "201",
      "202",
      "203",
      "205",
      "206",
      "207",
      "208",
      "209",
      "210",
      "212",
      "213",
      "214",
      "215",
      "216",
      "217",
      "218",
      "219",
      "224",
      "225",
      "228",
      "229",
      "231",
      "234",
      "239",
      "240",
      "248",
      "251",
      "252",
      "253",
      "254",
      "256",
      "260",
      "262",
      "267",
      "269",
      "270",
      "276",
      "281",
      "301",
      "302",
      "303",
      "304",
      "305",
      "307",
      "308",
      "309",
      "310",
      "312",
      "313",
      "314",
      "315",
      "316",
      "317",
      "318",
      "319",
      "320",
      "321",
      "323",
      "325",
      "330",
      "331",
      "334",
      "336",
      "337",
      "339",
      "347",
      "351",
      "352",
      "360",
      "361",
      "386",
      "401",
      "402",
      "404",
      "405",
      "406",
      "407",
      "408",
      "409",
      "410",
      "412",
      "413",
      "414",
      "415",
      "417",
      "419",
      "423",
      "424",
      "425",
      "430",
      "432",
      "434",
      "435",
      "440",
      "443",
      "458",
      "469",
      "470",
      "475",
      "478",
      "479",
      "480",
      "484",
      "501",
      "502",
      "503",
      "504",
      "505",
      "507",
      "508",
      "509",
      "510",
      "512",
      "513",
      "515",
      "516",
      "517",
      "518",
      "520",
      "530",
      "540",
      "541",
      "551",
      "559",
      "561",
      "562",
      "563",
      "567",
      "570",
      "571",
      "573",
      "574",
      "575",
      "580",
      "585",
      "586",
      "601",
      "602",
      "603",
      "605",
      "606",
      "607",
      "608",
      "609",
      "610",
      "612",
      "614",
      "615",
      "616",
      "617",
      "618",
      "619",
      "620",
      "623",
      "626",
      "630",
      "631",
      "636",
      "641",
      "646",
      "650",
      "651",
      "660",
      "661",
      "662",
      "667",
      "678",
      "682",
      "701",
      "702",
      "703",
      "704",
      "706",
      "707",
      "708",
      "712",
      "713",
      "714",
      "715",
      "716",
      "717",
      "718",
      "719",
      "720",
      "724",
      "727",
      "731",
      "732",
      "734",
      "737",
      "740",
      "747",
      "754",
      "757",
      "760",
      "763",
      "765",
      "770",
      "772",
      "773",
      "774",
      "775",
      "781",
      "785",
      "786",
      "787",
      "801",
      "802",
      "803",
      "804",
      "805",
      "806",
      "808",
      "810",
      "812",
      "813",
      "814",
      "815",
      "816",
      "817",
      "818",
      "828",
      "830",
      "831",
      "832",
      "843",
      "845",
      "847",
      "848",
      "850",
      "856",
      "857",
      "858",
      "859",
      "860",
      "862",
      "863",
      "864",
      "865",
      "870",
      "872",
      "878",
      "901",
      "903",
      "904",
      "906",
      "907",
      "908",
      "909",
      "910",
      "912",
      "913",
      "914",
      "915",
      "916",
      "917",
      "918",
      "919",
      "920",
      "925",
      "928",
      "929",
      "931",
      "936",
      "937",
      "940",
      "941",
      "947",
      "949",
      "951",
      "952",
      "954",
      "956",
      "959",
      "970",
      "971",
      "972",
      "973",
      "978",
      "979",
      "980",
      "984",
      "985",
      "989",
    ]

    if (standardAreaCodes.includes(areaCode)) {
      confidence += 25 // Increased standard area code boost
      suggestions.push("Valid US area code")
    } else {
      confidence -= 25 // Stronger penalty for unrecognized area code
      suggestions.push("Unrecognized area code")
    }
  }

  const hasValidPattern = /^[1-9]\d{9,14}$/.test(cleaned)
  if (hasValidPattern) {
    confidence += 15
    suggestions.push("Valid phone number pattern")
  } else {
    confidence -= 20
    suggestions.push("Invalid phone number pattern")
  }

  if (/^(\d)\1{9,}$/.test(cleaned)) {
    confidence -= 45 // Stronger penalty for repeating digits
    suggestions.push("Suspicious repeating digits")
  } else if (/^(123456789|987654321|111111111|000000000)/.test(cleaned)) {
    confidence -= 40 // Stronger penalty for sequential patterns
    suggestions.push("Sequential or repeated digit pattern")
  }

  const trainingBoost = insights.acceptance_rate * 20 // Increased training influence
  confidence += trainingBoost

  if (confidence >= 90) {
    status = "valid"
  } else {
    status = "invalid"
  }

  return {
    status,
    confidence: Math.max(0, Math.min(100, Math.round(confidence))),
    suggestions,
    details: {
      cleaned,
      length: cleaned.length,
      areaCode,
      hasCountryCode: cleaned.length === 11 && cleaned.startsWith("1"),
      hasValidPattern,
      isAreaCodeInTraining: validAreaCodes.includes(areaCode),
      trainingBoost: Math.round(trainingBoost),
    },
  }
}
