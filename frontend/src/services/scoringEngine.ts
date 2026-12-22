import {
  CriterionScores,
  DifficultyLevel,
  EvidenceContribution,
  EvidenceItem,
  InterviewQuestion,
  QuestionCategory,
  SkillItem,
} from "../types";

export const SOURCE_WEIGHTS: Record<string, number> = {
  assessment: 0.35,
  project: 0.30,
  interview: 0.20,
  certification: 0.15,
  activity: 0.15,
};

export const DIFFICULTY_WEIGHTS: Record<DifficultyLevel, number> = {
  Easy: 0.8,
  Medium: 1.0,
  Hard: 1.2,
};

export function recencyMultiplier(dateStr: string, now: Date = new Date()): number {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 1.0;
  const diffDays = Math.max(0, (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 90) return 1.0;
  if (diffDays <= 180) return 0.9;
  if (diffDays <= 365) return 0.8;
  return 0.7;
}

/**
 * Recompute a skill's estimated_level, confidence_score, status, and breakdown
 * strictly from its verified/recorded evidence items. Never assumes a default 75.
 */
export function recalculateSkillFromEvidence(
  skill: SkillItem,
  evidenceItems: EvidenceItem[]
): SkillItem {
  const relevant = evidenceItems
    .filter((e) => e.skill_id === skill.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  if (relevant.length === 0) {
    return {
      ...skill,
      status: "INSUFFICIENT_EVIDENCE",
      status_label: "Not enough evidence",
      estimated_level: null,
      confidence_score: 0.0,
      coverage_tier: "NONE",
      evidence_count: 0,
      latest_evidence_date: null,
      evidence_breakdown: [],
      calculation_summary: "No evidence recorded. Missing data is never treated as zero mastery.",
    };
  }

  let weightedSum = 0;
  let totalWeight = 0;
  const categories = new Set<string>();

  const breakdown: EvidenceContribution[] = relevant.map((ev) => {
    const sw = SOURCE_WEIGHTS[ev.source_type] ?? 0.15;
    const rf = recencyMultiplier(ev.date);
    const ew = Math.round(sw * rf * 1000) / 1000;
    const wc = Math.round(ev.score * ew * 10) / 10;
    weightedSum += ev.score * ew;
    totalWeight += ew;
    categories.add(ev.source_type);

    return {
      id: ev.id,
      source_type: ev.source_type,
      title: ev.title,
      date: ev.date,
      raw_score: ev.score,
      source_weight: sw,
      recency_factor: rf,
      effective_weight: ew,
      weighted_contribution: wc,
      is_demo: ev.is_demo,
      is_self_reported: ev.is_self_reported,
    };
  });

  const estimated = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : null;
  const count = relevant.length;
  const catCount = categories.size;

  let confidence = 0.45;
  if (count >= 3 && catCount >= 2) confidence = 0.9;
  else if (count >= 2 && catCount >= 2) confidence = 0.85;
  else if (count >= 2) confidence = 0.75;
  else if (relevant[0].source_type === "assessment" || relevant[0].source_type === "project") {
    confidence = 0.65;
  }

  const isSparse = count === 1 && relevant[0].source_type === "interview";
  const status: SkillItem["status"] = isSparse ? "SPARSE_EVIDENCE" : "SUFFICIENT_EVIDENCE";
  const status_label = isSparse ? "Sparse evidence" : "Sufficient evidence";
  const coverage_tier: SkillItem["coverage_tier"] =
    confidence >= 0.8 ? "HIGH" : confidence >= 0.6 ? "MEDIUM" : "LOW";

  return {
    ...skill,
    status,
    status_label,
    estimated_level: estimated,
    confidence_score: confidence,
    coverage_tier,
    evidence_count: count,
    latest_evidence_date: relevant[0].date,
    evidence_breakdown: breakdown,
    calculation_summary: `Estimated at ${estimated}% from ${count} evidence record${count === 1 ? "" : "s"} across ${catCount} source type${catCount === 1 ? "" : "s"}.`,
  };
}

export function isBlankOrDontKnow(answer: string): boolean {
  const trimmed = answer.trim().toLowerCase();
  if (!trimmed) return true;
  const normalized = trimmed.replace(/[^a-z0-9\s']/g, "").trim();
  if (!normalized) return true;
  const dontKnowPhrases = [
    "i don't know",
    "i dont know",
    "idk",
    "no idea",
    "not sure",
    "i have no idea",
    "skip",
    "pass",
    "n/a",
    "na",
  ];
  return dontKnowPhrases.includes(normalized);
}

/**
 * Deterministic TypeScript scoring from AI-rated 0..5 criteria.
 */
export function calculateQuestionScore(
  category: QuestionCategory,
  criteria: CriterionScores,
  answerText: string
): number {
  if (isBlankOrDontKnow(answerText)) {
    return 0;
  }

  const clamp5 = (n: number) => Math.max(0, Math.min(5, Number(n) || 0));
  const accuracy = clamp5(criteria.accuracy);
  const relevance = clamp5(criteria.relevance);
  const clarity = clamp5(criteria.clarity);
  const examples = clamp5(criteria.examples);

  let score: number;
  if (category === "Behavioural") {
    score = 20 * (0.35 * examples + 0.30 * relevance + 0.25 * clarity + 0.10 * accuracy);
  } else {
    // Technical and Project-Based use technical weighting
    score = 20 * (0.45 * accuracy + 0.20 * relevance + 0.20 * clarity + 0.15 * examples);
  }

  // Hard caps per specification
  if (relevance <= 1) {
    score = Math.min(score, 30);
  }
  if (category !== "Behavioural" && accuracy <= 1) {
    score = Math.min(score, 40);
  }

  return Math.round(score * 10) / 10;
}

/**
 * Weighted session average: Easy=0.8, Medium=1.0, Hard=1.2.
 */
export function calculateSessionAverage(questions: InterviewQuestion[]): number | null {
  const scored = questions.filter((q) => !q.not_scored && q.score !== null && q.score !== undefined);
  if (scored.length === 0) return null;

  let weightedSum = 0;
  let totalWeight = 0;
  for (const q of scored) {
    const w = DIFFICULTY_WEIGHTS[q.difficulty] ?? 1.0;
    weightedSum += (q.score ?? 0) * w;
    totalWeight += w;
  }
  return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : null;
}

/**
 * Determine initial difficulty for a skill from its estimated level.
 * Below 50 -> Easy, 50..75 or unknown -> Medium, above 75 -> Hard.
 */
export function baseDifficultyForLevel(level: number | null): DifficultyLevel {
  if (level === null || level === undefined) return "Medium";
  if (level < 50) return "Easy";
  if (level <= 75) return "Medium";
  return "Hard";
}

/**
 * Adjust next difficulty for a skill after an interview score:
 * >= 80 raises difficulty; <= 40 lowers difficulty.
 */
export function nextDifficultyAfterScore(
  current: DifficultyLevel,
  score: number
): DifficultyLevel {
  if (score >= 80) {
    if (current === "Easy") return "Medium";
    return "Hard";
  }
  if (score <= 40) {
    if (current === "Hard") return "Medium";
    return "Easy";
  }
  return current;
}

export function lowerDifficulty(current: DifficultyLevel): DifficultyLevel {
  if (current === "Hard") return "Medium";
  return "Easy";
}
