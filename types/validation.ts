export interface ValidationResult {
  status: "valid" | "invalid" | "warning"
  confidence: number
  suggestions: string[]
  details: Record<string, any>
}

export interface BulkValidationResult {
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

export interface TrainingInsights {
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
