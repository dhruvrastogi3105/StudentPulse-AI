import {
  ActionItem,
  AppViewMode,
  Assessment,
  ConceptHistoryEntry,
  DashboardData,
  EvidenceItem,
  InterviewQuestion,
  InterviewSession,
  ProgressSnapshot,
  Project,
  RecentActivityItem,
  ResumeProfile,
  Role,
  SkillItem,
  Student,
  ThemeMode,
} from "../types";
import { generateQuestionWithAI, judgeAnswerWithAI } from "./aiClient";
import { buildInterviewPlan, pickFallbackQuestion } from "./questionSelector";
import {
  calculateQuestionScore,
  calculateSessionAverage,
  isBlankOrDontKnow,
  lowerDifficulty,
  nextDifficultyAfterScore,
  recalculateSkillFromEvidence,
} from "./scoringEngine";

import { syncStateToFirestore } from "./firebaseClient";

const STORAGE_KEY = "studentpulse_state_v3";
const THEME_KEY = "studentpulse_theme_v1";
const VIEW_MODE_KEY = "studentpulse_view_mode_v1";
const AUTH_UID_KEY = "studentpulse_auth_uid_v1";

interface AppState {
  student: Student;
  roles: Role[];
  skills: SkillItem[];
  evidence: EvidenceItem[];
  assessments: Assessment[];
  projects: Project[];
  actions: ActionItem[];
  sessions: InterviewSession[];
  conceptHistory: ConceptHistoryEntry[];
  resume: ResumeProfile | null;
  hasCompletedOnboarding: boolean;
}

const BASE_SKILLS: Omit<
  SkillItem,
  | "status"
  | "status_label"
  | "estimated_level"
  | "confidence_score"
  | "coverage_tier"
  | "evidence_count"
  | "latest_evidence_date"
  | "evidence_breakdown"
  | "calculation_summary"
>[] = [
  {
    id: "skill-ds-algo",
    name: "Data Structures & Algorithms",
    category: "Core Computer Science",
    description: "Graph algorithms, trees, dynamic programming, and computational complexity analysis.",
  },
  {
    id: "skill-databases",
    name: "Database Systems & SQL",
    category: "Data & Modeling",
    description: "Relational schema design, query optimization, indexing strategies, and ACID transactions.",
  },
  {
    id: "skill-sys-design",
    name: "Distributed Systems & Architecture",
    category: "Systems & Infrastructure",
    description: "Scalability, caching patterns, consensus mechanisms, and fault-tolerant service decomposition.",
  },
  {
    id: "skill-api-dev",
    name: "Backend & REST API Development",
    category: "Software Engineering",
    description: "API design standards, asynchronous request handling, schema validation, and secure authentication.",
  },
  {
    id: "skill-cloud-devops",
    name: "Cloud Infrastructure & Containerization",
    category: "Systems & Infrastructure",
    description: "Docker containerization, CI/CD deployment pipelines, and cloud hosting architectures.",
  },
  {
    id: "skill-testing",
    name: "Testing & Code Quality",
    category: "Software Engineering",
    description: "Unit testing, integration testing, boundary analysis, and test-driven refactoring.",
  },
  {
    id: "skill-communication",
    name: "Technical Communication & Teamwork",
    category: "Professional & Collaboration",
    description: "Clear verbal and written explanation of engineering trade-offs, code reviews, and cross-functional alignment.",
  },
  {
    id: "skill-data-viz",
    name: "Data Visualization & EDA",
    category: "Data & Modeling",
    description: "Exploratory data analysis, interactive dashboards, and statistical interpretation.",
  },
  {
    id: "skill-ui-ux",
    name: "User Research & Interaction Design",
    category: "Design & UX",
    description: "User journeys, wireframing, WCAG accessibility, and high-fidelity component prototyping.",
  },
];

const INITIAL_ROLES: Role[] = [
  {
    id: "role-swe",
    title: "Software Engineer",
    department: "Engineering",
    description: "Builds scalable backend services, robust APIs, and performant data processing systems.",
    is_custom: false,
    is_demo: true,
    requirements: [
      { skill_id: "skill-ds-algo", skill_name: "Data Structures & Algorithms", importance: "Critical", weight: 1.0, target_score: 85 },
      { skill_id: "skill-api-dev", skill_name: "Backend & REST API Development", importance: "Critical", weight: 1.0, target_score: 85 },
      { skill_id: "skill-databases", skill_name: "Database Systems & SQL", importance: "High", weight: 0.9, target_score: 80 },
      { skill_id: "skill-sys-design", skill_name: "Distributed Systems & Architecture", importance: "High", weight: 0.85, target_score: 80 },
      { skill_id: "skill-testing", skill_name: "Testing & Code Quality", importance: "High", weight: 0.8, target_score: 80 },
      { skill_id: "skill-communication", skill_name: "Technical Communication & Teamwork", importance: "Medium", weight: 0.7, target_score: 75 },
      { skill_id: "skill-cloud-devops", skill_name: "Cloud Infrastructure & Containerization", importance: "High", weight: 0.85, target_score: 80 },
    ],
  },
  {
    id: "role-data",
    title: "Data Analyst",
    department: "Analytics",
    description: "Transforms raw business data into actionable dashboards, SQL models, and executive insights.",
    is_custom: false,
    is_demo: true,
    requirements: [
      { skill_id: "skill-databases", skill_name: "Database Systems & SQL", importance: "Critical", weight: 1.0, target_score: 90 },
      { skill_id: "skill-data-viz", skill_name: "Data Visualization & EDA", importance: "Critical", weight: 1.0, target_score: 85 },
      { skill_id: "skill-communication", skill_name: "Technical Communication & Teamwork", importance: "High", weight: 0.85, target_score: 80 },
      { skill_id: "skill-testing", skill_name: "Testing & Code Quality", importance: "Medium", weight: 0.7, target_score: 75 },
    ],
  },
  {
    id: "role-ux",
    title: "UX Designer",
    department: "Design",
    description: "Crafts intuitive user experiences, conducts user research, and maintains accessible design systems.",
    is_custom: false,
    is_demo: true,
    requirements: [
      { skill_id: "skill-ui-ux", skill_name: "User Research & Interaction Design", importance: "Critical", weight: 1.0, target_score: 88 },
      { skill_id: "skill-communication", skill_name: "Technical Communication & Teamwork", importance: "Critical", weight: 0.95, target_score: 85 },
      { skill_id: "skill-data-viz", skill_name: "Data Visualization & EDA", importance: "High", weight: 0.8, target_score: 80 },
      { skill_id: "skill-testing", skill_name: "Testing & Code Quality", importance: "Medium", weight: 0.7, target_score: 75 },
    ],
  },
  {
    id: "role-cloud",
    title: "Cloud/DevOps Engineer",
    department: "Infrastructure",
    description: "Automates cloud delivery pipelines, monitors system health, and manages container fleets.",
    is_custom: false,
    is_demo: true,
    requirements: [
      { skill_id: "skill-cloud-devops", skill_name: "Cloud Infrastructure & Containerization", importance: "Critical", weight: 1.0, target_score: 88 },
      { skill_id: "skill-sys-design", skill_name: "Distributed Systems & Architecture", importance: "Critical", weight: 0.95, target_score: 85 },
      { skill_id: "skill-api-dev", skill_name: "Backend & REST API Development", importance: "High", weight: 0.85, target_score: 80 },
      { skill_id: "skill-testing", skill_name: "Testing & Code Quality", importance: "High", weight: 0.85, target_score: 82 },
      { skill_id: "skill-databases", skill_name: "Database Systems & SQL", importance: "Medium", weight: 0.75, target_score: 78 },
    ],
  },
];

function emptySkillCatalog(): SkillItem[] {
  return BASE_SKILLS.map((s) => ({
    ...s,
    status: "INSUFFICIENT_EVIDENCE",
    status_label: "Not enough evidence",
    estimated_level: null,
    confidence_score: 0,
    coverage_tier: "NONE",
    evidence_count: 0,
    latest_evidence_date: null,
    evidence_breakdown: [],
    calculation_summary: "No evidence recorded. Missing data is never treated as zero mastery.",
  }));
}

function createDemoState(): AppState {
  const assessments: Assessment[] = [
    {
      id: "asmt-demo-1",
      student_id: "student-demo-1",
      title: "CS301 Advanced Data Structures Midterm",
      assessment_type: "Course Exam",
      subject: "CS 301 - Data Structures & Algorithms",
      date: "2026-10-14",
      raw_score: 94,
      max_score: 100,
      normalized_score: 94,
      notes: "Demo coursework exam.",
      is_demo: true,
      mapped_skills: [{ skill_id: "skill-ds-algo", skill_name: "Data Structures & Algorithms", contribution_weight: 1.0 }],
    },
    {
      id: "asmt-demo-2",
      student_id: "student-demo-1",
      title: "CS340 Database Systems SQL Lab",
      assessment_type: "Lab Practical",
      subject: "CS 340 - Relational Database Systems",
      date: "2026-10-28",
      raw_score: 86,
      max_score: 100,
      normalized_score: 86,
      notes: "Demo lab practical.",
      is_demo: true,
      mapped_skills: [{ skill_id: "skill-databases", skill_name: "Database Systems & SQL", contribution_weight: 1.0 }],
    },
    {
      id: "asmt-demo-3",
      student_id: "student-demo-1",
      title: "CS420 Distributed Systems Consensus Quiz",
      assessment_type: "Quiz",
      subject: "CS 420 - Distributed Operating Systems",
      date: "2026-11-04",
      raw_score: 74,
      max_score: 100,
      normalized_score: 74,
      notes: "Demo quiz.",
      is_demo: true,
      mapped_skills: [{ skill_id: "skill-sys-design", skill_name: "Distributed Systems & Architecture", contribution_weight: 1.0 }],
    },
    {
      id: "asmt-demo-4",
      student_id: "student-demo-1",
      title: "CS315 Software Testing Practicum",
      assessment_type: "Technical Certification",
      subject: "CS 315 - Software Engineering",
      date: "2026-11-12",
      raw_score: 88,
      max_score: 100,
      normalized_score: 88,
      notes: "Demo practicum.",
      is_demo: true,
      mapped_skills: [{ skill_id: "skill-testing", skill_name: "Testing & Code Quality", contribution_weight: 1.0 }],
    },
  ];

  const projects: Project[] = [
    {
      id: "proj-demo-1",
      student_id: "student-demo-1",
      title: "Campus Pulse: Real-Time Event Booking Platform",
      description: "Collaborative campus web service for study room and workshop reservations.",
      start_date: "2026-08-20",
      end_date: "2026-10-10",
      tools: "Python, FastAPI, SQLite, React, Redis",
      role_title: "Backend & API Lead",
      repository_url: "https://github.com/maya-lin-demo/campus-pulse",
      live_url: "",
      personal_contribution: "Designed 18 REST endpoints with Pydantic validation and wrote a concurrency test suite for 50 concurrent bookings.",
      demonstrated_level: 88,
      is_demo: true,
      mapped_skills: [
        { skill_id: "skill-api-dev", skill_name: "Backend & REST API Development", contribution_weight: 1.0 },
        { skill_id: "skill-testing", skill_name: "Testing & Code Quality", contribution_weight: 0.9 },
      ],
    },
    {
      id: "proj-demo-2",
      student_id: "student-demo-1",
      title: "Distributed In-Memory Key-Value Cache",
      description: "Lightweight distributed caching service featuring LRU eviction and consistent hashing.",
      start_date: "2026-09-15",
      end_date: "2026-11-01",
      tools: "Go, gRPC, Protocol Buffers, Docker",
      role_title: "Systems Architect (Solo)",
      repository_url: "https://github.com/maya-lin-demo/distributed-kv-cache",
      live_url: "",
      personal_contribution: "Implemented thread-safe LRU eviction with sync.RWMutex and benchmarked p99 latency under 2,000 req/sec.",
      demonstrated_level: 84,
      is_demo: true,
      mapped_skills: [
        { skill_id: "skill-sys-design", skill_name: "Distributed Systems & Architecture", contribution_weight: 1.0 },
        { skill_id: "skill-ds-algo", skill_name: "Data Structures & Algorithms", contribution_weight: 0.85 },
      ],
    },
  ];

  const evidence: EvidenceItem[] = [
    {
      id: "ev-demo-1",
      student_id: "student-demo-1",
      skill_id: "skill-ds-algo",
      source_type: "assessment",
      source_id: "asmt-demo-1",
      title: "CS301 Advanced Data Structures Midterm",
      score: 94,
      date: "2026-10-14",
      is_demo: true,
    },
    {
      id: "ev-demo-2",
      student_id: "student-demo-1",
      skill_id: "skill-databases",
      source_type: "assessment",
      source_id: "asmt-demo-2",
      title: "CS340 Database Systems SQL Lab",
      score: 86,
      date: "2026-10-28",
      is_demo: true,
    },
    {
      id: "ev-demo-3",
      student_id: "student-demo-1",
      skill_id: "skill-sys-design",
      source_type: "assessment",
      source_id: "asmt-demo-3",
      title: "CS420 Distributed Systems Consensus Quiz",
      score: 74,
      date: "2026-11-04",
      is_demo: true,
    },
    {
      id: "ev-demo-4",
      student_id: "student-demo-1",
      skill_id: "skill-testing",
      source_type: "assessment",
      source_id: "asmt-demo-4",
      title: "CS315 Software Testing Practicum",
      score: 88,
      date: "2026-11-12",
      is_demo: true,
    },
    {
      id: "ev-demo-5",
      student_id: "student-demo-1",
      skill_id: "skill-api-dev",
      source_type: "project",
      source_id: "proj-demo-1",
      title: "Project: Campus Pulse (Backend & API Lead)",
      score: 88,
      date: "2026-10-10",
      is_demo: true,
    },
    {
      id: "ev-demo-6",
      student_id: "student-demo-1",
      skill_id: "skill-testing",
      source_type: "project",
      source_id: "proj-demo-1",
      title: "Project: Campus Pulse (Concurrency Tests)",
      score: 84,
      date: "2026-10-10",
      is_demo: true,
    },
    {
      id: "ev-demo-7",
      student_id: "student-demo-1",
      skill_id: "skill-sys-design",
      source_type: "project",
      source_id: "proj-demo-2",
      title: "Project: Distributed KV Cache (Consistent Hashing)",
      score: 84,
      date: "2026-11-01",
      is_demo: true,
    },
    {
      id: "ev-demo-8",
      student_id: "student-demo-1",
      skill_id: "skill-ds-algo",
      source_type: "project",
      source_id: "proj-demo-2",
      title: "Project: Distributed KV Cache (LRU Cache)",
      score: 87,
      date: "2026-11-01",
      is_demo: true,
    },
    {
      id: "ev-demo-9",
      student_id: "student-demo-1",
      skill_id: "skill-communication",
      source_type: "interview",
      source_id: "int-sess-demo-1",
      title: "Interview Practice: Technical Communication",
      score: 88,
      date: "2026-11-15",
      is_demo: true,
    },
  ];

  const skills = emptySkillCatalog().map((sk) => recalculateSkillFromEvidence(sk, evidence));

  const state: AppState = {
    student: {
      id: "student-demo-1",
      name: "Maya Lin",
      email: "maya.lin@pacificcrest.edu",
      university: "Pacific Crest University",
      major: "Computer Science & Data Systems",
      graduation_year: 2027,
      bio: "Junior CS undergraduate passionate about distributed systems, backend reliability, and clean API design.",
      target_role_id: "role-swe",
      target_role_title: "Software Engineer",
      is_demo: true,
    },
    roles: JSON.parse(JSON.stringify(INITIAL_ROLES)),
    skills,
    evidence,
    assessments,
    projects,
    actions: [],
    sessions: [
      {
        id: "int-sess-demo-1",
        student_id: "student-demo-1",
        target_role_id: "role-swe",
        target_role: "Software Engineer",
        mode: "comprehensive",
        overall_score: 88,
        summary: "Demo session: 1 question scored at 88%.",
        provider_used: "Demo Sample",
        is_fallback: true,
        created_at: "2026-11-15T10:00:00Z",
        is_demo: true,
        questions: [
          {
            id: "demo-q-1",
            skill_id: "skill-communication",
            skill_name: "Technical Communication & Teamwork",
            question_text: "Describe a technical trade-off you explained to a teammate or in a design doc.",
            category: "Behavioural",
            difficulty: "Medium",
            concept: "star-technical-tradeoff",
            expected_key_points: ["Context", "Trade-off options", "Clear outcome"],
            hint: "Use STAR format.",
            is_fallback_question: true,
            student_answer:
              "In my Distributed KV Cache project, I chose a Hash Map for O(1) point lookups and a skiplist for prefix range queries, explaining the latency vs memory trade-off clearly.",
            score: 88,
            criterion_scores: {
              accuracy: 4.5,
              relevance: 4.5,
              clarity: 4.5,
              examples: 4.5,
              accuracy_quote: "Hash Map for O(1) point lookups and a skiplist for prefix range queries",
              relevance_quote: "explaining the latency vs memory trade-off",
              clarity_quote: "In my Distributed KV Cache project, I chose...",
              examples_quote: "Distributed KV Cache project",
            },
            strongest_line: "I chose a Hash Map for O(1) point lookups and a skiplist for prefix range queries.",
            weakest_line: "Could quantify the memory overhead of maintaining both structures.",
            better_sample_answer:
              "In our KV Cache, we needed <1ms point reads and sorted prefix scans. I proposed a dual-index (Hash Map + Skiplist), documented the 1.4x memory cost, and aligned the team on benchmarks.",
            next_steps: "Quantify memory or latency metrics when describing trade-offs.",
          },
        ],
      },
    ],
    conceptHistory: [
      {
        concept: "star-technical-tradeoff",
        skill_id: "skill-communication",
        asked_at: "2026-11-15T10:00:00Z",
      },
    ],
    resume: {
      raw_text:
        "Maya Lin — CS Undergraduate (2027). Skills: Python, Go, FastAPI, SQL, Docker, Distributed Systems, Unit Testing. Projects: Campus Pulse Booking Platform, Distributed KV Cache.",
      extracted_skills: [
        "Data Structures & Algorithms",
        "Backend & REST API Development",
        "Database Systems & SQL",
        "Distributed Systems & Architecture",
        "Testing & Code Quality",
      ],
      project_summary:
        "Campus Pulse (FastAPI, SQLite, concurrency tests); Distributed KV Cache (Go, gRPC, LRU cache).",
      updated_at: "2026-11-15T10:00:00Z",
      is_self_reported: false,
    },
    hasCompletedOnboarding: true,
  };

  regenerateActionsForRole(state, state.roles[0]);
  return state;
}

export function createBlankStudentState(name = "Student", roleId = "role-swe"): AppState {
  const roles: Role[] = JSON.parse(JSON.stringify(INITIAL_ROLES)).map((r: Role) => ({
    ...r,
    is_demo: false,
  }));
  const role = roles.find((r) => r.id === roleId) || roles[0];
  const state: AppState = {
    student: {
      id: `student-${Date.now()}`,
      name,
      email: "",
      university: "",
      major: "",
      graduation_year: 2027,
      bio: "",
      target_role_id: role.id,
      target_role_title: role.title,
      is_demo: false,
      is_self_reported: true,
    },
    roles,
    skills: emptySkillCatalog(),
    evidence: [],
    assessments: [],
    projects: [],
    actions: [],
    sessions: [],
    conceptHistory: [],
    resume: null,
    hasCompletedOnboarding: false,
  };
  regenerateActionsForRole(state, role);
  return state;
}

function getState(): AppState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const fresh = createBlankStudentState("Student", "role-swe");
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }
  return JSON.parse(raw) as AppState;
}

function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const uid = localStorage.getItem(AUTH_UID_KEY);
  if (uid) {
    syncStateToFirestore(uid, state).catch(() => {
      // ignore background sync errors if offline
    });
  }
}

function recomputeAllSkills(state: AppState): void {
  state.skills = state.skills.map((sk) => recalculateSkillFromEvidence(sk, state.evidence));
}

function regenerateActionsForRole(state: AppState, role: Role): void {
  const preserved = state.actions.filter(
    (a) => a.status === "Completed" || a.source === "custom"
  );
  const newTasks: ActionItem[] = [];

  for (const req of role.requirements) {
    const sk = state.skills.find((x) => x.id === req.skill_id);
    const sName = req.skill_name || sk?.name || req.skill_id;
    if (!sk || sk.estimated_level === null) {
      newTasks.push({
        id: `act-${role.id}-${req.skill_id}`,
        student_id: state.student.id,
        skill_id: req.skill_id,
        skill_name: sName,
        role_id: role.id,
        source: "auto",
        title: `Establish baseline evidence for ${sName}`,
        description: `Baseline evidence needed for ${role.title}.`,
        reason: `${sName} is required for ${role.title} (${req.importance} priority), but has 0 evidence records.`,
        task: `Take a practice interview drill or log a coursework assessment/project for ${sName}.`,
        estimated_time: "45 mins",
        completion_criteria: `Record at least 1 verified evidence item for ${sName}.`,
        priority: req.importance === "Critical" || req.importance === "High" ? "High" : "Medium",
        status: "Not Started",
        created_at: new Date().toISOString(),
        is_demo: state.student.is_demo,
      });
    } else if (sk.estimated_level < req.target_score) {
      const gap = Math.round((req.target_score - sk.estimated_level) * 10) / 10;
      newTasks.push({
        id: `act-${role.id}-${req.skill_id}`,
        student_id: state.student.id,
        skill_id: req.skill_id,
        skill_name: sName,
        role_id: role.id,
        source: "auto",
        title: `Close ${gap}% gap in ${sName}`,
        description: `Raise proficiency toward ${role.title} target (${req.target_score}%).`,
        reason: `Current score is ${sk.estimated_level}% vs ${req.target_score}% target for ${role.title}.`,
        task: `Complete a targeted ${sName} practice interview and review weak concepts.`,
        estimated_time: "1.5 hours",
        completion_criteria: `Reach >= ${req.target_score}% in follow-up practice or assessment.`,
        priority: req.importance === "Critical" || req.importance === "High" ? "High" : "Medium",
        status: "Not Started",
        created_at: new Date().toISOString(),
        is_demo: state.student.is_demo,
      });
    } else if (sk.status === "SPARSE_EVIDENCE") {
      newTasks.push({
        id: `act-${role.id}-${req.skill_id}`,
        student_id: state.student.id,
        skill_id: req.skill_id,
        skill_name: sName,
        role_id: role.id,
        source: "auto",
        title: `Reinforce ${sName} with a second source`,
        description: `Increase evidence confidence for ${role.title}.`,
        reason: `Score (${sk.estimated_level}%) meets target, but relies on only 1 evidence record.`,
        task: `Link a project or complete another interview drill for ${sName}.`,
        estimated_time: "45 mins",
        completion_criteria: "Add a second independent evidence record.",
        priority: "Medium",
        status: "Not Started",
        created_at: new Date().toISOString(),
        is_demo: state.student.is_demo,
      });
    }
  }

  state.actions = [...newTasks, ...preserved];
}

function computeRealProgressHistory(state: AppState, role: Role): ProgressSnapshot[] {
  if (state.evidence.length === 0) return [];

  const uniqueDates = Array.from(new Set(state.evidence.map((e) => e.date))).sort();
  const snapshots: ProgressSnapshot[] = [];

  for (const d of uniqueDates) {
    const subset = state.evidence.filter((e) => e.date <= d);
    let weightedSum = 0;
    let totalWeight = 0;
    let measured = 0;

    for (const req of role.requirements) {
      const baseSk = BASE_SKILLS.find((b) => b.id === req.skill_id);
      if (!baseSk) continue;
      const calc = recalculateSkillFromEvidence(
        {
          ...baseSk,
          status: "INSUFFICIENT_EVIDENCE",
          status_label: "Not enough evidence",
          estimated_level: null,
          confidence_score: 0,
          coverage_tier: "NONE",
          evidence_count: 0,
          latest_evidence_date: null,
          evidence_breakdown: [],
          calculation_summary: "",
        },
        subset
      );
      if (calc.estimated_level !== null) {
        measured++;
        weightedSum += calc.estimated_level * req.weight;
        totalWeight += req.weight;
      }
    }

    const readiness = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 0;
    const coverage =
      role.requirements.length > 0
        ? Math.round((measured / role.requirements.length) * 1000) / 10
        : 0;

    snapshots.push({
      date: d,
      readiness_score: readiness,
      evidence_coverage: coverage,
      measured_skills_count: measured,
      total_skills_count: role.requirements.length,
    });
  }

  return snapshots;
}

export const storage = {
  getTheme(): ThemeMode {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" ? "light" : "dark";
  },
  setTheme(mode: ThemeMode): void {
    localStorage.setItem(THEME_KEY, mode);
  },

  getViewMode(): AppViewMode {
    const saved = localStorage.getItem(VIEW_MODE_KEY) as AppViewMode | null;
    if (saved === "landing" || saved === "onboarding" || saved === "app") return saved;
    return "landing";
  },
  setViewMode(mode: AppViewMode): void {
    localStorage.setItem(VIEW_MODE_KEY, mode);
  },

  resetDemo(): AppState {
    const demo = createDemoState();
    saveState(demo);
    return demo;
  },

  startFreshProfile(name: string, roleId: string): AppState {
    const fresh = createBlankStudentState(name, roleId);
    saveState(fresh);
    return fresh;
  },

  setAuthUserSession(info: {
    uid: string;
    name: string;
    email: string;
    savedAppState?: Record<string, unknown> | null;
  }): void {
    localStorage.setItem(AUTH_UID_KEY, info.uid);
    if (info.savedAppState && typeof info.savedAppState === "object") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(info.savedAppState));
    } else {
      const s = getState();
      s.student.id = info.uid;
      s.student.name = info.name || s.student.name;
      s.student.email = info.email || s.student.email;
      s.student.is_demo = false;
      saveState(s);
    }
  },

  clearAuthUserSession(): void {
    localStorage.removeItem(AUTH_UID_KEY);
  },

  getAuthUid(): string | null {
    return localStorage.getItem(AUTH_UID_KEY);
  },

  completeOnboarding(): void {
    const s = getState();
    s.hasCompletedOnboarding = true;
    saveState(s);
    localStorage.setItem(VIEW_MODE_KEY, "app");
  },

  getResume(): ResumeProfile | null {
    return getState().resume;
  },

  saveResume(rawText: string, availableSkills: SkillItem[]): ResumeProfile {
    const s = getState();
    const lower = rawText.toLowerCase();
    const extracted = availableSkills
      .filter((sk) => {
        const words = sk.name.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
        return words.some((w) => lower.includes(w));
      })
      .map((sk) => sk.name);

    const lines = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 20)
      .slice(0, 4);

    const resume: ResumeProfile = {
      raw_text: rawText,
      extracted_skills: extracted,
      project_summary: lines.join(" | ").slice(0, 600),
      updated_at: new Date().toISOString(),
      is_self_reported: true,
    };
    s.resume = resume;
    saveState(s);
    return resume;
  },

  getStudent(): Student {
    return getState().student;
  },

  updateStudent(patch: Partial<Student>): Student {
    const s = getState();
    const prevRoleId = s.student.target_role_id;
    s.student = { ...s.student, ...patch, is_self_reported: true };
    if (patch.target_role_id) {
      const role = s.roles.find((r) => r.id === patch.target_role_id);
      if (role) {
        s.student.target_role_title = role.title;
        if (patch.target_role_id !== prevRoleId) {
          regenerateActionsForRole(s, role);
        }
      }
    }
    saveState(s);
    return s.student;
  },

  getRoles(): Role[] {
    return getState().roles;
  },

  getRole(id: string): Role | undefined {
    return getState().roles.find((r) => r.id === id);
  },

  createRole(roleData: Omit<Role, "is_custom">): Role {
    const s = getState();
    const newRole: Role = {
      ...roleData,
      is_custom: true,
      is_demo: false,
      requirements: roleData.requirements.map((req) => {
        const sk = s.skills.find((x) => x.id === req.skill_id);
        return { ...req, skill_name: req.skill_name || sk?.name || req.skill_id };
      }),
    };
    s.roles.push(newRole);
    saveState(s);
    return newRole;
  },

  updateRole(id: string, patch: Partial<Role>): Role {
    const s = getState();
    const idx = s.roles.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error("Role not found");
    const updatedReqs = patch.requirements
      ? patch.requirements.map((req) => {
          const sk = s.skills.find((x) => x.id === req.skill_id);
          return { ...req, skill_name: req.skill_name || sk?.name || req.skill_id };
        })
      : s.roles[idx].requirements;

    s.roles[idx] = { ...s.roles[idx], ...patch, requirements: updatedReqs };
    if (s.student.target_role_id === id) {
      regenerateActionsForRole(s, s.roles[idx]);
    }
    saveState(s);
    return s.roles[idx];
  },

  getSkills(): SkillItem[] {
    return getState().skills;
  },

  getAllEvidence(): EvidenceItem[] {
    return getState().evidence;
  },

  addEvidence(payload: {
    skill_id: string;
    source_type: EvidenceItem["source_type"];
    title: string;
    score: number;
    date: string;
    notes?: string;
  }): EvidenceItem {
    const s = getState();
    const sk = s.skills.find((x) => x.id === payload.skill_id);
    const ev: EvidenceItem = {
      id: `ev-${Date.now()}`,
      student_id: s.student.id,
      skill_id: payload.skill_id,
      skill_name: sk?.name,
      source_type: payload.source_type,
      title: payload.title,
      score: Math.max(0, Math.min(100, Number(payload.score) || 0)),
      date: payload.date,
      notes: payload.notes,
      is_demo: false,
      is_self_reported: true,
    };
    s.evidence.unshift(ev);
    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
    return ev;
  },

  deleteEvidence(id: string): void {
    const s = getState();
    s.evidence = s.evidence.filter((e) => e.id !== id);
    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
  },

  getAssessments(): Assessment[] {
    return getState().assessments;
  },

  createAssessment(data: {
    title: string;
    assessment_type: string;
    subject: string;
    date: string;
    raw_score: number;
    max_score: number;
    notes?: string;
    skill_ids: string[];
  }): Assessment {
    const s = getState();
    const normalized = Math.min(100, Math.round((data.raw_score / Math.max(1, data.max_score)) * 1000) / 10);
    const id = `asmt-${Date.now()}`;
    const newAsmt: Assessment = {
      id,
      student_id: s.student.id,
      title: data.title,
      assessment_type: data.assessment_type,
      subject: data.subject,
      date: data.date,
      raw_score: data.raw_score,
      max_score: data.max_score,
      normalized_score: normalized,
      notes: data.notes,
      is_demo: false,
      is_self_reported: true,
      mapped_skills: data.skill_ids.map((sid) => {
        const sk = s.skills.find((x) => x.id === sid);
        return { skill_id: sid, skill_name: sk ? sk.name : sid, contribution_weight: 1.0 };
      }),
    };
    s.assessments.unshift(newAsmt);

    for (const sid of data.skill_ids) {
      s.evidence.unshift({
        id: `ev-${id}-${sid}`,
        student_id: s.student.id,
        skill_id: sid,
        source_type: "assessment",
        source_id: id,
        title: `Assessment: ${newAsmt.title}`,
        score: normalized,
        date: newAsmt.date,
        is_demo: false,
        is_self_reported: true,
      });
    }

    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
    return newAsmt;
  },

  updateAssessment(
    id: string,
    data: {
      title: string;
      assessment_type: string;
      subject: string;
      date: string;
      raw_score: number;
      max_score: number;
      notes?: string;
      skill_ids: string[];
    }
  ): Assessment {
    const s = getState();
    const idx = s.assessments.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error("Assessment not found");

    const normalized = Math.min(100, Math.round((data.raw_score / Math.max(1, data.max_score)) * 1000) / 10);
    const updated: Assessment = {
      ...s.assessments[idx],
      title: data.title,
      assessment_type: data.assessment_type,
      subject: data.subject,
      date: data.date,
      raw_score: data.raw_score,
      max_score: data.max_score,
      normalized_score: normalized,
      notes: data.notes,
      is_demo: false,
      is_self_reported: true,
      mapped_skills: data.skill_ids.map((sid) => {
        const sk = s.skills.find((x) => x.id === sid);
        return { skill_id: sid, skill_name: sk ? sk.name : sid, contribution_weight: 1.0 };
      }),
    };
    s.assessments[idx] = updated;

    // Replace linked evidence
    s.evidence = s.evidence.filter((e) => e.source_id !== id);
    for (const sid of data.skill_ids) {
      s.evidence.unshift({
        id: `ev-${id}-${sid}`,
        student_id: s.student.id,
        skill_id: sid,
        source_type: "assessment",
        source_id: id,
        title: `Assessment: ${updated.title}`,
        score: normalized,
        date: updated.date,
        is_demo: false,
        is_self_reported: true,
      });
    }

    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
    return updated;
  },

  deleteAssessment(id: string): void {
    const s = getState();
    s.assessments = s.assessments.filter((a) => a.id !== id);
    s.evidence = s.evidence.filter((e) => e.source_id !== id);
    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
  },

  getProjects(): Project[] {
    return getState().projects;
  },

  createProject(data: {
    title: string;
    description: string;
    start_date: string;
    end_date: string;
    tools: string;
    role_title: string;
    repository_url?: string;
    live_url?: string;
    personal_contribution: string;
    demonstrated_level: number;
    skill_ids: string[];
    is_github_import?: boolean;
  }): Project {
    const s = getState();
    const id = `proj-${Date.now()}`;
    const newProj: Project = {
      id,
      student_id: s.student.id,
      title: data.title,
      description: data.description,
      start_date: data.start_date,
      end_date: data.end_date,
      tools: data.tools,
      role_title: data.role_title,
      repository_url: data.repository_url || "",
      live_url: data.live_url || "",
      personal_contribution: data.personal_contribution,
      demonstrated_level: Math.max(0, Math.min(100, Number(data.demonstrated_level) || 0)),
      is_demo: false,
      is_self_reported: !data.is_github_import,
      is_github_import: Boolean(data.is_github_import),
      mapped_skills: data.skill_ids.map((sid) => {
        const sk = s.skills.find((x) => x.id === sid);
        return { skill_id: sid, skill_name: sk ? sk.name : sid, contribution_weight: 1.0 };
      }),
    };
    s.projects.unshift(newProj);

    for (const sid of data.skill_ids) {
      s.evidence.unshift({
        id: `ev-${id}-${sid}`,
        student_id: s.student.id,
        skill_id: sid,
        source_type: "project",
        source_id: id,
        title: `Project: ${newProj.title} (${newProj.role_title})`,
        score: newProj.demonstrated_level,
        date: newProj.end_date || newProj.start_date || new Date().toISOString().slice(0, 10),
        is_demo: false,
        is_self_reported: !data.is_github_import,
      });
    }

    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
    return newProj;
  },

  updateProject(
    id: string,
    data: {
      title: string;
      description: string;
      start_date: string;
      end_date: string;
      tools: string;
      role_title: string;
      repository_url?: string;
      live_url?: string;
      personal_contribution: string;
      demonstrated_level: number;
      skill_ids: string[];
    }
  ): Project {
    const s = getState();
    const idx = s.projects.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error("Project not found");

    const updated: Project = {
      ...s.projects[idx],
      title: data.title,
      description: data.description,
      start_date: data.start_date,
      end_date: data.end_date,
      tools: data.tools,
      role_title: data.role_title,
      repository_url: data.repository_url || "",
      live_url: data.live_url || "",
      personal_contribution: data.personal_contribution,
      demonstrated_level: Math.max(0, Math.min(100, Number(data.demonstrated_level) || 0)),
      is_demo: false,
      is_self_reported: true,
      mapped_skills: data.skill_ids.map((sid) => {
        const sk = s.skills.find((x) => x.id === sid);
        return { skill_id: sid, skill_name: sk ? sk.name : sid, contribution_weight: 1.0 };
      }),
    };
    s.projects[idx] = updated;

    s.evidence = s.evidence.filter((e) => e.source_id !== id);
    for (const sid of data.skill_ids) {
      s.evidence.unshift({
        id: `ev-${id}-${sid}`,
        student_id: s.student.id,
        skill_id: sid,
        source_type: "project",
        source_id: id,
        title: `Project: ${updated.title} (${updated.role_title})`,
        score: updated.demonstrated_level,
        date: updated.end_date || updated.start_date || new Date().toISOString().slice(0, 10),
        is_demo: false,
        is_self_reported: true,
      });
    }

    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
    return updated;
  },

  deleteProject(id: string): void {
    const s = getState();
    s.projects = s.projects.filter((p) => p.id !== id);
    s.evidence = s.evidence.filter((e) => e.source_id !== id);
    recomputeAllSkills(s);
    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);
  },

  getInterviewSessions(): InterviewSession[] {
    return getState().sessions;
  },

  getInterviewSession(id: string): InterviewSession | undefined {
    return getState().sessions.find((sess) => sess.id === id);
  },

  async startInterview(params: {
    roleId?: string;
    target_skill_id?: string;
    mode?: "drill" | "comprehensive";
  }): Promise<InterviewSession> {
    const s = getState();
    const role =
      s.roles.find((r) => r.id === (params.roleId || s.student.target_role_id)) || s.roles[0];

    const questionCount = params.mode === "drill" ? 5 : 5;
    const slots = buildInterviewPlan(
      role,
      s.skills,
      s.conceptHistory,
      params.target_skill_id,
      questionCount
    );

    const projectSummary = [
      s.resume?.project_summary || "",
      ...s.projects.slice(0, 3).map((p) => `${p.title}: ${p.personal_contribution}`),
    ]
      .filter(Boolean)
      .join(" | ")
      .slice(0, 900);

    let usedAI = false;
    let modelName = "Local Question Bank (Fallback)";
    const usedConceptsInSession: string[] = [];

    const questions: InterviewQuestion[] = await Promise.all(
      slots.map(async (slot, idx) => {
        try {
          const aiQ = await generateQuestionWithAI({
            role: role.title,
            skill: slot.skill_name,
            category: slot.category,
            difficulty: slot.difficulty,
            projectSummary,
            recentConcepts: [...slot.recent_concepts, ...usedConceptsInSession],
          });
          usedAI = true;
          if (aiQ.model) modelName = aiQ.model;
          usedConceptsInSession.push(aiQ.concept);
          return {
            id: `q-${Date.now()}-${idx}`,
            skill_id: slot.skill_id,
            skill_name: slot.skill_name,
            question_text: aiQ.question,
            category: slot.category,
            difficulty: slot.difficulty,
            concept: aiQ.concept,
            expected_key_points: aiQ.expected_key_points,
            hint: aiQ.hint,
            is_fallback_question: false,
            student_answer: null,
            score: null,
          };
        } catch {
          const fb = pickFallbackQuestion(slot, usedConceptsInSession);
          usedConceptsInSession.push(fb.concept);
          return {
            id: `q-${Date.now()}-${idx}`,
            skill_id: slot.skill_id,
            skill_name: slot.skill_name,
            question_text: fb.question,
            category: fb.category,
            difficulty: fb.difficulty,
            concept: fb.concept,
            expected_key_points: fb.expected_key_points,
            hint: fb.hint,
            is_fallback_question: true,
            student_answer: null,
            score: null,
          };
        }
      })
    );

    const nowIso = new Date().toISOString();
    for (const q of questions) {
      s.conceptHistory.push({
        concept: q.concept,
        skill_id: q.skill_id,
        asked_at: nowIso,
      });
    }

    const session: InterviewSession = {
      id: `int-sess-${Date.now()}`,
      student_id: s.student.id,
      target_role_id: role.id,
      target_role: role.title,
      target_skill_id: params.target_skill_id || null,
      mode: params.mode || "comprehensive",
      overall_score: null,
      summary: `0 of ${questions.length} questions answered.`,
      provider_used: usedAI ? `Gemini (${modelName})` : "Labelled Question Bank (AI Offline)",
      is_fallback: !usedAI,
      created_at: nowIso,
      is_demo: false,
      questions,
    };

    s.sessions.unshift(session);
    saveState(s);
    return session;
  },

  async submitAnswer(
    sessionId: string,
    questionId: string,
    answer: string
  ): Promise<{ question: InterviewQuestion; session: InterviewSession; followupAdded: boolean }> {
    const s = getState();
    const sess = s.sessions.find((x) => x.id === sessionId);
    if (!sess) throw new Error("Session not found");
    const qIdx = sess.questions.findIndex((x) => x.id === questionId);
    if (qIdx === -1) throw new Error("Question not found");
    const q = sess.questions[qIdx];

    q.student_answer = answer;
    let followupAdded = false;

    if (isBlankOrDontKnow(answer)) {
      q.not_scored = false;
      q.score = 0;
      q.criterion_scores = {
        accuracy: 0,
        relevance: 0,
        clarity: 0,
        examples: 0,
        accuracy_quote: "(blank or 'I don't know')",
        relevance_quote: "(blank or 'I don't know')",
        clarity_quote: "(blank or 'I don't know')",
        examples_quote: "(blank or 'I don't know')",
      };
      q.strongest_line = "No substantive response provided.";
      q.weakest_line = answer.trim() || "(Empty answer)";
      q.better_sample_answer = `A strong response would address: ${q.expected_key_points.join("; ")}.`;
      q.next_steps = `Review the core concepts of ${q.skill_name} and try the simpler follow-up question.`;
    } else {
      try {
        const judged = await judgeAnswerWithAI({
          question: q.question_text,
          category: q.category,
          keyPoints: q.expected_key_points,
          rubric: "Rate accuracy, relevance, clarity, examples from 0-5 with verbatim quotes.",
          answer,
        });
        const computedScore = calculateQuestionScore(q.category, judged.criteria, answer);
        q.not_scored = false;
        q.score = computedScore;
        q.criterion_scores = judged.criteria;
        q.strongest_line = judged.strongest_line;
        q.weakest_line = judged.weakest_line;
        q.better_sample_answer = judged.better_sample_answer;
        q.next_steps = judged.next_steps;
      } catch {
        // AI failed: mark answer "not scored" per spec
        q.not_scored = true;
        q.score = null;
        q.criterion_scores = null;
        q.strongest_line = null;
        q.weakest_line = null;
        q.better_sample_answer = `Expected key points: ${q.expected_key_points.join("; ")}.`;
        q.next_steps = "AI judging is currently unavailable, so this answer is marked 'not scored'.";
      }
    }

    // Update skill difficulty & evidence if scored
    if (!q.not_scored && q.score !== null && q.score !== undefined) {
      const sk = s.skills.find((x) => x.id === q.skill_id);
      if (sk) {
        sk.next_difficulty = nextDifficultyAfterScore(q.difficulty, q.score);
      }

      // Log interview evidence
      const evId = `ev-${sessionId}-${q.id}`;
      s.evidence = s.evidence.filter((e) => e.id !== evId);
      s.evidence.unshift({
        id: evId,
        student_id: s.student.id,
        skill_id: q.skill_id,
        source_type: "interview",
        source_id: sessionId,
        title: `Interview (${q.difficulty}): ${q.skill_name}`,
        score: q.score,
        date: new Date().toISOString().slice(0, 10),
        is_demo: false,
        is_self_reported: false,
      });
      recomputeAllSkills(s);

      // Score <= 40 triggers a simpler follow-up if not already a follow-up
      if (q.score <= 40 && !q.is_followup && sess.questions.length < 8) {
        const easierDiff = lowerDifficulty(q.difficulty);
        const fb = pickFallbackQuestion(
          {
            skill_id: q.skill_id,
            skill_name: q.skill_name,
            category: q.category,
            difficulty: easierDiff,
            priority: 1,
            recent_concepts: [q.concept],
          },
          [q.concept]
        );
        const followup: InterviewQuestion = {
          id: `q-fu-${Date.now()}`,
          skill_id: q.skill_id,
          skill_name: q.skill_name,
          question_text: `[Simpler Follow-up] ${fb.question}`,
          category: fb.category,
          difficulty: easierDiff,
          concept: fb.concept,
          expected_key_points: fb.expected_key_points,
          hint: fb.hint,
          is_fallback_question: true,
          is_followup: true,
          student_answer: null,
          score: null,
        };
        sess.questions.splice(qIdx + 1, 0, followup);
        followupAdded = true;
      }
    }

    const answered = sess.questions.filter(
      (x) => x.student_answer !== null && x.student_answer !== undefined
    );
    const avg = calculateSessionAverage(sess.questions);
    sess.overall_score = avg;
    sess.summary =
      avg !== null
        ? `Answered ${answered.length} of ${sess.questions.length} questions • Weighted score ${avg}%.`
        : `Answered ${answered.length} of ${sess.questions.length} questions (not scored — AI offline).`;

    const activeRole = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, activeRole);
    saveState(s);

    return { question: q, session: sess, followupAdded };
  },

  getActions(): ActionItem[] {
    return getState().actions;
  },

  createAction(data: Partial<ActionItem> & { title: string; task: string }): ActionItem {
    const s = getState();
    const sk = data.skill_id ? s.skills.find((x) => x.id === data.skill_id) : undefined;
    const newAct: ActionItem = {
      id: `act-${Date.now()}`,
      student_id: s.student.id,
      skill_id: data.skill_id || null,
      skill_name: sk?.name || "General Goal",
      role_id: s.student.target_role_id,
      source: "custom",
      title: data.title,
      description: data.description || "",
      reason: data.reason || "Self-directed study task.",
      task: data.task,
      estimated_time: data.estimated_time || "1 hour",
      completion_criteria: data.completion_criteria || "Completed and verified.",
      priority: data.priority || "Medium",
      status: data.status || "Not Started",
      created_at: new Date().toISOString(),
      is_demo: false,
      is_self_reported: true,
    };
    s.actions.unshift(newAct);
    saveState(s);
    return newAct;
  },

  updateAction(id: string, patch: Partial<ActionItem>): ActionItem {
    const s = getState();
    const act = s.actions.find((x) => x.id === id);
    if (!act) throw new Error("Action not found");
    Object.assign(act, patch);
    if (patch.status === "Completed") act.completed_at = new Date().toISOString();
    else if (patch.status) act.completed_at = null;
    saveState(s);
    return act;
  },

  deleteAction(id: string): void {
    const s = getState();
    s.actions = s.actions.filter((x) => x.id !== id);
    saveState(s);
  },

  generateGroundedActions(): ActionItem[] {
    const s = getState();
    const role = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];
    regenerateActionsForRole(s, role);
    saveState(s);
    return s.actions;
  },

  getDashboard(): DashboardData {
    const s = getState();
    const role = s.roles.find((r) => r.id === s.student.target_role_id) || s.roles[0];

    let totalWeighted = 0;
    let totalWeight = 0;
    let measuredCount = 0;

    const unmeasured: DashboardData["skills_with_insufficient_evidence"] = [];
    const strongest: DashboardData["strongest_skills"] = [];
    const gaps: DashboardData["priority_improvement_areas"] = [];
    const allRoleSkills: DashboardData["all_role_skills"] = [];

    for (const req of role.requirements) {
      const sk = s.skills.find((x) => x.id === req.skill_id);
      const sName = req.skill_name || sk?.name || req.skill_id;
      const isMeasured = Boolean(sk && sk.estimated_level !== null);

      if (isMeasured && sk && sk.estimated_level !== null) {
        measuredCount++;
        totalWeighted += sk.estimated_level * req.weight;
        totalWeight += req.weight;
        const gap = Math.round((req.target_score - sk.estimated_level) * 10) / 10;
        const metric = {
          skill_id: req.skill_id,
          skill_name: sName,
          importance: req.importance,
          role_weight: req.weight,
          target_score: req.target_score,
          estimated_level: sk.estimated_level,
          status: sk.status,
          status_label: sk.status_label,
          confidence_score: sk.confidence_score,
          evidence_count: sk.evidence_count,
          latest_evidence_date: sk.latest_evidence_date,
          is_measured: true,
          gap_to_target: gap,
          contribution_to_readiness: Math.round(sk.estimated_level * req.weight * 10) / 10,
        };
        allRoleSkills.push(metric);
        if (sk.estimated_level >= 80) strongest.push(metric);
        if (gap > 0) gaps.push(metric);
      } else {
        const metric = {
          skill_id: req.skill_id,
          skill_name: sName,
          importance: req.importance,
          role_weight: req.weight,
          target_score: req.target_score,
          estimated_level: null,
          status: "INSUFFICIENT_EVIDENCE",
          status_label: "Not enough evidence",
          confidence_score: 0,
          evidence_count: 0,
          latest_evidence_date: null,
          is_measured: false,
          gap_to_target: null,
          contribution_to_readiness: null,
        };
        allRoleSkills.push(metric);
        unmeasured.push(metric);
      }
    }

    const readinessScore = totalWeight > 0 ? Math.round((totalWeighted / totalWeight) * 10) / 10 : 0;
    const coverage =
      role.requirements.length > 0
        ? Math.round((measuredCount / role.requirements.length) * 1000) / 10
        : 0;
    const isProvisional = coverage < 70;

    const openActions = s.actions.filter((a) => a.status !== "Completed");
    const nextBestStep =
      openActions.find((a) => a.priority === "High") || openActions[0] || null;

    const recentActivity: RecentActivityItem[] = [
      ...s.assessments.map((a) => ({
        id: a.id,
        type: "assessment" as const,
        title: a.title,
        detail: `${a.assessment_type} • ${a.normalized_score}%`,
        date: a.date,
        is_demo: a.is_demo,
        is_self_reported: a.is_self_reported,
      })),
      ...s.projects.map((p) => ({
        id: p.id,
        type: "project" as const,
        title: p.title,
        detail: `${p.role_title} • ${p.demonstrated_level}%`,
        date: p.end_date || p.start_date,
        is_demo: p.is_demo,
        is_self_reported: p.is_self_reported,
      })),
      ...s.sessions.map((sess) => ({
        id: sess.id,
        type: "interview" as const,
        title: `Interview: ${sess.target_role}`,
        detail: sess.overall_score !== null ? `Weighted score ${sess.overall_score}%` : "Not scored",
        date: sess.created_at.slice(0, 10),
        is_demo: sess.is_demo,
      })),
    ]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);

    const progressHistory = computeRealProgressHistory(s, role);

    return {
      student: s.student,
      target_role: role,
      readiness_score: readinessScore,
      is_provisional: isProvisional,
      evidence_coverage: coverage,
      total_required_skills: role.requirements.length,
      measured_skills_count: measuredCount,
      unmeasured_skills_count: unmeasured.length,
      skills_with_insufficient_evidence: unmeasured,
      strongest_skills: strongest.sort((a, b) => (b.estimated_level ?? 0) - (a.estimated_level ?? 0)),
      priority_improvement_areas: gaps.sort((a, b) => (b.gap_to_target ?? 0) - (a.gap_to_target ?? 0)),
      all_role_skills: allRoleSkills,
      next_best_step: nextBestStep,
      next_best_actions: openActions.slice(0, 4),
      recent_activity: recentActivity,
      progress_history: progressHistory,
      scoring_audit: {
        formula: "Readiness = Sum(Measured_Skill_Score * Role_Weight) / Sum(Measured_Weights)",
        source_weights: {
          Assessments: "35%",
          Projects: "30%",
          "AI Interviews": "20%",
          Certifications: "15%",
        },
        recency_multipliers: {
          "<= 90 days": "1.00x",
          "91 - 180 days": "0.90x",
          "181 - 365 days": "0.80x",
          "> 365 days": "0.70x",
        },
        calculation_steps: [
          `Evaluated ${role.requirements.length} required skills for ${role.title}.`,
          `Evidence Coverage: ${measuredCount} of ${role.requirements.length} skills measured (${coverage}%)${isProvisional ? " — marked Provisional (<70% coverage)." : "."}`,
          `Excluded ${unmeasured.length} unmeasured skill(s) so missing evidence is never penalized as 0%.`,
          `Role Readiness = ${readinessScore}%.`,
        ],
        note: "Self-reported coursework and projects are clearly labelled. Readiness below 70% coverage is marked Provisional.",
      },
      disclaimer: "Estimated from recorded evidence and practice interviews. Not a hiring prediction.",
    };
  },
};
