import {
  ConceptHistoryEntry,
  DifficultyLevel,
  QuestionCategory,
  Role,
  SkillItem,
} from "../types";
import { baseDifficultyForLevel } from "./scoringEngine";

export interface QuestionSlot {
  skill_id: string;
  skill_name: string;
  category: QuestionCategory;
  difficulty: DifficultyLevel;
  priority: number;
  recent_concepts: string[];
}

export interface FallbackQuestionEntry {
  skill_id: string;
  category: QuestionCategory;
  difficulty: DifficultyLevel;
  concept: string;
  question: string;
  expected_key_points: string[];
  hint: string;
}

/**
 * Calculate question priority per skill:
 * gap = max(0, target - level) / target
 * need = max(0.05, 0.6 * gap + 0.4 * (1 - confidence))   [or 1 if unmeasured]
 * priority = roleWeight * need
 */
export function computeSkillPriority(
  roleWeight: number,
  targetScore: number,
  skill: SkillItem | undefined
): { priority: number; gap: number; need: number } {
  const isUnmeasured = !skill || skill.estimated_level === null;
  if (isUnmeasured) {
    const need = 1.0;
    return { priority: roleWeight * need, gap: 1.0, need };
  }
  const level = skill.estimated_level ?? 0;
  const gap = targetScore > 0 ? Math.max(0, targetScore - level) / targetScore : 0;
  const need = Math.max(0.05, 0.6 * gap + 0.4 * (1 - skill.confidence_score));
  return {
    priority: Math.round(roleWeight * need * 1000) / 1000,
    gap,
    need,
  };
}

/**
 * Filter concepts asked within the last 30 days.
 */
export function getRecentConceptsForSkill(
  skillId: string,
  history: ConceptHistoryEntry[],
  now: Date = new Date()
): string[] {
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return history
    .filter((h) => {
      if (h.skill_id !== skillId) return false;
      const t = new Date(h.asked_at).getTime();
      return !Number.isNaN(t) && now.getTime() - t <= thirtyDaysMs;
    })
    .map((h) => h.concept);
}

/**
 * Build 5 question slots from highest-priority role skills:
 * - Max 2 per skill
 * - At least 1 Behavioural and 1 Project-Based
 */
export function buildInterviewPlan(
  role: Role,
  skills: SkillItem[],
  conceptHistory: ConceptHistoryEntry[],
  focusSkillId?: string,
  totalQuestions = 5
): QuestionSlot[] {
  const ranked = role.requirements
    .map((req) => {
      const sk = skills.find((s) => s.id === req.skill_id);
      const { priority } = computeSkillPriority(req.weight, req.target_score, sk);
      const boost = focusSkillId && req.skill_id === focusSkillId ? 10 : 0;
      const difficulty: DifficultyLevel =
        sk?.next_difficulty || baseDifficultyForLevel(sk?.estimated_level ?? null);
      return {
        skill_id: req.skill_id,
        skill_name: req.skill_name || sk?.name || req.skill_id,
        priority: priority + boost,
        difficulty,
        recent_concepts: getRecentConceptsForSkill(req.skill_id, conceptHistory),
      };
    })
    .sort((a, b) => b.priority - a.priority);

  if (ranked.length === 0) return [];

  const slots: QuestionSlot[] = [];
  const counts: Record<string, number> = {};

  // Round 1 & 2: pick highest-priority skills, max 2 per skill
  let safety = 0;
  while (slots.length < totalQuestions && safety < 20) {
    safety++;
    let addedInPass = false;
    for (const item of ranked) {
      if (slots.length >= totalQuestions) break;
      const used = counts[item.skill_id] || 0;
      if (used < 2) {
        counts[item.skill_id] = used + 1;
        slots.push({
          skill_id: item.skill_id,
          skill_name: item.skill_name,
          category: "Technical",
          difficulty: item.difficulty,
          priority: item.priority,
          recent_concepts: item.recent_concepts,
        });
        addedInPass = true;
      }
    }
    if (!addedInPass) break;
  }

  // Ensure at least 1 Behavioural and 1 Project-Based
  if (slots.length >= 2) {
    // Prefer communication skill for Behavioural if present
    const commIdx = slots.findIndex((s) => s.skill_id === "skill-communication");
    const behavIdx = commIdx !== -1 ? commIdx : slots.length - 1;
    slots[behavIdx].category = "Behavioural";

    const projIdx = slots.findIndex((_, idx) => idx !== behavIdx);
    if (projIdx !== -1) {
      slots[projIdx].category = "Project-Based";
    }
  } else if (slots.length === 1) {
    slots[0].category = "Technical";
  }

  return slots;
}

export const FALLBACK_QUESTION_BANK: FallbackQuestionEntry[] = [
  {
    skill_id: "skill-ds-algo",
    category: "Technical",
    difficulty: "Easy",
    concept: "array-vs-linked-list",
    question: "Compare an array (dynamic array) and a linked list. When would you choose one over the other?",
    expected_key_points: [
      "O(1) random index access in arrays vs O(n) traversal in linked lists",
      "Cache locality and contiguous memory in arrays",
      "O(1) insertion/deletion at known node pointers in linked lists",
    ],
    hint: "Compare lookup time, memory layout, and insertion/deletion costs.",
  },
  {
    skill_id: "skill-ds-algo",
    category: "Technical",
    difficulty: "Medium",
    concept: "hash-map-vs-bst",
    question: "When would you choose a Hash Map over a Balanced Binary Search Tree, and what are the time/space trade-offs?",
    expected_key_points: [
      "O(1) average lookup in Hash Map vs O(log n) worst-case in Balanced BST",
      "Ordered traversal and range queries supported by BST",
      "Hash collisions and resizing overhead",
    ],
    hint: "Mention average vs worst-case complexity and ordered key queries.",
  },
  {
    skill_id: "skill-ds-algo",
    category: "Technical",
    difficulty: "Hard",
    concept: "lru-cache-concurrency",
    question: "How would you design a thread-safe LRU cache with O(1) get and put operations under high read concurrency?",
    expected_key_points: [
      "Hash map + doubly linked list for O(1) get/put",
      "Locking strategy (RWLock, sharded locks, or lock-free read approximations)",
      "Eviction edge cases and memory bounds",
    ],
    hint: "Combine a hash table with a doubly linked list, then address lock contention.",
  },
  {
    skill_id: "skill-api-dev",
    category: "Technical",
    difficulty: "Medium",
    concept: "rest-rate-limiting",
    question: "How would you design rate limiting for a public REST API, and which HTTP status code and headers would you return?",
    expected_key_points: [
      "Token bucket or sliding window algorithm",
      "Distributed state store such as Redis",
      "HTTP 429 Too Many Requests and Retry-After / X-RateLimit headers",
    ],
    hint: "Cover the algorithm, storage layer, and client response contract.",
  },
  {
    skill_id: "skill-api-dev",
    category: "Project-Based",
    difficulty: "Medium",
    concept: "api-validation-errors",
    question: "Walk through an API endpoint you built in a project. How did you handle input validation, error responses, and edge cases?",
    expected_key_points: [
      "Concrete endpoint purpose and request/response schema",
      "Validation rules and 4xx vs 5xx status codes",
      "Specific edge case or concurrency issue handled",
    ],
    hint: "Name a real project endpoint and explain one tricky edge case you solved.",
  },
  {
    skill_id: "skill-databases",
    category: "Technical",
    difficulty: "Medium",
    concept: "sql-indexing-tradeoffs",
    question: "How do B-tree indexes speed up SQL queries, and when can adding too many indexes hurt performance?",
    expected_key_points: [
      "B-tree logarithmic lookup vs full table scan",
      "Write amplification on INSERT/UPDATE/DELETE",
      "Using EXPLAIN / query plans and composite index column order",
    ],
    hint: "Balance read speedup against write overhead and storage.",
  },
  {
    skill_id: "skill-sys-design",
    category: "Technical",
    difficulty: "Medium",
    concept: "caching-invalidation",
    question: "Compare cache-aside and write-through caching strategies. How do you prevent stale reads after a database update?",
    expected_key_points: [
      "Cache-aside lazy loading vs write-through synchronous writes",
      "TTL expiration and explicit cache invalidation",
      "Race conditions between concurrent reads and writes",
    ],
    hint: "Explain how data enters the cache and how updates stay consistent.",
  },
  {
    skill_id: "skill-cloud-devops",
    category: "Technical",
    difficulty: "Medium",
    concept: "docker-multi-stage",
    question: "Why use multi-stage Docker builds, and what checks belong in a CI/CD pipeline before deploying a container?",
    expected_key_points: [
      "Smaller final image size and reduced attack surface",
      "Separating build dependencies from runtime image",
      "Automated linting, unit tests, and container health checks",
    ],
    hint: "Think about image size, security, and automated verification gates.",
  },
  {
    skill_id: "skill-testing",
    category: "Project-Based",
    difficulty: "Medium",
    concept: "testing-strategy-project",
    question: "Describe a bug or regression you caught (or missed) in a project. How did you structure tests to prevent it?",
    expected_key_points: [
      "Specific bug or failure mode in a project",
      "Unit vs integration test boundary choices",
      "Mocking/isolation or regression test added",
    ],
    hint: "Use a real example and explain what test level gave you confidence.",
  },
  {
    skill_id: "skill-communication",
    category: "Behavioural",
    difficulty: "Medium",
    concept: "star-technical-disagreement",
    question: "Tell me about a time you disagreed with a teammate on a technical approach. How did you resolve it?",
    expected_key_points: [
      "Clear Situation and Task context",
      "Objective evaluation of trade-offs and active listening",
      "Constructive resolution and measurable Result",
    ],
    hint: "Use STAR: focus on data/trade-offs rather than personal preference.",
  },
  {
    skill_id: "skill-data-viz",
    category: "Technical",
    difficulty: "Medium",
    concept: "eda-outliers-skew",
    question: "When exploring a skewed dataset with outliers, how do you decide between mean and median, and which chart types communicate the distribution clearly?",
    expected_key_points: [
      "Median/IQR robustness to outliers vs mean sensitivity",
      "Box plots, violin plots, or log-scale histograms",
      "Investigating whether outliers are data errors or real signal",
    ],
    hint: "Discuss summary statistics and visual encodings for skewed distributions.",
  },
  {
    skill_id: "skill-ui-ux",
    category: "Technical",
    difficulty: "Medium",
    concept: "wcag-accessibility",
    question: "What are the most important WCAG accessibility checks when designing a form-heavy web application?",
    expected_key_points: [
      "Color contrast ratios and non-color error indicators",
      "Keyboard navigation, focus-visible states, and semantic labels",
      "Screen-reader ARIA attributes for dynamic states",
    ],
    hint: "Cover contrast, keyboard focus, semantic HTML, and error announcements.",
  },
  {
    skill_id: "skill-ui-ux",
    category: "Project-Based",
    difficulty: "Medium",
    concept: "usability-testing-iteration",
    question: "Describe a design change you made after observing users struggle with a prototype. What did you change and why?",
    expected_key_points: [
      "Specific user friction observed",
      "Hypothesis and concrete UI/flow change",
      "How you validated the improvement",
    ],
    hint: "Focus on observable user behavior rather than personal preference.",
  },
  {
    skill_id: "skill-ds-algo",
    category: "Project-Based",
    difficulty: "Medium",
    concept: "ds-choice-in-project",
    question: "Tell me about a time you selected a specific data structure in a project to fix a performance bottleneck.",
    expected_key_points: [
      "Original bottleneck and complexity",
      "New data structure chosen and why",
      "Measured improvement or trade-off",
    ],
    hint: "Name the before/after complexity and memory trade-off.",
  },
  {
    skill_id: "skill-databases",
    category: "Technical",
    difficulty: "Easy",
    concept: "sql-joins-vs-subqueries",
    question: "Explain the difference between INNER JOIN, LEFT JOIN, and a correlated subquery in SQL.",
    expected_key_points: [
      "Row matching behavior of INNER vs LEFT JOIN",
      "When NULLs appear for unmatched right-side rows",
      "Performance difference vs correlated subqueries",
    ],
    hint: "Use a concrete 2-table example like students and submissions.",
  },
  {
    skill_id: "skill-databases",
    category: "Hard",
    difficulty: "Hard",
    concept: "acid-isolation-levels",
    question: "Explain the difference between Read Committed, Repeatable Read, and Serializable isolation levels. What anomalies does each prevent?",
    expected_key_points: [
      "Dirty reads, non-repeatable reads, and phantom reads",
      "Locking vs MVCC trade-offs",
      "Real-world scenario where Read Committed is unsafe",
    ],
    hint: "Give an example like double-booking or concurrent balance updates.",
  } as any,
  {
    skill_id: "skill-api-dev",
    category: "Technical",
    difficulty: "Easy",
    concept: "http-methods-idempotency",
    question: "What makes HTTP PUT and DELETE idempotent while POST is not, and why does that matter for retries?",
    expected_key_points: [
      "Definition of idempotency across repeated requests",
      "Safe retry behavior on network timeouts",
      "Idempotency keys for POST endpoints",
    ],
    hint: "Think about what happens if a client retries a timed-out payment or booking request.",
  },
  {
    skill_id: "skill-sys-design",
    category: "Hard",
    difficulty: "Hard",
    concept: "consistent-hashing-rebalance",
    question: "How does consistent hashing minimize key movement when nodes join or leave a distributed cache?",
    expected_key_points: [
      "Hash ring mapping vs modulo hashing",
      "Virtual nodes for even load distribution",
      "Only O(K/N) keys remapped on topology change",
    ],
    hint: "Compare hash(key) % N against a circular hash ring with virtual nodes.",
  },
  {
    skill_id: "skill-cloud-devops",
    category: "Project-Based",
    difficulty: "Medium",
    concept: "ci-cd-failure-recovery",
    question: "Walk through how you would structure a CI/CD pipeline so a bad deployment is caught or rolled back automatically.",
    expected_key_points: [
      "Automated test and lint gates before build",
      "Health checks / readiness probes on deploy",
      "Blue-green or canary rollback strategy",
    ],
    hint: "Trace a commit from push to production health check.",
  },
  {
    skill_id: "skill-communication",
    category: "Behavioural",
    difficulty: "Easy",
    concept: "star-explaining-complex-topic",
    question: "Tell me about a time you had to explain a complex technical concept to a non-technical teammate or stakeholder.",
    expected_key_points: [
      "Situation and audience needs",
      "Analogies or visual framing used",
      "Resulting decision or alignment",
    ],
    hint: "Use STAR and emphasize how you checked for understanding.",
  },
  {
    skill_id: "skill-communication",
    category: "Behavioural",
    difficulty: "Hard",
    concept: "star-missed-deadline-ownership",
    question: "Describe a time a project fell behind schedule or broke in production. How did you communicate it and recover?",
    expected_key_points: [
      "Early transparent communication of risk",
      "Concrete triage and scope prioritization",
      "Post-mortem lesson applied afterward",
    ],
    hint: "Focus on ownership, communication, and measurable recovery.",
  },
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function pickFallbackQuestion(
  slot: QuestionSlot,
  excludeConcepts: string[] = []
): FallbackQuestionEntry {
  const allExclude = new Set([...slot.recent_concepts, ...excludeConcepts]);
  const candidates = FALLBACK_QUESTION_BANK.filter(
    (q) => q.skill_id === slot.skill_id && !allExclude.has(q.concept)
  );

  const exactPool = candidates.filter(
    (q) => q.category === slot.category && q.difficulty === slot.difficulty
  );
  if (exactPool.length > 0) return pickRandom(exactPool);

  const catPool = candidates.filter((q) => q.category === slot.category);
  if (catPool.length > 0) return pickRandom(catPool);

  if (candidates.length > 0) return pickRandom(candidates);

  // Randomized template variations when bank concepts are exhausted
  const promptVariants =
    slot.category === "Behavioural"
      ? [
          `Tell me about a time you applied ${slot.skill_name} under a tight deadline. What did you do and what was the result?`,
          `Describe a situation where ${slot.skill_name} helped you resolve ambiguity in a team project.`,
          `Share an example of feedback you received related to ${slot.skill_name} and how you acted on it.`,
        ]
      : slot.category === "Project-Based"
      ? [
          `In one of your projects, how did you apply ${slot.skill_name}, and what trade-offs did you make?`,
          `Walk through a real bug or design challenge in ${slot.skill_name} from your own project work.`,
          `If you rebuilt your last project from scratch, what would you change regarding ${slot.skill_name}?`,
        ]
      : [
          `[${slot.difficulty}] Explain a core principle or common failure mode in ${slot.skill_name} and how you address it.`,
          `[${slot.difficulty}] How would you benchmark, debug, or verify correctness in ${slot.skill_name}?`,
          `[${slot.difficulty}] Compare two competing approaches in ${slot.skill_name} and when each is preferred.`,
        ];

  const chosen = pickRandom(promptVariants);
  return {
    skill_id: slot.skill_id,
    category: slot.category,
    difficulty: slot.difficulty,
    concept: `${slot.skill_id}-${slot.category.toLowerCase()}-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 1000)}`,
    question: chosen,
    expected_key_points: [
      `Clear explanation of ${slot.skill_name} fundamentals`,
      "Concrete example or trade-off analysis",
      "Structured, relevant response",
    ],
    hint:
      slot.category === "Behavioural"
        ? "Structure your answer with Situation, Task, Action, and measurable Result."
        : "Be specific about trade-offs, constraints, and concrete examples.",
  };
}
