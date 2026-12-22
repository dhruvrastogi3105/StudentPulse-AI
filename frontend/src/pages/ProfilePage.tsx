import React, { useState, useEffect } from "react";
import {
  Plus,
  Check,
  Save,
  AlertCircle,
  Edit3,
  Trash2,
  X,
  Sparkles,
} from "lucide-react";
import { Student, Role, RoleRequirement, SkillItem } from "../types";
import { api } from "../services/api";
import { suggestRoleSkillsWithAI } from "../services/aiClient";

interface ProfilePageProps {
  student: Student;
  roles: Role[];
  onStudentUpdated: (toastMsg?: string) => Promise<void>;
  onNavigate: (tab: any) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  student,
  roles,
  onStudentUpdated,
  onNavigate,
}) => {
  const [subTab, setSubTab] = useState<"goals" | "details">("goals");
  const [formData, setFormData] = useState({
    name: student.name,
    email: student.email,
    university: student.university,
    major: student.major,
    graduation_year: student.graduation_year,
    bio: student.bio,
    target_role_id: student.target_role_id || "",
  });

  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [inspectedRole, setInspectedRole] = useState<Role | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isActivatingRole, setIsActivatingRole] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isEditingReqs, setIsEditingReqs] = useState(false);
  const [editableReqs, setEditableReqs] = useState<RoleRequirement[]>([]);
  const [addSkillId, setAddSkillId] = useState<string>("");

  const [showAddRoleModal, setShowAddRoleModal] = useState(false);
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [newRoleDepartment, setNewRoleDepartment] = useState("Engineering");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [newRoleSkillIds, setNewRoleSkillIds] = useState<string[]>([
    "skill-ds-algo",
    "skill-api-dev",
    "skill-communication",
  ]);
  const [suggestedCustomReqs, setSuggestedCustomReqs] = useState<RoleRequirement[]>([]);
  const [isSuggestingRole, setIsSuggestingRole] = useState(false);

  // Auto-suggest topics when typing a custom role title in the modal
  useEffect(() => {
    if (!showAddRoleModal) return;
    const trimmed = newRoleTitle.trim();
    if (trimmed.length < 3) {
      setSuggestedCustomReqs([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSuggestingRole(true);
      try {
        const reqs = await suggestRoleSkillsWithAI(trimmed, newRoleDesc, skills);
        setSuggestedCustomReqs(reqs);
        setNewRoleSkillIds(reqs.map((r) => r.skill_id));
      } finally {
        setIsSuggestingRole(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [showAddRoleModal, newRoleTitle, newRoleDesc, skills]);

  useEffect(() => {
    setFormData({
      name: student.name,
      email: student.email,
      university: student.university,
      major: student.major,
      graduation_year: student.graduation_year,
      bio: student.bio,
      target_role_id: student.target_role_id || "",
    });
  }, [student]);

  useEffect(() => {
    const active = roles.find((r) => r.id === student.target_role_id) || roles[0] || null;
    setInspectedRole(active);
    if (active) {
      setEditableReqs(active.requirements.map((r) => ({ ...r })));
    }
    setIsEditingReqs(false);
  }, [roles, student.target_role_id]);

  useEffect(() => {
    api
      .getSkills()
      .then((list) => {
        setSkills(list);
        if (list.length > 0) setAddSkillId(list[0].id);
      })
      .catch(console.error);
  }, []);

  const handleInspectRole = (role: Role) => {
    setInspectedRole(role);
    setEditableReqs(role.requirements.map((r) => ({ ...r })));
    setIsEditingReqs(false);
  };

  const handleActivateRole = async (roleId: string) => {
    setIsActivatingRole(true);
    setErrorMessage(null);
    try {
      const role = roles.find((r) => r.id === roleId);
      await api.updateStudent({ target_role_id: roleId });
      await onStudentUpdated(
        `Goal switched to "${role?.title}". Action Plan updated.`
      );
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to update target role.");
    } finally {
      setIsActivatingRole(false);
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setErrorMessage(null);

    try {
      await api.updateStudent({
        name: formData.name,
        email: formData.email,
        university: formData.university,
        major: formData.major,
        graduation_year: Number(formData.graduation_year),
        bio: formData.bio,
      });
      await onStudentUpdated("Profile details saved.");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to update profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveRequirements = async () => {
    if (!inspectedRole) return;
    setErrorMessage(null);
    try {
      await api.updateRole(inspectedRole.id, {
        requirements: editableReqs.map((r) => ({
          skill_id: r.skill_id,
          importance: r.importance,
          weight: Number(r.weight),
          target_score: Number(r.target_score),
        })),
      });
      setIsEditingReqs(false);
      await onStudentUpdated(`Updated skill benchmarks for "${inspectedRole.title}".`);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to update role benchmarks.");
    }
  };

  const handleAddReqRow = () => {
    if (!addSkillId) return;
    if (editableReqs.some((r) => r.skill_id === addSkillId)) return;
    const sk = skills.find((s) => s.id === addSkillId);
    setEditableReqs((prev) => [
      ...prev,
      {
        skill_id: addSkillId,
        skill_name: sk?.name || addSkillId,
        importance: "High",
        weight: 0.85,
        target_score: 80,
      },
    ]);
  };

  const handleSuggestCustomRole = async () => {
    if (!newRoleTitle.trim()) return;
    setIsSuggestingRole(true);
    try {
      const reqs = await suggestRoleSkillsWithAI(newRoleTitle, newRoleDesc, skills);
      setSuggestedCustomReqs(reqs);
      setNewRoleSkillIds(reqs.map((r) => r.skill_id));
    } finally {
      setIsSuggestingRole(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleTitle.trim()) return;
    setErrorMessage(null);

    try {
      const roleId = `role-${newRoleTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;

      const finalReqs =
        suggestedCustomReqs.length > 0
          ? suggestedCustomReqs.filter((r) => newRoleSkillIds.includes(r.skill_id))
          : newRoleSkillIds.map((sid) => ({
              skill_id: sid,
              importance: "High" as const,
              weight: 0.9,
              target_score: 80.0,
            }));

      await api.createRole({
        id: roleId,
        title: newRoleTitle.trim(),
        department: newRoleDepartment.trim() || "Custom",
        description: newRoleDesc.trim(),
        is_demo: false,
        requirements: finalReqs,
      });
      await api.updateStudent({ target_role_id: roleId });
      setShowAddRoleModal(false);
      setNewRoleTitle("");
      setNewRoleDesc("");
      setSuggestedCustomReqs([]);
      await onStudentUpdated(`Created and activated "${newRoleTitle}".`);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to create custom role.");
    }
  };

  const toggleNewRoleSkill = (skillId: string) => {
    setNewRoleSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  return (
    <div className="space-y-6">
      {/* Clean Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex bg-[#121215] p-1 rounded-lg border border-zinc-800 text-xs">
          <button
            onClick={() => setSubTab("goals")}
            className={`px-3.5 py-1.5 rounded-md font-medium transition-colors ${
              subTab === "goals"
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Career Goals & Benchmarks
          </button>
          <button
            onClick={() => setSubTab("details")}
            className={`px-3.5 py-1.5 rounded-md font-medium transition-colors ${
              subTab === "details"
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Student Profile
          </button>
        </div>

        {subTab === "goals" && (
          <button
            onClick={() => setShowAddRoleModal(true)}
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Custom Role
          </button>
        )}
      </div>

      {errorMessage && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {subTab === "details" ? (
        <div className="max-w-xl bg-[#121215] border border-zinc-800/90 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-zinc-100 mb-5">
            Academic Information
          </h2>

          <form onSubmit={handleProfileSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-medium text-zinc-400 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 focus:border-teal-500 outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-zinc-400 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 focus:border-teal-500 outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-zinc-400 mb-1.5">University</label>
              <input
                type="text"
                required
                value={formData.university}
                onChange={(e) => setFormData({ ...formData, university: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 focus:border-teal-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block font-medium text-zinc-400 mb-1.5">Major</label>
                <input
                  type="text"
                  required
                  value={formData.major}
                  onChange={(e) => setFormData({ ...formData, major: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 focus:border-teal-500 outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-zinc-400 mb-1.5">Class Year</label>
                <input
                  type="number"
                  required
                  min={2020}
                  max={2035}
                  value={formData.graduation_year}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      graduation_year: parseInt(e.target.value) || 2027,
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 focus:border-teal-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-zinc-400 mb-1.5">Summary</label>
              <textarea
                rows={3}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 focus:border-teal-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 5 Columns: Career Role Cards */}
          <div className="lg:col-span-5 space-y-3">
            {roles.map((role) => {
              const isActiveGoal = student.target_role_id === role.id;
              const isInspected = inspectedRole?.id === role.id;
              return (
                <div
                  key={role.id}
                  onClick={() => handleInspectRole(role)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isActiveGoal
                      ? "bg-teal-500/5 border-teal-500/60"
                      : isInspected
                      ? "bg-[#18181C] border-zinc-600"
                      : "bg-[#121215] border-zinc-800/90 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-zinc-100">
                      {role.title}
                    </div>
                    {isActiveGoal && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30 shrink-0">
                        <Check className="w-3 h-3" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                    {role.description}
                  </p>
                  <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                    <span className="text-zinc-500">
                      {role.department} • {role.requirements.length} skills
                    </span>
                    {!isActiveGoal ? (
                      <button
                        type="button"
                        disabled={isActivatingRole}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleActivateRole(role.id);
                        }}
                        className="font-medium text-teal-400 hover:text-teal-300"
                      >
                        Set Active →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate("actions");
                        }}
                        className="font-medium text-zinc-300 hover:text-white"
                      >
                        View Tasks →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right 7 Columns: Role Benchmarks */}
          <div className="lg:col-span-7">
            {inspectedRole && (
              <div className="bg-[#121215] border border-zinc-800/90 rounded-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100">
                      {inspectedRole.title}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Required skills and target proficiency thresholds
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isEditingReqs ? (
                      <button
                        type="button"
                        onClick={() => setIsEditingReqs(true)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-900 border border-zinc-700 rounded-lg hover:bg-zinc-800 inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit Benchmarks
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditableReqs(inspectedRole.requirements.map((r) => ({ ...r })));
                            setIsEditingReqs(false);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-zinc-400 bg-zinc-900 border border-zinc-700 rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveRequirements}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg"
                        >
                          Save
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isEditingReqs ? (
                  <div className="space-y-3">
                    {editableReqs.map((req, idx) => (
                      <div
                        key={req.skill_id}
                        className="p-3 bg-zinc-900/70 border border-zinc-800 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-zinc-200 min-w-[180px]">
                          {req.skill_name || req.skill_id}
                        </span>
                        <div className="flex items-center gap-2.5">
                          <select
                            value={req.importance}
                            onChange={(e) => {
                              const next = [...editableReqs];
                              next[idx].importance = e.target.value as any;
                              setEditableReqs(next);
                            }}
                            className="px-2 py-1 bg-zinc-950 border border-zinc-700 rounded text-zinc-200 text-xs"
                          >
                            <option value="Critical">Critical</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                          </select>
                          <label className="flex items-center gap-1.5 text-zinc-400">
                            Target
                            <input
                              type="number"
                              min={40}
                              max={100}
                              value={req.target_score}
                              onChange={(e) => {
                                const next = [...editableReqs];
                                next[idx].target_score = Number(e.target.value) || 75;
                                setEditableReqs(next);
                              }}
                              className="w-14 px-2 py-1 bg-zinc-950 border border-zinc-700 rounded text-zinc-100 font-mono"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditableReqs((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-zinc-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {skills.length > 0 && (
                      <div className="flex items-center gap-2 pt-2">
                        <select
                          value={addSkillId}
                          onChange={(e) => setAddSkillId(e.target.value)}
                          className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-zinc-200"
                        >
                          {skills.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleAddReqRow}
                          className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium rounded-lg"
                        >
                          + Add Skill
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-800/80">
                    {inspectedRole.requirements.map((req) => (
                      <div
                        key={req.skill_id}
                        className="py-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-medium text-zinc-200">
                            {req.skill_name || req.skill_id}
                          </div>
                          <div className="text-zinc-500 mt-0.5">
                            Target: {req.target_score}% • Weight: {req.weight}x
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                            req.importance === "Critical"
                              ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                              : req.importance === "High"
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                              : "bg-zinc-800 text-zinc-400 border-zinc-700"
                          }`}
                        >
                          {req.importance}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Role Modal */}
      {showAddRoleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white/95 dark:bg-[#111A2E]/95 backdrop-blur-xl rounded-2xl shadow-modal border border-black/[0.08] dark:border-white/[0.1] p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Create Custom Career Goal
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Suggested topics appear at the top so you can select them quickly.
                </p>
              </div>
              <button
                onClick={() => setShowAddRoleModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRole} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Role Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ML Platform Engineer"
                    value={newRoleTitle}
                    onChange={(e) => setNewRoleTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 rounded-xl text-slate-900 dark:text-white outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Department</label>
                  <input
                    type="text"
                    value={newRoleDepartment}
                    onChange={(e) => setNewRoleDepartment(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 rounded-xl text-slate-900 dark:text-white outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Describe the focus of this role..."
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-navy-950 border border-slate-200 dark:border-white/10 rounded-xl text-slate-900 dark:text-white outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300">
                    Suggested & Required Topics ({newRoleSkillIds.length} selected)
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestCustomRole}
                    disabled={isSuggestingRole || !newRoleTitle.trim()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300 hover:bg-teal-500/25 disabled:opacity-50 transition-colors"
                  >
                    <Sparkles className="w-3 h-3" />
                    {isSuggestingRole ? "Suggesting..." : "Suggest Topics"}
                  </button>
                </div>

                {/* Suggested topics always pinned at the top */}
                {suggestedCustomReqs.length > 0 && (
                  <div className="mb-2.5 p-2.5 rounded-xl bg-teal-500/10 border border-teal-500/25">
                    <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 mb-1.5">
                      Top Suggested Topics for “{newRoleTitle}”
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedCustomReqs.map((req) => {
                        const selected = newRoleSkillIds.includes(req.skill_id);
                        return (
                          <button
                            key={req.skill_id}
                            type="button"
                            onClick={() => toggleNewRoleSkill(req.skill_id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                              selected
                                ? "bg-teal-600 border-teal-600 text-white"
                                : "bg-white dark:bg-navy-900 border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {selected ? "✓ " : "+ "}
                            {req.skill_name || req.skill_id} ({req.target_score}%)
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="max-h-44 overflow-y-auto border border-slate-200 dark:border-white/10 rounded-xl p-2 space-y-1 bg-slate-50 dark:bg-navy-950/60">
                  {[...skills]
                    .sort((a, b) => {
                      const aSug = suggestedCustomReqs.some((r) => r.skill_id === a.id) ? 0 : 1;
                      const bSug = suggestedCustomReqs.some((r) => r.skill_id === b.id) ? 0 : 1;
                      return aSug - bSug;
                    })
                    .map((s) => {
                      const isSuggested = suggestedCustomReqs.some((r) => r.skill_id === s.id);
                      return (
                        <label
                          key={s.id}
                          className="flex items-center justify-between gap-2 p-1.5 hover:bg-slate-200/60 dark:hover:bg-white/5 rounded-lg cursor-pointer select-none"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={newRoleSkillIds.includes(s.id)}
                              onChange={() => toggleNewRoleSkill(s.id)}
                              className="rounded text-teal-600"
                            />
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {s.name}
                            </span>
                          </span>
                          {isSuggested && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300">
                              Suggested
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddRoleModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-semibold"
                >
                  Create & Start Learning
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
