import React, { useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  Mic,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { Role, RoleRequirement, SkillItem } from "../types";
import { suggestRoleSkillsWithAI } from "../services/aiClient";

interface OnboardingFlowProps {
  roles: Role[];
  skills: SkillItem[];
  onComplete: (params: {
    name: string;
    roleId: string;
    customRole?: Omit<Role, "is_custom">;
    resumeText: string;
    startInterviewImmediately: boolean;
  }) => Promise<void>;
  onBackToLanding: () => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  roles,
  skills,
  onComplete,
  onBackToLanding,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [studentName, setStudentName] = useState("Alex Rivera");
  const [selectedRoleId, setSelectedRoleId] = useState(roles[0]?.id || "role-swe");

  // Custom role state
  const [showCustom, setShowCustom] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [suggestedReqs, setSuggestedReqs] = useState<RoleRequirement[]>([]);
  const [selectedCustomSkillIds, setSelectedCustomSkillIds] = useState<string[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);

  // Resume state
  const [resumeText, setResumeText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSuggestCustomSkills = async () => {
    if (!customTitle.trim()) return;
    setIsSuggesting(true);
    try {
      const reqs = await suggestRoleSkillsWithAI(customTitle, customDesc, skills);
      setSuggestedReqs(reqs);
      setSelectedCustomSkillIds(reqs.map((r) => r.skill_id));
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleFinish = async (startInterviewImmediately: boolean) => {
    setIsSubmitting(true);
    try {
      let customRole: Omit<Role, "is_custom"> | undefined;
      let roleId = selectedRoleId;

      if (showCustom && customTitle.trim()) {
        roleId = `role-custom-${Date.now()}`;
        const baseReqs =
          suggestedReqs.length > 0
            ? suggestedReqs
            : await suggestRoleSkillsWithAI(customTitle, customDesc, skills);
        const reqs =
          selectedCustomSkillIds.length > 0
            ? baseReqs.filter((r) => selectedCustomSkillIds.includes(r.skill_id))
            : baseReqs;
        customRole = {
          id: roleId,
          title: customTitle.trim(),
          department: "Custom",
          description: customDesc.trim() || `Custom target role for ${customTitle.trim()}`,
          requirements: reqs,
        };
      }

      await onComplete({
        name: studentName.trim() || "Student",
        roleId,
        customRole,
        resumeText,
        startInterviewImmediately,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="border-b border-slate-200 dark:border-navy-700/70 bg-white dark:bg-navy-900 px-5 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Activity className="w-5 h-5 text-teal-500" />
          <span className="font-semibold text-sm">StudentPulse Onboarding</span>
        </div>
        <button
          onClick={onBackToLanding}
          className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-5 py-10">
        {/* Progress indicator */}
        <div className="flex items-center justify-between mb-8">
          {[
            { num: 1, label: "Choose Role" },
            { num: 2, label: "Paste Resume" },
            { num: 3, label: "First Interview" },
          ].map((s) => (
            <div key={s.num} className="flex items-center gap-2">
              <div
                className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center border ${
                  step > s.num
                    ? "bg-teal-600 border-teal-600 text-white"
                    : step === s.num
                    ? "bg-teal-500/15 border-teal-500 text-teal-600 dark:text-teal-300"
                    : "border-slate-300 dark:border-navy-700 text-slate-400"
                }`}
              >
                {step > s.num ? <Check className="w-3.5 h-3.5" /> : s.num}
              </div>
              <span
                className={`text-xs font-medium ${
                  step === s.num ? "text-slate-900 dark:text-white" : "text-slate-500"
                }`}
              >
                {s.label}
              </span>
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-2xl p-6 sm:p-8 shadow-card">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold">What role are you preparing for?</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Your target role determines interview questions, skill weights, and your weekly plan.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Your Name (Self-reported)
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 outline-none focus:border-teal-500"
                  placeholder="Enter your name"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {roles.map((r) => {
                  const active = !showCustom && selectedRoleId === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setShowCustom(false);
                        setSelectedRoleId(r.id);
                      }}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        active
                          ? "border-teal-500 bg-teal-500/10"
                          : "border-slate-200 dark:border-navy-700 hover:border-slate-300 dark:hover:border-navy-600"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{r.title}</span>
                        <Target className={`w-4 h-4 ${active ? "text-teal-500" : "text-slate-400"}`} />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {r.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowCustom((v) => !v)}
                  className="text-xs font-medium text-teal-600 dark:text-teal-400 inline-flex items-center gap-1.5 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showCustom ? "Choose a standard role instead" : "Create a custom role with AI skill suggestions"}
                </button>

                {showCustom && (
                  <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-700 space-y-3 text-xs">
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Custom role title (e.g. ML Engineer)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-navy-700 bg-white dark:bg-navy-900 outline-none"
                    />
                    <input
                      type="text"
                      value={customDesc}
                      onChange={(e) => setCustomDesc(e.target.value)}
                      placeholder="Short role focus (optional)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-navy-700 bg-white dark:bg-navy-900 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSuggestCustomSkills}
                      disabled={isSuggesting || !customTitle.trim()}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {isSuggesting ? "Suggesting skills..." : "Suggest Skills & Targets"}
                    </button>
                    {suggestedReqs.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <div className="font-semibold text-teal-700 dark:text-teal-300">
                          Suggested Topics (at top — click to select/deselect):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestedReqs.map((req) => {
                            const active = selectedCustomSkillIds.includes(req.skill_id);
                            return (
                              <button
                                key={req.skill_id}
                                type="button"
                                onClick={() =>
                                  setSelectedCustomSkillIds((prev) =>
                                    prev.includes(req.skill_id)
                                      ? prev.filter((id) => id !== req.skill_id)
                                      : [...prev, req.skill_id]
                                  )
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                                  active
                                    ? "bg-teal-600 border-teal-600 text-white"
                                    : "bg-white dark:bg-navy-900 border-slate-300 dark:border-navy-700 text-slate-600 dark:text-slate-300"
                                }`}
                              >
                                {active ? "✓ " : "+ "}
                                {req.skill_name} ({req.target_score}%)
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-2"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/25 mb-2">
                  Self-reported input
                </div>
                <h1 className="text-xl font-bold">Paste your resume or project summary</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Optional. We use project context (without personal details) to tailor project-based interview questions.
                </p>
              </div>

              <textarea
                rows={7}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your resume text, coursework, or key projects here..."
                className="w-full p-3.5 text-xs rounded-xl border border-slate-300 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 outline-none focus:border-teal-500 leading-relaxed"
              />

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-2"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold">Ready for your first interview?</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Take a 5-question adaptive interview right now to establish baseline evidence, or explore your dashboard first.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-700 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-semibold">
                  <FileText className="w-4 h-4 text-teal-500" />
                  <span>What happens next</span>
                </div>
                <ul className="space-y-1 text-slate-600 dark:text-slate-400 list-disc list-inside">
                  <li>5 questions prioritized by role weight and skill gap (including behavioural & project-based).</li>
                  <li>One question at a time with optional timer and voice input.</li>
                  <li>Scores and readiness update immediately in browser storage.</li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline text-left"
                >
                  ← Back
                </button>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleFinish(false)}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-navy-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-navy-800"
                  >
                    Go to Dashboard
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleFinish(true)}
                    className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <Mic className="w-4 h-4" />
                    {isSubmitting ? "Preparing..." : "Start First Interview"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
