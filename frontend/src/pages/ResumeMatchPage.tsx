import React, { useState, useEffect } from "react";
import { FileSearch, CheckCircle2, AlertTriangle, Sparkles, Save } from "lucide-react";
import { JobMatchAnalysis, Role, SkillItem } from "../types";
import { storage } from "../services/storage";
import { analyzeResumeAndJobMatch } from "../services/extras";

interface ResumeMatchPageProps {
  activeRole?: Role;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const ResumeMatchPage: React.FC<ResumeMatchPageProps> = ({
  activeRole,
  onNotify,
}) => {
  const [resumeText, setResumeText] = useState("");
  const [jobTitle, setJobTitle] = useState(activeRole?.title || "");
  const [jobDescription, setJobDescription] = useState("");
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [analysis, setAnalysis] = useState<JobMatchAnalysis | null>(null);

  useEffect(() => {
    const saved = storage.getResume();
    if (saved) setResumeText(saved.raw_text);
    setSkills(storage.getSkills());
  }, []);

  useEffect(() => {
    if (activeRole && !jobTitle) setJobTitle(activeRole.title);
  }, [activeRole]);

  const handleSaveResume = () => {
    storage.saveResume(resumeText, skills);
    onNotify("Resume saved locally (labelled Self-reported).");
  };

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRole) return;
    if (!resumeText.trim() || !jobDescription.trim()) {
      onNotify("Paste both your resume and a job description to analyze match.", true);
      return;
    }
    storage.saveResume(resumeText, skills);
    const result = analyzeResumeAndJobMatch(
      resumeText,
      jobTitle,
      jobDescription,
      activeRole,
      skills
    );
    setAnalysis(result);
    onNotify("Resume & Job Description match updated.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Compare your <span className="font-medium text-amber-600 dark:text-amber-400">Self-reported</span> resume against a target job description for{" "}
            <strong className="text-slate-900 dark:text-white">{activeRole?.title}</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveResume}
          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-navy-700 bg-white dark:bg-navy-900 text-xs font-medium hover:bg-slate-100 dark:hover:bg-navy-800 inline-flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5 text-teal-500" />
          Save Resume
        </button>
      </div>

      <form onSubmit={handleAnalyze} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-5 space-y-3 shadow-card">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-900 dark:text-white">
              Your Resume (Self-reported)
            </label>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-navy-800 text-slate-500">
              Stored in browser
            </span>
          </div>
          <textarea
            rows={9}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste your resume text, skills, coursework, and projects..."
            className="w-full p-3 text-xs rounded-lg border border-slate-300 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 outline-none focus:border-teal-500 leading-relaxed"
          />
        </div>

        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-5 space-y-3 shadow-card">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-900 dark:text-white">
              Target Job Description
            </label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Job title"
              className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 outline-none"
            />
          </div>
          <textarea
            rows={9}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job posting requirements and responsibilities here..."
            className="w-full p-3 text-xs rounded-lg border border-slate-300 dark:border-navy-700 bg-slate-50 dark:bg-navy-950 outline-none focus:border-teal-500 leading-relaxed"
          />
        </div>

        <div className="lg:col-span-2 flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            <FileSearch className="w-4 h-4" />
            Analyze Resume & JD Match
          </button>
        </div>
      </form>

      {analysis && (
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700/80 rounded-xl p-6 space-y-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-navy-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Match Report — {analysis.job_title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                JD Keyword Coverage: {analysis.keyword_coverage}%
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Overall Match</div>
              <div className="text-3xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                {analysis.match_percentage}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-teal-500/10 border border-teal-500/25">
              <div className="font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1.5 mb-2">
                <CheckCircle2 className="w-4 h-4" />
                Matched Role Skills ({analysis.matched_skills.length})
              </div>
              <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                {analysis.matched_skills.length > 0 ? (
                  analysis.matched_skills.map((s) => <li key={s}>• {s}</li>)
                ) : (
                  <li>None detected yet.</li>
                )}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25">
              <div className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5 mb-2">
                <AlertTriangle className="w-4 h-4" />
                Missing / Weak Skills ({analysis.missing_skills.length})
              </div>
              <ul className="space-y-1 text-slate-700 dark:text-slate-200">
                {analysis.missing_skills.length > 0 ? (
                  analysis.missing_skills.map((s) => <li key={s}>• {s}</li>)
                ) : (
                  <li>All role skills covered!</li>
                )}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-xs space-y-1.5">
            <div className="font-semibold flex items-center gap-1.5 text-slate-900 dark:text-white">
              <Sparkles className="w-3.5 h-3.5 text-teal-500" />
              Recommendations
            </div>
            {analysis.suggestions.map((sug, idx) => (
              <p key={idx} className="text-slate-600 dark:text-slate-300">
                • {sug}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
