import React, { useState, useEffect, useCallback } from "react";
import { AppShell, TabKey } from "./components/AppShell";
import { LandingPage } from "./components/LandingPage";
import { OnboardingFlow } from "./components/OnboardingFlow";
import { AuthModal } from "./components/AuthModal";
import { DashboardPage } from "./pages/DashboardPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AssessmentsPage } from "./pages/AssessmentsPage";
import { SkillsPage } from "./pages/SkillsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { InterviewPracticePage } from "./pages/InterviewPracticePage";
import { ActionPlanPage } from "./pages/ActionPlanPage";
import { ResumeMatchPage } from "./pages/ResumeMatchPage";
import {
  AppViewMode,
  DashboardData,
  InterviewSession,
  Project,
  Role,
  SkillItem,
  Student,
  ThemeMode,
} from "./types";
import { api } from "./services/api";
import { storage } from "./services/storage";
import { firebaseSignOut } from "./services/firebaseClient";

export const App: React.FC = () => {
  const [theme, setTheme] = useState<ThemeMode>(() => storage.getTheme());
  const [viewMode, setViewMode] = useState<AppViewMode>(() => storage.getViewMode());
  const [currentTab, setCurrentTab] = useState<TabKey>("dashboard");

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"signin" | "signup">("signin");
  const [authUid, setAuthUid] = useState<string | null>(() => storage.getAuthUid());

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [openActionCount, setOpenActionCount] = useState<number>(0);

  const [loading, setLoading] = useState<boolean>(true);
  const [isSwitchingGoal, setIsSwitchingGoal] = useState<boolean>(false);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    storage.setTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const showToast = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3500);
  }, []);

  const loadAll = useCallback(
    async (toastMsg?: string) => {
      try {
        const [dash, stu, roleList, skillList, projList, sessList, actionList] =
          await Promise.all([
            api.getDashboard(),
            api.getStudent(),
            api.getRoles(),
            api.getSkills(),
            api.getProjects(),
            api.getInterviewSessions(),
            api.getActions(),
          ]);
        setDashboardData(dash);
        setStudent(stu);
        setRoles(roleList);
        setSkills(skillList);
        setProjects(projList);
        setSessions(sessList);
        setOpenActionCount(actionList.filter((a) => a.status !== "Completed").length);
        if (toastMsg) {
          showToast(toastMsg);
        }
      } catch (err: any) {
        console.error("Failed to load StudentPulse data:", err);
        showToast("Unable to refresh data. Please retry.", true);
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleOpenAuth = (mode: "signin" | "signup") => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = async (info: {
    uid: string;
    name: string;
    email: string;
    username: string;
    savedAppState?: Record<string, unknown> | null;
  }) => {
    storage.setAuthUserSession(info);
    setAuthUid(info.uid);
    storage.setViewMode("app");
    setViewMode("app");
    setCurrentTab("dashboard");
    await loadAll(`Signed in as ${info.name} (${info.email}).`);
  };

  const handleSignOut = async () => {
    await firebaseSignOut();
    storage.clearAuthUserSession();
    setAuthUid(null);
    storage.setViewMode("landing");
    setViewMode("landing");
    showToast("Signed out.");
  };

  const handleStartOnboarding = () => {
    storage.setViewMode("onboarding");
    setViewMode("onboarding");
  };

  const handleCompleteOnboarding = async (params: {
    name: string;
    roleId: string;
    customRole?: Omit<Role, "is_custom">;
    resumeText: string;
    startInterviewImmediately: boolean;
  }) => {
    storage.startFreshProfile(params.name, params.roleId);
    if (params.customRole) {
      await api.createRole(params.customRole);
      await api.updateStudent({ target_role_id: params.customRole.id });
    }
    if (params.resumeText.trim()) {
      storage.saveResume(params.resumeText, storage.getSkills());
    }
    storage.completeOnboarding();
    setViewMode("app");
    setCurrentTab(params.startInterviewImmediately ? "interviews" : "dashboard");
    await loadAll(
      params.startInterviewImmediately
        ? "Onboarding complete! Start your first interview."
        : "Welcome to StudentPulse!"
    );
  };

  const handleSwitchGoal = async (roleId: string) => {
    if (!roleId || roleId === student?.target_role_id) return;
    setIsSwitchingGoal(true);
    try {
      const targetRole = roles.find((r) => r.id === roleId);
      await api.updateStudent({ target_role_id: roleId });
      await loadAll(
        `Switched role to "${targetRole?.title || roleId}" — readiness and plan updated.`
      );
    } catch (err: any) {
      showToast(err.message || "Failed to switch role.", true);
    } finally {
      setIsSwitchingGoal(false);
    }
  };

  const handleToggleAction = async (actionId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "Completed" ? "Not Started" : "Completed";
    try {
      await api.updateAction(actionId, { status: nextStatus as any });
      await loadAll(
        nextStatus === "Completed" ? "Task marked complete!" : "Task reopened."
      );
    } catch (err: any) {
      showToast("Failed to update action: " + err.message, true);
    }
  };

  return (
    <>
      {viewMode === "landing" ? (
        <LandingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onStartOnboarding={handleStartOnboarding}
          onOpenAuth={handleOpenAuth}
        />
      ) : viewMode === "onboarding" ? (
        <OnboardingFlow
          roles={roles}
          skills={skills}
          onComplete={handleCompleteOnboarding}
          onBackToLanding={() => {
            storage.setViewMode("landing");
            setViewMode("landing");
          }}
        />
      ) : (
        <AppShell
          currentTab={currentTab}
          onSelectTab={(tab) => setCurrentTab(tab)}
          student={student}
          roles={roles}
          openActionCount={openActionCount}
          isSwitchingGoal={isSwitchingGoal}
          onSwitchGoal={handleSwitchGoal}
          onOpenAuth={handleOpenAuth}
          onSignOut={handleSignOut}
          authUserEmail={authUid ? student?.email || authUid : null}
          theme={theme}
          onToggleTheme={toggleTheme}
          onGoHome={() => {
            storage.setViewMode("landing");
            setViewMode("landing");
          }}
        >
          {loading && !dashboardData ? (
            <div className="h-72 flex flex-col items-center justify-center text-slate-500 text-xs">
              <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin mb-3" />
              Loading your competency profile...
            </div>
          ) : (
            <>
              {currentTab === "dashboard" && dashboardData && (
                <DashboardPage
                  data={dashboardData}
                  projects={projects}
                  sessions={sessions}
                  onNavigate={(tab) => setCurrentTab(tab)}
                  onToggleAction={handleToggleAction}
                />
              )}

              {currentTab === "profile" && student && (
                <ProfilePage
                  student={student}
                  roles={roles}
                  onStudentUpdated={loadAll}
                  onNavigate={(tab) => setCurrentTab(tab)}
                />
              )}

              {currentTab === "assessments" && (
                <AssessmentsPage onDataChanged={loadAll} onNotify={showToast} />
              )}

              {currentTab === "skills" && (
                <SkillsPage onDataChanged={loadAll} onNotify={showToast} />
              )}

              {currentTab === "projects" && (
                <ProjectsPage onDataChanged={loadAll} onNotify={showToast} />
              )}

              {currentTab === "interviews" && (
                <InterviewPracticePage
                  activeRoleId={student?.target_role_id}
                  activeRoleTitle={dashboardData?.target_role?.title}
                  roles={roles}
                  onDataChanged={loadAll}
                  onNotify={showToast}
                />
              )}

              {currentTab === "actions" && (
                <ActionPlanPage
                  targetRoleId={student?.target_role_id}
                  targetRoleTitle={dashboardData?.target_role?.title}
                  onDataChanged={loadAll}
                  onNotify={showToast}
                />
              )}

              {currentTab === "match" && (
                <ResumeMatchPage
                  activeRole={dashboardData?.target_role}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </AppShell>
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-2xl border flex items-center gap-2.5 max-w-sm ${
            toast.isError
              ? "bg-rose-950 border-rose-700"
              : "bg-navy-900 border-navy-700"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              toast.isError ? "bg-rose-400" : "bg-teal-400"
            }`}
          />
          <span>{toast.msg}</span>
        </div>
      )}
    </>
  );
};

export default App;
