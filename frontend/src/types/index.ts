export type ThemeMode = "light" | "dark";
export type AppViewMode = "landing" | "onboarding" | "app";
export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type QuestionCategory = "Technical" | "Behavioural" | "Project-Based";

export interface Student {
  id: string;
  name: string;
  email: string;
  university: string;
  major: string;
  graduation_year: number;
  bio: string;
  target_role_id?: string;
  target_role_title?: string;
  is_demo?: boolean;
  is_self_reported?: boolean;
}

export interface RoleRequirement {
  skill_id: string;
  skill_name?: string;
  importance: "Critical" | "High" | "Medium";
  weight: number;
  target_score: number;
}

export interface Role {
  id: string;
  title: string;
  department: string;
  description: string;
  is_custom: boolean;
  is_demo?: boolean;
  requirements: RoleRequirement[];
}

export interface EvidenceContribution {
  id: string;
  source_type: string;
  title: string;
  date: string;
  raw_score: number;
  source_weight: number;
  recency_factor: number;
  effective_weight: number;
  weighted_contribution: number;
  is_demo?: boolean;
  is_self_reported?: boolean;
}

export interface SkillItem {
  id: string;
  name: string;
  category: string;
  description: string;
  status: "INSUFFICIENT_EVIDENCE" | "SPARSE_EVIDENCE" | "SUFFICIENT_EVIDENCE";
  status_label: string;
  estimated_level: number | null;
  confidence_score: number;
  coverage_tier: "NONE" | "LOW" | "MEDIUM" | "HIGH";
  evidence_count: number;
  latest_evidence_date: string | null;
  next_difficulty?: DifficultyLevel;
  evidence_breakdown: EvidenceContribution[];
  calculation_summary: string;
}

export interface Assessment {
  id: string;
  student_id: string;
  title: string;
  assessment_type: string;
  subject: string;
  date: string;
  raw_score: number;
  max_score: number;
  normalized_score: number;
  notes?: string;
  is_demo?: boolean;
  is_self_reported?: boolean;
  mapped_skills: {
    skill_id: string;
    skill_name: string;
    contribution_weight: number;
  }[];
}

export interface Project {
  id: string;
  student_id: string;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  tools: string;
  role_title: string;
  repository_url: string;
  live_url: string;
  personal_contribution: string;
  demonstrated_level: number;
  is_demo?: boolean;
  is_self_reported?: boolean;
  is_github_import?: boolean;
  mapped_skills: {
    skill_id: string;
    skill_name: string;
    contribution_weight: number;
  }[];
}

export interface EvidenceItem {
  id: string;
  student_id: string;
  skill_id: string;
  skill_name?: string;
  source_type: "assessment" | "project" | "interview" | "certification" | "activity";
  source_id?: string;
  title: string;
  score: number;
  date: string;
  notes?: string;
  is_demo?: boolean;
  is_self_reported?: boolean;
}

export interface CriterionScores {
  accuracy: number;
  relevance: number;
  clarity: number;
  examples: number;
  accuracy_quote: string;
  relevance_quote: string;
  clarity_quote: string;
  examples_quote: string;
}

export interface InterviewQuestion {
  id: string;
  skill_id: string;
  skill_name: string;
  question_text: string;
  category: QuestionCategory;
  difficulty: DifficultyLevel;
  concept: string;
  expected_key_points: string[];
  hint: string;
  is_fallback_question?: boolean;
  is_followup?: boolean;
  student_answer?: string | null;
  score?: number | null;
  not_scored?: boolean;
  criterion_scores?: CriterionScores | null;
  strongest_line?: string | null;
  weakest_line?: string | null;
  better_sample_answer?: string | null;
  feedback_clarity?: string | null;
  feedback_relevance?: string | null;
  feedback_examples?: string | null;
  feedback_technical?: string | null;
  next_steps?: string | null;
}

export interface ConceptHistoryEntry {
  concept: string;
  skill_id: string;
  asked_at: string;
}

export interface InterviewSession {
  id: string;
  student_id: string;
  target_role_id?: string;
  target_role: string;
  target_skill_id?: string | null;
  mode: string;
  overall_score: number | null;
  summary: string;
  provider_used: string;
  is_fallback: boolean;
  created_at: string;
  is_demo?: boolean;
  questions: InterviewQuestion[];
}

export interface ActionItem {
  id: string;
  student_id: string;
  skill_id?: string | null;
  skill_name?: string | null;
  role_id?: string | null;
  source?: string;
  title: string;
  description: string;
  reason: string;
  task: string;
  estimated_time: string;
  completion_criteria: string;
  priority: "High" | "Medium" | "Low";
  status: "Not Started" | "In Progress" | "Completed";
  completed_at?: string | null;
  created_at: string;
  is_demo?: boolean;
  is_self_reported?: boolean;
}

export interface RecentActivityItem {
  id: string;
  type: "assessment" | "project" | "interview" | "action";
  title: string;
  detail: string;
  date: string;
  is_demo?: boolean;
  is_self_reported?: boolean;
}

export interface ProgressSnapshot {
  date: string;
  readiness_score: number;
  evidence_coverage: number;
  measured_skills_count: number;
  total_skills_count: number;
}

export interface RoleSkillMetric {
  skill_id: string;
  skill_name: string;
  importance: "Critical" | "High" | "Medium";
  role_weight: number;
  target_score: number;
  estimated_level: number | null;
  status: string;
  status_label: string;
  confidence_score: number;
  evidence_count: number;
  latest_evidence_date: string | null;
  is_measured: boolean;
  gap_to_target: number | null;
  contribution_to_readiness: number | null;
}

export interface ResumeProfile {
  raw_text: string;
  extracted_skills: string[];
  project_summary: string;
  updated_at: string;
  is_self_reported: boolean;
}

export interface JobMatchAnalysis {
  job_title: string;
  job_description: string;
  match_percentage: number;
  matched_skills: string[];
  missing_skills: string[];
  keyword_coverage: number;
  suggestions: string[];
  analyzed_at: string;
}

export interface WeeklyPlanDay {
  day: string;
  focus_skill: string;
  activity_type: "Study" | "Project" | "Interview Drill" | "Review";
  task: string;
  duration_mins: number;
  completed: boolean;
}

export interface DashboardData {
  student: Student;
  target_role: Role;
  readiness_score: number;
  is_provisional: boolean;
  evidence_coverage: number;
  total_required_skills: number;
  measured_skills_count: number;
  unmeasured_skills_count: number;
  skills_with_insufficient_evidence: RoleSkillMetric[];
  strongest_skills: RoleSkillMetric[];
  priority_improvement_areas: RoleSkillMetric[];
  all_role_skills: RoleSkillMetric[];
  next_best_step: ActionItem | null;
  next_best_actions: ActionItem[];
  recent_activity: RecentActivityItem[];
  progress_history: ProgressSnapshot[];
  scoring_audit: {
    formula: string;
    source_weights: Record<string, string>;
    recency_multipliers: Record<string, string>;
    calculation_steps: string[];
    note: string;
  };
  disclaimer: string;
}
