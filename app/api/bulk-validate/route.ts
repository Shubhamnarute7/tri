import type { NextRequest } from "next/server"

interface CSVRow {
  first_name: string
  last_name: string
  email: string
  phone: string
}

interface ValidationResult {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  email_status: "valid" | "invalid" | "warning"
  phone_status: "valid" | "invalid" | "warning"
  email_confidence: number
  phone_confidence: number
  overall_score: number
  suggestions: string[]
}

async function getTrainingInsights() {
  try {
    const response = await fetch(
      "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/mix%20valid%20invalid-NcBEvzy4e1zG8vUFFgbxxDQXwcQEU2.csv",
    )
    const csvText = await response.text()
    const lines = csvText.split("\n").slice(1) // Skip header

    const trustedDomains = new Set<string>()
    const suspiciousDomains = new Set<string>()
    const validPhonePatterns = new Set<string>()
    let acceptedCount = 0
    let totalCount = 0

    for (const line of lines) {
      if (!line.trim()) continue
      const [customReason, firstName, lastName, email, phone] = line.split(",").map((s) => s.replace(/"/g, "").trim())

      totalCount++
      if (customReason.toLowerCase() === "accepted") {
        acceptedCount++
        if (email && email.includes("@")) {
          const domain = email.split("@")[1]?.toLowerCase()
          if (domain) trustedDomains.add(domain)
        }
        if (phone) {
          const cleanPhone = phone.replace(/\D/g, "")
          if (cleanPhone.length >= 10) {
            validPhonePatterns.add(cleanPhone.substring(0, 3)) // Area code pattern
          }
        }
      } else {
        if (email && email.includes("@")) {
          const domain = email.split("@")[1]?.toLowerCase()
          if (domain) suspiciousDomains.add(domain)
        }
      }
    }

    return {
      acceptanceRate: acceptedCount / totalCount,
      trustedDomains: Array.from(trustedDomains),
      suspiciousDomains: Array.from(suspiciousDomains),
      validPhonePatterns: Array.from(validPhonePatterns),
    }
  } catch (error) {
    console.error("Failed to load training insights:", error)
    return {
      acceptanceRate: 0.7,
      trustedDomains: [],
      suspiciousDomains: [],
      validPhonePatterns: [],
    }
  }
}

function validateEmail(
  email: string,
  trainingData: any,
): { status: "valid" | "invalid" | "warning"; confidence: number; suggestions: string[] } {
  const suggestions: string[] = []
  let confidence = 50

  // Basic format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return { status: "invalid", confidence: 10, suggestions: ["Invalid email format"] }
  }

  const domain = email.split("@")[1]?.toLowerCase()

  // Training data insights
  if (trainingData.trustedDomains.includes(domain)) {
    confidence += 30
    suggestions.push("Domain found in accepted records")
  } else if (trainingData.suspiciousDomains.includes(domain)) {
    confidence -= 20
    suggestions.push("Domain found in rejected records")
  }

  // Enhanced validation rules
  const commonDomains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com"]
  const businessDomains = ["company.com", "corp.com", "inc.com", "ltd.com"]

  if (commonDomains.includes(domain)) {
    confidence += 10
  } else if (businessDomains.some((bd) => domain.includes(bd.split(".")[0]))) {
    confidence += 15
    suggestions.push("Business domain detected")
  }

  // Suspicious patterns
  if (email.includes("..") || email.includes("--")) {
    confidence -= 15
    suggestions.push("Suspicious character patterns detected")
  }

  // Disposable email detection
  const disposableDomains = ["tempmail.org", "10minutemail.com", "guerrillamail.com"]
  if (disposableDomains.includes(domain)) {
    confidence -= 30
    suggestions.push("Disposable email domain detected")
  }

  confidence = Math.max(0, Math.min(100, confidence))

  let status: "valid" | "invalid" | "warning" = "warning"
  if (confidence >= 75) status = "valid"
  else if (confidence <= 30) status = "invalid"

  return { status, confidence, suggestions }
}

function validatePhone(
  phone: string,
  trainingData: any,
): { status: "valid" | "invalid" | "warning"; confidence: number; suggestions: string[] } {
  const suggestions: string[] = []
  let confidence = 50

  const cleanPhone = phone.replace(/\D/g, "")

  // Length validation
  if (cleanPhone.length < 10) {
    return { status: "invalid", confidence: 10, suggestions: ["Phone number too short"] }
  }
  if (cleanPhone.length > 15) {
    return { status: "invalid", confidence: 10, suggestions: ["Phone number too long"] }
  }

  // Training data insights
  const areaCode = cleanPhone.substring(0, 3)
  if (trainingData.validPhonePatterns.includes(areaCode)) {
    confidence += 25
    suggestions.push("Area code found in accepted records")
  }

  // US/Canada validation
  if (cleanPhone.length === 10 || (cleanPhone.length === 11 && cleanPhone.startsWith("1"))) {
    confidence += 20

    const actualAreaCode = cleanPhone.length === 11 ? cleanPhone.substring(1, 4) : cleanPhone.substring(0, 3)
    const validAreaCodes = [
      "201",
      "202",
      "203",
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
      "226",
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
      "283",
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
      "564",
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

    if (validAreaCodes.includes(actualAreaCode)) {
      confidence += 15
      suggestions.push("Valid US/Canada area code")
    } else {
      confidence -= 10
      suggestions.push("Unrecognized area code")
    }
  }

  // Pattern validation
  if (/^(\d)\1{9,}$/.test(cleanPhone)) {
    confidence -= 30
    suggestions.push("Suspicious repeating digits")
  }

  confidence = Math.max(0, Math.min(100, confidence))

  let status: "valid" | "invalid" | "warning" = "warning"
  if (confidence >= 75) status = "valid"
  else if (confidence <= 30) status = "invalid"

  return { status, confidence, suggestions }
}

function parseCSV(csvText: string): CSVRow[] {
  const lines = csvText.split("\n")
  if (lines.length < 2) return []

  const headers = lines[0].split(",").map((h) => h.trim().replace(/['"]/g, "").toLowerCase())
  const rows: CSVRow[] = []

  const getColumnValue = (values: string[], possibleNames: string[]) => {
    for (const name of possibleNames) {
      const index = headers.findIndex((h) => h.includes(name))
      if (index !== -1 && values[index]) {
        return values[index].trim().replace(/['"]/g, "")
      }
    }
    return ""
  }

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const values = []
    let current = ""
    let inQuotes = false

    for (let j = 0; j < line.length; j++) {
      const char = line[j]
      if (char === '"') {
        inQuotes = !inQuotes
      } else if (char === "," && !inQuotes) {
        values.push(current.trim())
        current = ""
      } else {
        current += char
      }
    }
    values.push(current.trim())

    const firstName = getColumnValue(values, ["first_name", "firstname", "first", "fname"])
    const lastName = getColumnValue(values, ["last_name", "lastname", "last", "lname"])
    const email = getColumnValue(values, ["email", "email_address", "mail"])
    const phone = getColumnValue(values, ["phone", "phone_number", "mobile", "tel"])

    if (email || phone) {
      rows.push({
        first_name: firstName,
        last_name: lastName,
        email: email,
        phone: phone,
      })
    }
  }

  return rows
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return new Response(JSON.stringify({ error: "No file provided" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      return new Response(JSON.stringify({ error: "Please upload a CSV file" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    const csvText = await file.text()
    const rows = parseCSV(csvText)

    if (rows.length === 0) {
      return new Response(JSON.stringify({ error: "No valid data found in CSV. Please check the format." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    const trainingData = await getTrainingInsights()

    // Create a readable stream for real-time progress updates
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      start(controller) {
        const processRows = async () => {
          const results: ValidationResult[] = []
          const batchSize = 20 // Increased batch size for better performance

          for (let i = 0; i < rows.length; i += batchSize) {
            const batch = rows.slice(i, i + batchSize)

            // Process batch in parallel for speed
            const batchResults = await Promise.all(
              batch.map(async (row, batchIndex) => {
                const globalIndex = i + batchIndex

                const emailValidation = validateEmail(row.email, trainingData)
                const phoneValidation = validatePhone(row.phone, trainingData)

                const overallScore = Math.round(emailValidation.confidence * 0.6 + phoneValidation.confidence * 0.4)

                const result: ValidationResult = {
                  id: `${globalIndex + 1}`,
                  first_name: row.first_name,
                  last_name: row.last_name,
                  email: row.email,
                  phone: row.phone,
                  email_status: emailValidation.status,
                  phone_status: phoneValidation.status,
                  email_confidence: emailValidation.confidence,
                  phone_confidence: phoneValidation.confidence,
                  overall_score: overallScore,
                  suggestions: [...emailValidation.suggestions, ...phoneValidation.suggestions],
                }

                return result
              }),
            )

            results.push(...batchResults)

            // Send progress update
            const progress = Math.min(100, Math.round(((i + batchSize) / rows.length) * 100))
            controller.enqueue(encoder.encode(JSON.stringify({ type: "progress", progress }) + "\n"))

            // Send batch results
            for (const result of batchResults) {
              controller.enqueue(encoder.encode(JSON.stringify({ type: "result", result }) + "\n"))
            }

            await new Promise((resolve) => setTimeout(resolve, 10))
          }

          controller.enqueue(encoder.encode(JSON.stringify({ type: "complete", total: results.length }) + "\n"))
          controller.close()
        }

        processRows().catch((error) => {
          console.error("Processing error:", error)
          controller.enqueue(encoder.encode(JSON.stringify({ type: "error", message: error.message }) + "\n"))
          controller.close()
        })
      },
    })

    return new Response(stream, {
      headers: {
        "Content-Type": "application/json",
        "Transfer-Encoding": "chunked",
      },
    })
  } catch (error) {
    console.error("Bulk validation error:", error)
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }
}
