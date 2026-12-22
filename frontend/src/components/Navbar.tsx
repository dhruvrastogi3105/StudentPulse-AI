import React from "react";
import {
  LayoutDashboard,
  User,
  GraduationCap,
  Sparkles,
  FolderGit2,
  Mic,
  CheckSquare,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { Student } from "../types";

export type TabKey =
  | "dashboard"
  | "profile"
  | "assessments"
  | "skills"
  | "projects"
  | "interviews"
  | "actions";

interface NavbarProps {
  currentTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  student: Student | null;
  onResetDemo: () => Promise<void>;
  isResetting: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  student,
  onResetDemo,
  isResetting,
}) => {
  const navItems: { key: TabKey; label: string; icon: React.FC<{ className?: string }> }[] = [
    { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { key: "profile", label: "Profile & Goal", icon: User },
    { key: "assessments", label: "Assessments", icon: GraduationCap },
    { key: "skills", label: "Skills & Evidence", icon: Sparkles },
    { key: "projects", label: "Projects", icon: FolderGit2 },
    { key: "interviews", label: "Interview Practice", icon: Mic },
    { key: "actions", label: "Action Plan", icon: CheckSquare },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      {/* Top Banner: Synthetic Demo Data Notice */}
      <div className="bg-slate-900 text-slate-300 px-4 py-1.5 text-xs flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20 text-[11px]">
            <ShieldAlert className="w-3 h-3" />
            SYNTHETIC DEMO DATA
          </span>
          <span className="hidden sm:inline text-slate-400">
            For college career development demonstration only. Contains no real student PII.
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onResetDemo}
            disabled={isResetting}
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-0.5 rounded transition-colors disabled:opacity-50"
            title="Reset database to default synthetic journey"
          >
            <RotateCcw className={`w-3 h-3 ${isResetting ? "animate-spin" : ""}`} />
            {isResetting ? "Resetting..." : "Reset Demo Data"}
          </button>
        </div>
      </div>

      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & College Brand */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              SP
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base text-slate-900 tracking-tight">
                  StudentPulse AI
                </span>
                <span className="text-[10px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                  Career Readiness MVP
                </span>
              </div>
              <span className="text-[11px] text-slate-500 block leading-tight">
                Pacific Crest University • Advising & Competency Center
              </span>
            </div>
          </div>

          {/* Student Profile Pill */}
          {student && (
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-semibold text-slate-900">{student.name}</div>
                <div className="text-[11px] text-slate-500">
                  {student.major} • Class of {student.graduation_year}
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center font-semibold text-xs border border-slate-700">
                {student.name.charAt(0)}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <nav className="flex space-x-1 sm:space-x-4 overflow-x-auto no-scrollbar border-t border-slate-100 py-1" aria-label="Tabs">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => onSelectTab(item.key)}
                className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-slate-100 text-teal-800 font-semibold border-b-2 border-teal-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-teal-700" : "text-slate-400"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
