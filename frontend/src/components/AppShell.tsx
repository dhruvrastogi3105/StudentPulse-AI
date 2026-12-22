import React, { useState } from "react";
import {
  LayoutDashboard,
  User,
  GraduationCap,
  Sparkles,
  FolderGit2,
  Mic,
  CheckSquare,
  RotateCcw,
  Target,
  Menu,
  X,
  ChevronDown,
  Activity,
  Sun,
  Moon,
  FileSearch,
  Home,
} from "lucide-react";
import { Role, Student, ThemeMode } from "../types";

export type TabKey =
  | "dashboard"
  | "profile"
  | "assessments"
  | "skills"
  | "projects"
  | "interviews"
  | "actions"
  | "match";

interface AppShellProps {
  currentTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  student: Student | null;
  roles: Role[];
  openActionCount: number;
  isSwitchingGoal: boolean;
  onSwitchGoal: (roleId: string) => Promise<void>;
  onOpenAuth: (mode: "signin" | "signup") => void;
  onSignOut: () => Promise<void>;
  authUserEmail?: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onGoHome: () => void;
  children: React.ReactNode;
}

const TAB_TITLES: Record<TabKey, string> = {
  dashboard: "Overview",
  actions: "Action & Weekly Plan",
  skills: "Skills & Evidence",
  assessments: "Assessments",
  projects: "Projects & GitHub",
  interviews: "AI Interview Studio",
  match: "Resume & JD Match",
  profile: "Roles & Profile",
};

export const AppShell: React.FC<AppShellProps> = ({
  currentTab,
  onSelectTab,
  student,
  roles,
  openActionCount,
  isSwitchingGoal,
  onSwitchGoal,
  onOpenAuth,
  onSignOut,
  authUserEmail,
  theme,
  onToggleTheme,
  onGoHome,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: {
    key: TabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { key: "dashboard", label: "Overview", icon: LayoutDashboard },
    { key: "interviews", label: "Interview Practice", icon: Mic },
    {
      key: "actions",
      label: "Action & Weekly Plan",
      icon: CheckSquare,
      badge: openActionCount > 0 ? openActionCount : undefined,
    },
    { key: "match", label: "Resume & JD Match", icon: FileSearch },
    { key: "skills", label: "Skills & Evidence", icon: Sparkles },
    { key: "projects", label: "Projects & GitHub", icon: FolderGit2 },
    { key: "assessments", label: "Assessments", icon: GraduationCap },
    { key: "profile", label: "Roles & Profile", icon: User },
  ];

  const handleNavClick = (tab: TabKey) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white/80 dark:bg-[#0D1322]/85 backdrop-blur-xl border-r border-black/[0.06] dark:border-white/[0.08]">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-navy-700/80 shrink-0">
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left group"
          title="Return to Landing Page"
        >
          <div className="w-8 h-8 rounded-lg bg-navy-900 dark:bg-teal-500/15 border border-navy-800 dark:border-teal-500/30 text-teal-400 flex items-center justify-center">
            <Activity className="w-4 h-4 stroke-[2.25]" />
          </div>
          <div>
            <span className="font-semibold text-[15px] text-slate-900 dark:text-slate-100 tracking-tight block leading-none">
              StudentPulse
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              Career Readiness
            </span>
          </div>
        </button>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => handleNavClick(item.key)}
              aria-current={isActive ? "page" : undefined}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-[13px] font-medium rounded-lg transition-colors ${
                isActive
                  ? "bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/25"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-navy-800 border border-transparent"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 ${
                    isActive ? "text-teal-600 dark:text-teal-400" : "text-slate-400 dark:text-slate-500"
                  }`}
                />
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full tabular-nums ${
                    isActive
                      ? "bg-teal-500/20 text-teal-700 dark:text-teal-200"
                      : "bg-slate-200 dark:bg-navy-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Profile & Demo Reset */}
      <div className="p-4 border-t border-slate-200 dark:border-navy-700/80 space-y-3 shrink-0">
        {student && (
          <button
            onClick={() => handleNavClick("profile")}
            className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors text-left"
          >
            <div className="w-8 h-8 rounded-full bg-navy-900 dark:bg-navy-800 border border-navy-700 text-white flex items-center justify-center font-medium text-xs shrink-0">
              {student.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                  {student.name}
                </span>
                {student.is_demo ? (
                  <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                    Demo
                  </span>
                ) : (
                  <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-slate-200 dark:bg-navy-800 text-slate-600 dark:text-slate-300">
                    Self
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {student.university || "Browser Profile"}
              </div>
            </div>
          </button>
        )}

        <div className="flex items-center justify-between px-2 pt-2 border-t border-slate-200 dark:border-navy-700/60">
          <button
            onClick={onGoHome}
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
          >
            <Home className="w-3 h-3" />
            Home
          </button>
          {authUserEmail ? (
            <button
              onClick={onSignOut}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:text-rose-400 px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
            >
              Sign Out
            </button>
          ) : (
            <button
              onClick={() => onOpenAuth("signin")}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-600 dark:text-teal-400 px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
            >
              Sign In / Sign Up
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-[#080C16] flex font-sans text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-md"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/75 dark:bg-[#080C16]/80 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08] px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {TAB_TITLES[currentTab]}
            </h1>
            {student?.is_demo && (
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                Demo Data
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {student && roles.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Target className="w-3.5 h-3.5 text-teal-500" />
                  Role
                </span>
                <div className="relative">
                  <select
                    id="global-goal-switcher"
                    aria-label="Switch active career role"
                    value={student.target_role_id || ""}
                    disabled={isSwitchingGoal}
                    onChange={(e) => {
                      if (e.target.value === "__create_custom__") {
                        onSelectTab("profile");
                        return;
                      }
                      onSwitchGoal(e.target.value);
                    }}
                    style={{ WebkitAppearance: "none", appearance: "none" }}
                    className="bg-slate-100 dark:bg-navy-900 hover:bg-slate-200/70 dark:hover:bg-navy-800 border border-slate-300 dark:border-navy-700 text-slate-900 dark:text-slate-100 text-xs font-medium rounded-lg pl-3 pr-8 py-2 cursor-pointer transition-colors focus:border-teal-500 outline-none max-w-[160px] sm:max-w-[240px] truncate disabled:opacity-60"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                    <option value="__create_custom__">+ Add Custom Role...</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            )}

            <button
              onClick={onToggleTheme}
              className="p-2 rounded-lg border border-slate-300 dark:border-navy-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 dark:border-navy-700/70 py-4 px-4 sm:px-8 text-xs text-slate-500 dark:text-slate-400">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>StudentPulse AI • Stored locally in your browser</span>
            <span>Estimated from recorded evidence & practice interviews, not a hiring guarantee.</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
