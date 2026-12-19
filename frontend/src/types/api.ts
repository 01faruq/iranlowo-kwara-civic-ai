export type LanguageCode = 'en' | 'yo' | 'pcm'

export type ProgramStatus =
  | 'OPEN'
  | 'PERIODIC_CYCLES'
  | 'PREPARING_OPENING'
  | 'CLOSED'

export type ProgramCategory =
  | 'trader_support'
  | 'youth_artisan_grant'
  | 'msme_grant'
  | 'education_bursary'
  | 'civic_id_prerequisite'

export interface LocalizedSummary {
  en: string
  yo: string
  pcm: string
}

export interface ProgramRules {
  allowed_citizen_types: string[]
  requires_kwara_residency: boolean
  requires_kwara_indigene: boolean
  requires_physical_location: boolean
  min_years_informal: number
  min_years_formal_cac: number
  requires_cac: boolean
  requires_nin: boolean
  requires_bank_account: boolean
  requires_kwasrra_id: boolean
  recommended_kwasrra_id: boolean
  requires_business_plan: boolean
  requires_tertiary_enrollment: boolean
  excludes_online_only: boolean
  excludes_prior_ng_cares_beneficiary: boolean
  requires_government_owned_institution: boolean
}

export interface Program {
  id: string
  name: string
  short_name: string
  agency: string
  category: ProgramCategory
  status: ProgramStatus
  status_note: string
  application_deadline: string | null
  fee_ngn: 0
  official_urls: string[]
  official_office: string
  official_email: string | null
  last_verified: string
  rules: ProgramRules
  required_documents: string[]
  localized_summary: LocalizedSummary
}

export interface ProgramRegistry {
  schema_version: string
  last_registry_audit: string
  state: string
  disclaimer: string
  programs: Program[]
}

export interface HealthResponse {
  status: 'ok'
  programs_loaded: number
  demo_safe_mode: boolean
  eval_last_pass_rate: string | null
}

export type MatchStatus =
  | 'ELIGIBLE'
  | 'CONDITIONAL'
  | 'CLOSED_WAITLIST'
  | 'INELIGIBLE'

export interface CitizenProfile {
  citizen_type: string | null
  state_of_residence: string | null
  location_lga: string | null
  is_kwara_resident: boolean | null
  is_kwara_indigene: boolean | null
  has_physical_shop: boolean | null
  is_online_only: boolean | null
  years_operating: number | null
  has_cac: boolean | null
  has_smedan_or_state_reg: boolean | null
  staff_count: number | null
  has_nin: boolean | null
  has_bank_account: boolean | null
  has_kwasrra_id: boolean | null
  has_business_plan: boolean | null
  is_tertiary_student: boolean | null
  is_government_owned_institution: boolean | null
  has_admission_letter: boolean | null
  prior_ng_cares_beneficiary: boolean | null
  has_shop_photo: boolean | null
  has_rent_or_utility_receipt: boolean | null
  requested_program_query: string | null
  as_of_date: string | null
  business_type?: string | null
  locality?: string | null
  docs_owned?: string[]
  missing_docs?: string[]
  funding_goal?: string | null
}

export interface ProgramMatch {
  program_id: string
  program_name: string
  program_status: ProgramStatus
  status_note: string
  match_status: MatchStatus
  passed_rules: string[]
  failed_rules: string[]
  missing_prerequisites: string[]
  official_urls: string[]
  fee_ngn: 0
  last_verified: string
  required_documents: string[]
}

export type IntakeStatus = 'NEEDS_MORE_INFO' | 'COMPLETE'

export type InteractionNotice =
  | 'ok'
  | 'greeting'
  | 'out_of_context'
  | 'unclear_audio'
  | 'scam_redirect'

export interface IntakeResponse {
  session_id: string
  transcript: string
  extracted_profile: CitizenProfile
  status: IntakeStatus
  next_question_localized: string | null
  next_question_english: string | null
  quick_replies: string[]
  audio_url: string | null
  matches: ProgramMatch[]
  abstained: boolean
  abstention_reason: string | null
  recommended_program_ids: string[]
  official_fallback_urls: string[]
  demo_fallback_used: boolean
  english_gloss?: string | null
  spoken_summary_localized?: string | null
  spoken_summary_english?: string | null
  audio_clip_id?: string | null
  missing_slots?: string[]
  interaction_notice?: InteractionNotice
  next_missing_slot?: string | null
  intake_step?: number
  intake_total_steps?: number
}

export type ScamVerdict =
  | 'SCAM_HIGH_RISK'
  | 'SUSPICIOUS'
  | 'VERIFIED_OFFICIAL'
  | 'UNVERIFIED_PROCEED_WITH_CAUTION'

export type RuleSeverity = 'HIGH' | 'MEDIUM' | 'LOW'

export interface TriggeredRule {
  code: string
  severity: RuleSeverity
  detail: string
}

export interface ScamCheckResponse {
  verdict: ScamVerdict
  risk_score: number
  extracted_urls: string[]
  triggered_rules: TriggeredRule[]
  localized_warning: string
  safe_alternative_urls: string[]
  audio_url: string | null
  english_gloss?: string | null
}

export type QualityIssue =
  | 'TOO_BLURRY'
  | 'TOO_DARK'
  | 'OVEREXPOSED_GLARE'
  | 'INVALID_IMAGE'

export type OverallDocumentStatus =
  | 'READY'
  | 'NEEDS_FIXES'
  | 'UNREADABLE_RETAKE'

export type DocumentType =
  | 'nin_slip'
  | 'kwasrra_id'
  | 'passport_photo'
  | 'lga_citizenship_certificate'
  | 'admission_letter'
  | 'student_id_card'
  | 'nakss_dues_receipt'
  | 'bank_account_proof'
  | 'business_plan'
  | 'shop_photo'
  | 'rent_receipt'
  | 'utility_bill'
  | 'business_registration'
  | 'unknown'

export interface ImageQualityResult {
  passed: boolean
  laplacian_variance: number
  mean_brightness: number
  issue: QualityIssue | null
  detail: string | null
}

export interface DocumentFileResult {
  filename: string
  quality_check: ImageQualityResult
  doc_type: DocumentType | null
  holder_name: string | null
  date_visible: string | null
  id_present: boolean | null
  confidence: number | null
  llm_skipped: boolean
}

export interface DocumentVerifyResponse {
  program_id: string
  program_name: string
  overall_status: OverallDocumentStatus
  files: DocumentFileResult[]
  name_consistency_issues: string[]
  missing_required_docs: string[]
  localized_guidance: string
  demo_fallback_used: boolean
  english_gloss?: string | null
}

export type ChecklistStatus = 'READY' | 'ACTION_NEEDED' | 'WAITLIST'

export interface ChecklistItem {
  item: string
  status: ChecklistStatus
  action_step: string
}

export interface PackGenerateRequest {
  session_id: string
  program_id: string
  oral_story: string
  language: LanguageCode
  funding_goal?: string | null
  verified_doc_types?: string[]
}

export interface PackGenerateResponse {
  session_id: string
  program_id: string
  program_name: string
  formal_english_summary: string
  checklist: ChecklistItem[]
  official_urls: string[]
  whatsapp_share_text: string
  demo_fallback_used: boolean
}
