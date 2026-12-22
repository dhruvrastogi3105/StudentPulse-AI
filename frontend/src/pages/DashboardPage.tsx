import React, { useState } from "react";
import {
  Calculator,
  CheckCircle2,
  Circle,
  Clock,
  GraduationCap,
  FolderGit2,
  Mic,
  ArrowRight,
  Download,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { DashboardData, InterviewSession, Project } from "../types";
import { TrendChart } from "../components/TrendChart";
import { ScoreBadge } from "../components/ScoreBadge";
import { EvidenceBar } from "../components/EvidenceBar";
import { CalculationExplainerModal } from "../components/CalculationExplainerModal";
import { downloadSkillPassport } from "../services/extras";

interface DashboardPageProps {
  data: DashboardData;
  projects: Project[];
  sessions: InterviewSession[];
  onNavigate: (tab: any) => void;
  onToggleAction: (actionId: string, currentStatus: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  data,
  projects,
  sessions,
  onNavigate,
  onToggleAction,
}) => {
  const [showExplainer, setShowExplainer] = useState(false);
  const [skillFilter, setSkillFilter] = useState<"all" | "strengths" | "gaps">("all");

  const {
    target_role,
    readiness_score,
    is_provisional,
    evidence_coverage,
    total_required_skills,
    measured_skills_count,
    unmeasured_skills_count,
    skills_with_insufficient_evidence,
    strongest_skills,
    priority_improvement_areas,
    all_role_skills,
    next_best_step,
    next_best_actions,
    recent_activity,
    progress_history,
    scoring_audit,
  } = data;

  const displayedSkills =
    skillFilter === "strengths"
      ? strongest_skills
      : skillFilter === "gaps"
      ? [...skills_with_insufficient_evidence, ...priority_improvement_areas]
      : all_role_skills;

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "assessment":
        return <GraduationCap className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />;
      case "project":
        return <FolderGit2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />;
      case "interview":
        return <Mic className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
      default:
        return <CheckCircle2 className="w-3.5 h-3.5 text-teal-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-teal-600 dark:text-teal-400 mb-1">
            {target_role.department} • {total_required_skills} role skills
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {target_role.title}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            {target_role.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => setShowExplainer(true)}
            className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-navy-900 hover:bg-slate-100 dark:hover:bg-navy-800 border border-slate-300 dark:border-navy-700 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Calculator className="w-3.5 h-3.5 text-teal-500" />
            How scores work
          </button>
          <button
            onClick={() => downloadSkillPassport(data, projects, sessions)}
            className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-navy-900 hover:bg-slate-100 dark:hover:bg-navy-800 border border-slate-300 dark:border-navy-700 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-teal-500" />
            Skill Passport
          </button>
          <button
            onClick={() => onNavigate("profile")}
            className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-navy-900 hover:bg-slate-100 dark:hover:bg-navy-800 border border-slate-300 dark:border-navy-700 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            + Custom Role
          </button>
          <button
            onClick={() => onNavigate("interviews")}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Mic className="w-3.5 h-3.5" />
            Practise Interview
          </button>
        </div>
      </div>

      {/* 3 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Role Readiness
            </span>
            {is_provisional && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                <AlertTriangle className="w-3 h-3" />
                Provisional
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              {measured_skills_count > 0 ? `${readiness_score}%` : "0%"}
            </span>
            <span className="text-xs font-medium text-teal-600 dark:text-teal-400">
              {measured_skills_count} measured
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            {is_provisional
              ? "Marked provisional until evidence coverage reaches 70%."
              : "Role-weighted average across measured skills."}
          </p>
        </div>

        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-5 shadow-card">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Evidence Coverage
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              {evidence_coverage}%
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {measured_skills_count} of {total_required_skills} skills
            </span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-navy-800 h-1.5 rounded-full overflow-hidden mt-3">
            <div
              className="bg-teal-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${evidence_coverage}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-5 shadow-card">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Unmeasured Skills
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              {unmeasured_skills_count}
            </span>
            <span
              className={`text-xs font-medium ${
                unmeasured_skills_count > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-teal-600 dark:text-teal-400"
              }`}
            >
              {unmeasured_skills_count > 0 ? "Needs baseline" : "All covered"}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Excluded from average so missing data isn’t penalized as zero.
          </p>
        </div>
      </div>

      {/* Highlighted Next Best Step */}
      {next_best_step && (
        <div className="p-5 rounded-xl bg-teal-500/10 border border-teal-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-teal-600 text-white shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                Next Best Step
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {next_best_step.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {next_best_step.reason}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate("profile")}
            className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-navy-900 hover:bg-slate-100 dark:hover:bg-navy-800 border border-slate-300 dark:border-navy-700 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            + Custom Role
          </button>
          <button
            onClick={() => onNavigate("interviews")}
            className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center"
          >
            Practise Now
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Columns: Skill Chart + Real Progress */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Skill Chart vs Target Benchmarks
              </h3>
              <div className="inline-flex bg-slate-100 dark:bg-navy-950 p-1 rounded-lg border border-slate-200 dark:border-navy-700 text-xs">
                {[
                  { id: "all", label: `All (${all_role_skills.length})` },
                  { id: "strengths", label: `Strengths (${strongest_skills.length})` },
                  {
                    id: "gaps",
                    label: `Gaps (${
                      skills_with_insufficient_evidence.length + priority_improvement_areas.length
                    })`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setSkillFilter(tab.id as any)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      skillFilter === tab.id
                        ? "bg-white dark:bg-navy-800 text-slate-900 dark:text-white shadow-sm"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {displayedSkills.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No competencies match this filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-navy-800">
                {displayedSkills.map((skill) => (
                  <div key={skill.skill_id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        {skill.skill_name}
                      </span>
                      <ScoreBadge status={skill.status} label={skill.status_label} />
                    </div>
                    <EvidenceBar
                      score={skill.estimated_level}
                      target={skill.target_score}
                      showNumbers={true}
                    />
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {skill.is_measured
                          ? `${skill.evidence_count} evidence record${skill.evidence_count === 1 ? "" : "s"}`
                          : "No evidence recorded yet"}
                      </span>
                      {skill.is_measured && skill.gap_to_target !== null ? (
                        <span
                          className={
                            skill.gap_to_target > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-teal-600 dark:text-teal-400"
                          }
                        >
                          {skill.gap_to_target > 0
                            ? `${skill.estimated_level}% / ${skill.target_score}% target`
                            : `${skill.estimated_level}% (Meets target)`}
                        </span>
                      ) : (
                        <button
                          onClick={() => onNavigate("interviews")}
                          className="text-amber-600 dark:text-amber-400 hover:underline font-medium"
                        >
                          Take drill →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Real Progress Over Time
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Computed from recorded evidence
              </span>
            </div>
            <TrendChart data={progress_history} />
          </div>
        </div>

        {/* Right 5 Columns: Actions + Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Action Queue
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Synced to {target_role.title}
                </p>
              </div>
              <button
                onClick={() => onNavigate("actions")}
                className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
              >
                Weekly Plan
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {next_best_actions.length === 0 ? (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-xs text-slate-500 text-center">
                All active tasks for this role are complete.
              </div>
            ) : (
              <div className="space-y-3">
                {next_best_actions.slice(0, 3).map((act) => (
                  <div
                    key={act.id}
                    className="p-4 bg-slate-50 dark:bg-navy-950/70 border border-slate-200 dark:border-navy-800 rounded-lg flex items-start gap-3"
                  >
                    <button
                      onClick={() => onToggleAction(act.id, act.status)}
                      className="mt-0.5 text-slate-400 hover:text-teal-500 transition-colors shrink-0"
                      aria-label={`Mark ${act.title} completed`}
                    >
                      {act.status === "Completed" ? (
                        <CheckCircle2 className="w-4 h-4 text-teal-500" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {act.title}
                      </div>
                      <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {act.estimated_time}
                        </span>
                        <span
                          className={
                            act.priority === "High"
                              ? "text-amber-600 dark:text-amber-400 font-medium"
                              : ""
                          }
                        >
                          {act.priority}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 shadow-card">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Recent Activity
            </h3>
            {recent_activity && recent_activity.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-navy-800">
                {recent_activity.slice(0, 5).map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 shrink-0">
                      {getActivityIcon(item.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          {item.title}
                        </span>
                        {item.is_demo && (
                          <span className="text-[10px] px-1.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            Demo
                          </span>
                        )}
                        {item.is_self_reported && (
                          <span className="text-[10px] px-1.5 rounded bg-slate-200 dark:bg-navy-800 text-slate-600 dark:text-slate-300">
                            Self-reported
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.detail}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                      {item.date}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No activity recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      <CalculationExplainerModal
        isOpen={showExplainer}
        onClose={() => setShowExplainer(false)}
        auditData={scoring_audit}
      />
    </div>
  );
};
