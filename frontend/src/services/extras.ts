import {
  DashboardData,
  InterviewSession,
  JobMatchAnalysis,
  Project,
  Role,
  SkillItem,
  WeeklyPlanDay,
} from "../types";

/**
 * Resume & Job Description matching against role competencies and keywords.
 */
export function analyzeResumeAndJobMatch(
  resumeText: string,
  jobTitle: string,
  jobDescription: string,
  role: Role,
  skills: SkillItem[]
): JobMatchAnalysis {
  const resumeLower = resumeText.toLowerCase();
  const jdLower = jobDescription.toLowerCase();

  const skillKeywords: Record<string, string[]> = {
    "skill-ds-algo": ["algorithm", "data structure", "tree", "graph", "complexity", "leetcode", "hash"],
    "skill-databases": ["sql", "postgres", "mysql", "sqlite", "database", "schema", "index", "query"],
    "skill-sys-design": ["distributed", "cache", "redis", "kafka", "microservice", "scalab", "consensus", "grpc"],
    "skill-api-dev": ["api", "rest", "graphql", "fastapi", "express", "node", "backend", "endpoint", "auth"],
    "skill-cloud-devops": ["docker", "kubernetes", "aws", "gcp", "azure", "ci/cd", "github actions", "terraform"],
    "skill-testing": ["test", "pytest", "jest", "unit test", "integration", "qa", "coverage", "tdd"],
    "skill-communication": ["team", "collaborat", "mentor", "document", "present", "stakeholder", "agile"],
    "skill-data-viz": ["tableau", "powerbi", "matplotlib", "pandas", "eda", "visualization", "dashboard", "chart"],
    "skill-ui-ux": ["figma", "wireframe", "wcag", "accessibility", "user research", "prototype", "usability"],
  };

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of role.requirements) {
    const sk = skills.find((s) => s.id === req.skill_id);
    const name = req.skill_name || sk?.name || req.skill_id;
    const keys = skillKeywords[req.skill_id] || [name.toLowerCase()];
    const inResume = keys.some((k) => resumeLower.includes(k));
    const hasEvidence = sk && sk.estimated_level !== null && sk.estimated_level >= 60;

    if (inResume || hasEvidence) {
      matchedSkills.push(name);
    } else {
      missingSkills.push(name);
    }
  }

  // Extract JD keywords (words > 4 chars appearing in JD)
  const jdTokens = Array.from(
    new Set(
      jdLower
        .replace(/[^a-z0-9+/#.\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !["with", "that", "this", "from", "will", "your", "team", "work", "have", "able"].includes(w))
    )
  ).slice(0, 25);

  const matchedKeywords = jdTokens.filter((tok) => resumeLower.includes(tok));
  const keywordCoverage =
    jdTokens.length > 0 ? Math.round((matchedKeywords.length / jdTokens.length) * 100) : 0;

  const skillRatio =
    role.requirements.length > 0 ? matchedSkills.length / role.requirements.length : 0;
  const matchPercentage = Math.round(skillRatio * 70 + (keywordCoverage / 100) * 30);

  const suggestions: string[] = [];
  if (missingSkills.length > 0) {
    suggestions.push(`Add project or coursework evidence for: ${missingSkills.join(", ")}.`);
  }
  if (keywordCoverage < 50 && jdTokens.length > 0) {
    const missingKw = jdTokens.filter((t) => !resumeLower.includes(t)).slice(0, 6);
    suggestions.push(`Mirror relevant job keywords in your resume bullets: ${missingKw.join(", ")}.`);
  }
  if (suggestions.length === 0) {
    suggestions.push("Strong alignment! Run a Hard-difficulty interview drill to validate depth.");
  }

  return {
    job_title: jobTitle || role.title,
    job_description: jobDescription,
    match_percentage: Math.min(100, Math.max(0, matchPercentage)),
    matched_skills: matchedSkills,
    missing_skills: missingSkills,
    keyword_coverage: keywordCoverage,
    suggestions,
    analyzed_at: new Date().toISOString(),
  };
}

/**
 * Import metadata from a public GitHub repository URL.
 */
export async function fetchPublicGitHubRepo(
  repoUrl: string,
  availableSkills: SkillItem[]
): Promise<{
  title: string;
  description: string;
  tools: string;
  repository_url: string;
  start_date: string;
  end_date: string;
  personal_contribution: string;
  suggested_skill_ids: string[];
}> {
  const match = repoUrl.trim().match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (!match) {
    throw new Error("Enter a valid public GitHub URL (e.g. https://github.com/owner/repo).");
  }
  const owner = match[1];
  const repo = match[2].replace(/\.git$/, "");

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
  if (!res.ok) {
    if (res.status === 404) throw new Error("Repository not found or is private.");
    if (res.status === 403) throw new Error("GitHub API rate limit reached. Try again shortly.");
    throw new Error(`GitHub API returned ${res.status}.`);
  }

  const data = (await res.json()) as {
    name: string;
    full_name: string;
    description: string | null;
    language: string | null;
    topics?: string[];
    stargazers_count: number;
    created_at: string;
    pushed_at: string;
    html_url: string;
  };

  let languages: string[] = data.language ? [data.language] : [];
  try {
    const langRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/languages`);
    if (langRes.ok) {
      const langJson = (await langRes.json()) as Record<string, number>;
      languages = Object.keys(langJson).slice(0, 6);
    }
  } catch {
    // Ignore secondary languages failure
  }

  const toolsList = Array.from(new Set([...languages, ...(data.topics || []).slice(0, 4)]));
  const combined = `${data.description || ""} ${toolsList.join(" ")}`.toLowerCase();

  const suggestedIds: string[] = [];
  const mapChecks: Array<[string, string[]]> = [
    ["skill-api-dev", ["api", "rest", "fastapi", "express", "node", "python", "go", "typescript"]],
    ["skill-databases", ["sql", "postgres", "sqlite", "mysql", "prisma", "database"]],
    ["skill-cloud-devops", ["docker", "kubernetes", "ci", "terraform", "aws", "cloud"]],
    ["skill-testing", ["test", "jest", "pytest", "vitest"]],
    ["skill-sys-design", ["distributed", "cache", "redis", "grpc", "microservice"]],
    ["skill-ds-algo", ["algorithm", "graph", "tree", "c++", "rust"]],
    ["skill-data-viz", ["jupyter", "pandas", "matplotlib", "chart", "analytics"]],
    ["skill-ui-ux", ["react", "tailwind", "css", "figma", "ui", "frontend"]],
  ];

  for (const [sid, kws] of mapChecks) {
    if (kws.some((k) => combined.includes(k)) && availableSkills.some((s) => s.id === sid)) {
      suggestedIds.push(sid);
    }
  }
  if (suggestedIds.length === 0 && availableSkills.length > 0) {
    suggestedIds.push(availableSkills[0].id);
  }

  return {
    title: data.name,
    description: data.description || `Public GitHub repository ${data.full_name} (${data.stargazers_count} stars).`,
    tools: toolsList.join(", ") || "Git",
    repository_url: data.html_url,
    start_date: data.created_at.slice(0, 10),
    end_date: data.pushed_at.slice(0, 10),
    personal_contribution: `Authored and maintained ${data.full_name} using ${toolsList.join(", ") || "modern tooling"}. (Edit to specify your exact contribution.)`,
    suggested_skill_ids: suggestedIds.slice(0, 3),
  };
}

/**
 * Build an adaptive 7-day weekly study & practice plan from current gaps.
 */
export function buildAdaptiveWeeklyPlan(dashboard: DashboardData): WeeklyPlanDay[] {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const prioritySkills = [
    ...dashboard.skills_with_insufficient_evidence,
    ...dashboard.priority_improvement_areas,
    ...dashboard.all_role_skills,
  ].filter((v, idx, arr) => arr.findIndex((x) => x.skill_id === v.skill_id) === idx);

  if (prioritySkills.length === 0) return [];

  return days.map((day, idx) => {
    const sk = prioritySkills[idx % prioritySkills.length];
    const isUnmeasured = !sk.is_measured;
    const activity_type: WeeklyPlanDay["activity_type"] =
      idx === 2 || idx === 5
        ? "Interview Drill"
        : isUnmeasured
        ? "Project"
        : idx === 6
        ? "Review"
        : "Study";

    const task = isUnmeasured
      ? `Establish baseline evidence for ${sk.skill_name} (take a 5-min drill or log a project).`
      : activity_type === "Interview Drill"
      ? `Practice 2 ${sk.skill_name} questions focusing on concrete examples.`
      : activity_type === "Review"
      ? `Review strongest/weakest rubric feedback and update your Skill Passport.`
      : `Close ${Math.max(0, sk.gap_to_target ?? 0)}% gap in ${sk.skill_name} toward ${sk.target_score}% target.`;

    return {
      day,
      focus_skill: sk.skill_name,
      activity_type,
      task,
      duration_mins: activity_type === "Review" ? 30 : 45,
      completed: false,
    };
  });
}

/**
 * Generate and download a standalone HTML Skill Passport.
 */
export function downloadSkillPassport(
  dashboard: DashboardData,
  projects: Project[],
  sessions: InterviewSession[]
): void {
  const { student, target_role, readiness_score, is_provisional, evidence_coverage, all_role_skills } =
    dashboard;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Skill Passport — ${student.name}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; max-width: 820px; margin: 40px auto; padding: 0 24px; line-height: 1.5; }
  .header { border-bottom: 2px solid #0D9488; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #F1F5F9; color: #0F172A; }
  .badge-amber { background: #FEF3C7; color: #92400E; }
  .badge-teal { background: #CCFBF1; color: #115E59; }
  .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 28px; }
  .kpi { border: 1px solid #E2E8F0; border-radius: 10px; padding: 16px; background: #F8FAFC; }
  .kpi-val { font-size: 28px; font-weight: 700; color: #0F172A; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 28px; font-size: 14px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #E2E8F0; }
  th { background: #F8FAFC; font-weight: 600; color: #475569; font-size: 12px; text-transform: uppercase; }
  .footer { font-size: 12px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 16px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1 style="margin:0;font-size:24px;">StudentPulse Skill Passport</h1>
      <p style="margin:4px 0 0;color:#475569;">${student.name} • ${student.university || "Independent Learner"} • Target: <strong>${target_role.title}</strong></p>
    </div>
    <div>
      ${student.is_demo ? '<span class="badge badge-amber">DEMO DATA</span>' : '<span class="badge">Self-Reported & Practice Evidence</span>'}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div style="font-size:12px;color:#64748B;">Role Readiness</div>
      <div class="kpi-val">${readiness_score}%</div>
      ${is_provisional ? '<span class="badge badge-amber">Provisional (&lt;70% coverage)</span>' : '<span class="badge badge-teal">Verified Coverage</span>'}
    </div>
    <div class="kpi">
      <div style="font-size:12px;color:#64748B;">Evidence Coverage</div>
      <div class="kpi-val">${evidence_coverage}%</div>
      <div style="font-size:12px;color:#475569;">${dashboard.measured_skills_count} of ${dashboard.total_required_skills} skills measured</div>
    </div>
    <div class="kpi">
      <div style="font-size:12px;color:#64748B;">Practice Interviews</div>
      <div class="kpi-val">${sessions.length}</div>
      <div style="font-size:12px;color:#475569;">${projects.length} documented projects</div>
    </div>
  </div>

  <h2>Role Competency Breakdown</h2>
  <table>
    <thead>
      <tr><th>Skill</th><th>Importance</th><th>Level</th><th>Target</th><th>Status</th></tr>
    </thead>
    <tbody>
      ${all_role_skills
        .map(
          (sk) => `<tr>
          <td><strong>${sk.skill_name}</strong></td>
          <td>${sk.importance} (${sk.role_weight}x)</td>
          <td>${sk.estimated_level !== null ? `${sk.estimated_level}%` : "—"}</td>
          <td>${sk.target_score}%</td>
          <td>${sk.status_label}</td>
        </tr>`
        )
        .join("")}
    </tbody>
  </table>

  <h2>Documented Projects</h2>
  <ul>
    ${
      projects.length > 0
        ? projects
            .map(
              (p) =>
                `<li><strong>${p.title}</strong> (${p.role_title}) — ${p.personal_contribution} <em>[${p.is_demo ? "Demo" : p.is_github_import ? "GitHub Import" : "Self-reported"}]</em></li>`
            )
            .join("")
        : "<li>No projects logged yet.</li>"
    }
  </ul>

  <div class="footer">
    Generated by StudentPulse AI on ${new Date().toISOString().slice(0, 10)}. ${dashboard.disclaimer}
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `skill-passport-${student.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
