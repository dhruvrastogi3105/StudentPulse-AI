import {
  ActionItem,
  Assessment,
  DashboardData,
  EvidenceItem,
  InterviewQuestion,
  InterviewSession,
  Project,
  Role,
  SkillItem,
  Student,
} from "../types";
import { storage } from "./storage";

/**
 * Pure browser-storage API facade (no backend calls; backend/ is untouched).
 */
export const api = {
  getDashboard: async (): Promise<DashboardData> => storage.getDashboard(),
  getStudent: async (): Promise<Student> => storage.getStudent(),
  updateStudent: async (payload: Partial<Student>): Promise<Student> =>
    storage.updateStudent(payload),

  getRoles: async (): Promise<Role[]> => storage.getRoles(),
  getRole: async (id: string): Promise<Role> => {
    const r = storage.getRole(id);
    if (!r) throw new Error("Role not found");
    return r;
  },
  createRole: async (payload: Omit<Role, "is_custom">): Promise<Role> =>
    storage.createRole(payload),
  updateRole: async (id: string, payload: Partial<Role>): Promise<Role> =>
    storage.updateRole(id, payload),

  getSkills: async (): Promise<SkillItem[]> => storage.getSkills(),
  getAllEvidence: async (): Promise<EvidenceItem[]> => storage.getAllEvidence(),
  addEvidence: async (payload: {
    skill_id: string;
    source_type: EvidenceItem["source_type"];
    title: string;
    score: number;
    date: string;
    notes?: string;
  }): Promise<EvidenceItem> => storage.addEvidence(payload),
  deleteEvidence: async (id: string): Promise<{ message: string }> => {
    storage.deleteEvidence(id);
    return { message: "Evidence deleted" };
  },

  getAssessments: async (): Promise<Assessment[]> => storage.getAssessments(),
  createAssessment: async (payload: {
    title: string;
    assessment_type: string;
    subject: string;
    date: string;
    raw_score: number;
    max_score: number;
    notes?: string;
    skill_ids: string[];
  }): Promise<Assessment> => storage.createAssessment(payload),
  updateAssessment: async (
    id: string,
    payload: {
      title: string;
      assessment_type: string;
      subject: string;
      date: string;
      raw_score: number;
      max_score: number;
      notes?: string;
      skill_ids: string[];
    }
  ): Promise<Assessment> => storage.updateAssessment(id, payload),
  deleteAssessment: async (id: string): Promise<{ message: string }> => {
    storage.deleteAssessment(id);
    return { message: "Assessment deleted." };
  },

  getProjects: async (): Promise<Project[]> => storage.getProjects(),
  createProject: async (payload: {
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
  }): Promise<Project> => storage.createProject(payload),
  updateProject: async (
    id: string,
    payload: {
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
  ): Promise<Project> => storage.updateProject(id, payload),
  deleteProject: async (id: string): Promise<{ message: string }> => {
    storage.deleteProject(id);
    return { message: "Project deleted." };
  },

  startInterview: async (payload: {
    roleId?: string;
    target_skill_id?: string;
    mode?: "drill" | "comprehensive";
  }): Promise<InterviewSession> => storage.startInterview(payload),
  getInterviewSessions: async (): Promise<InterviewSession[]> =>
    storage.getInterviewSessions(),
  getInterviewSession: async (id: string): Promise<InterviewSession> => {
    const sess = storage.getInterviewSession(id);
    if (!sess) throw new Error("Session not found");
    return sess;
  },
  submitAnswer: async (
    sessionId: string,
    questionId: string,
    answer: string
  ): Promise<{ question: InterviewQuestion; session: InterviewSession; followupAdded: boolean }> =>
    storage.submitAnswer(sessionId, questionId, answer),

  getActions: async (): Promise<ActionItem[]> => storage.getActions(),
  createAction: async (
    payload: Partial<ActionItem> & { title: string; task: string }
  ): Promise<ActionItem> => storage.createAction(payload),
  generateGroundedActions: async (): Promise<ActionItem[]> =>
    storage.generateGroundedActions(),
  updateAction: async (id: string, payload: Partial<ActionItem>): Promise<ActionItem> =>
    storage.updateAction(id, payload),
  deleteAction: async (id: string): Promise<{ message: string }> => {
    storage.deleteAction(id);
    return { message: "Action deleted." };
  },

  resetDemo: async (): Promise<{ status: string; message: string }> => {
    storage.resetDemo();
    return {
      status: "success",
      message: "Demo reset to Maya Lin sample profile.",
    };
  },
};
