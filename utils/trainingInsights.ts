interface TrainingInsights {
  total_records: number
  acceptance_rate: number
  valid_domains: string[]
  invalid_domains: string[]
  email_validation_rules: {
    trusted_domains: string[]
    suspicious_domains: string[]
    min_domain_confidence: number
  }
  phone_validation_rules: {
    preferred_formats: string[]
    min_length: number
    max_length: number
  }
}

export async function loadTrainingInsights(): Promise<TrainingInsights | null> {
  try {
    const response = await fetch("/api/training-insights")
    if (response.ok) {
      const insights = await response.json()
      return insights
    }
    return null
  } catch (error) {
    console.error("Failed to load training insights:", error)
    return null
  }
}
