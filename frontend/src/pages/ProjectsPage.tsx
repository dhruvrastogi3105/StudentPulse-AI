import React, { useState, useEffect } from "react";
import { FolderGit2, Plus, Edit2, Trash2, Code2, ExternalLink, AlertCircle, X, GitBranch } from "lucide-react";
import { Project, SkillItem } from "../types";
import { api } from "../services/api";
import { fetchPublicGitHubRepo } from "../services/extras";
import { EmptyState } from "../components/EmptyState";
import { ConfirmModal } from "../components/ConfirmModal";

interface ProjectsPageProps {
  onDataChanged: (toastMsg?: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({ onDataChanged, onNotify }) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [tools, setTools] = useState("");
  const [roleTitle, setRoleTitle] = useState("Contributor");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [personalContribution, setPersonalContribution] = useState("");
  const [demonstratedLevel, setDemonstratedLevel] = useState<number>(85);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [githubUrlInput, setGithubUrlInput] = useState("");
  const [isImportingGithub, setIsImportingGithub] = useState(false);
  const [isGithubImport, setIsGithubImport] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [projList, skillList] = await Promise.all([
        api.getProjects(),
        api.getSkills(),
      ]);
      setProjects(projList);
      setSkills(skillList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingProject(null);
    setTitle("");
    setDescription("");
    setStartDate("2026-09-01");
    setEndDate("2026-10-15");
    setTools("Python, FastAPI, SQLite");
    setRoleTitle("Lead Backend Developer");
    setRepoUrl("");
    setLiveUrl("");
    setPersonalContribution("");
    setDemonstratedLevel(85);
    setSelectedSkills(skills.length > 0 ? [skills[0].id] : []);
    setIsGithubImport(false);
    setFormError(null);
    setShowModal(true);
  };

  const handleImportGithub = async () => {
    if (!githubUrlInput.trim()) return;
    setIsImportingGithub(true);
    try {
      const imported = await fetchPublicGitHubRepo(githubUrlInput, skills);
      setEditingProject(null);
      setTitle(imported.title);
      setDescription(imported.description);
      setStartDate(imported.start_date);
      setEndDate(imported.end_date);
      setTools(imported.tools);
      setRoleTitle("Author / Contributor");
      setRepoUrl(imported.repository_url);
      setLiveUrl("");
      setPersonalContribution(imported.personal_contribution);
      setDemonstratedLevel(80);
      setSelectedSkills(imported.suggested_skill_ids);
      setIsGithubImport(true);
      setFormError(null);
      setShowModal(true);
      setGithubUrlInput("");
      onNotify("Fetched public GitHub repo! Review details and save.");
    } catch (err: any) {
      onNotify(err.message || "GitHub import failed.", true);
    } finally {
      setIsImportingGithub(false);
    }
  };

  const openEditModal = (p: Project) => {
    setEditingProject(p);
    setTitle(p.title);
    setDescription(p.description);
    setStartDate(p.start_date);
    setEndDate(p.end_date);
    setTools(p.tools);
    setRoleTitle(p.role_title);
    setRepoUrl(p.repository_url);
    setLiveUrl(p.live_url);
    setPersonalContribution(p.personal_contribution);
    setDemonstratedLevel(p.demonstrated_level);
    setSelectedSkills(p.mapped_skills.map((s) => s.skill_id));
    setFormError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personalContribution.trim() || personalContribution.length < 5) {
      setFormError("Please describe your specific personal contribution.");
      return;
    }

    try {
      if (editingProject) {
        await api.updateProject(editingProject.id, {
          title,
          description,
          start_date: startDate,
          end_date: endDate,
          tools,
          role_title: roleTitle,
          repository_url: repoUrl,
          live_url: liveUrl,
          personal_contribution: personalContribution,
          demonstrated_level: demonstratedLevel,
          skill_ids: selectedSkills,
        });
      } else {
        await api.createProject({
          title,
          description,
          start_date: startDate,
          end_date: endDate,
          tools,
          role_title: roleTitle,
          repository_url: repoUrl,
          live_url: liveUrl,
          personal_contribution: personalContribution,
          demonstrated_level: demonstratedLevel,
          skill_ids: selectedSkills,
          is_github_import: isGithubImport,
        });
      }
      setShowModal(false);
      await loadData();
      onDataChanged(editingProject ? "Project updated." : "Project saved.");
    } catch (err: any) {
      setFormError(err.message || "Failed to save project.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await api.deleteProject(deleteTargetId);
      setDeleteTargetId(null);
      await loadData();
      onDataChanged("Project deleted.");
    } catch (err: any) {
      setDeleteTargetId(null);
      onNotify("Error deleting project: " + err.message, true);
    }
  };

  const toggleSkill = (id: string) => {
    setSelectedSkills((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <p className="text-sm text-zinc-400">
          {projects.length} documented project{projects.length === 1 ? "" : "s"} • Weighted at 30%
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <input
              type="url"
              value={githubUrlInput}
              onChange={(e) => setGithubUrlInput(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 outline-none focus:border-teal-500 w-56 sm:w-64"
            />
            <button
              type="button"
              onClick={handleImportGithub}
              disabled={isImportingGithub || !githubUrlInput.trim()}
              className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <GitBranch className="w-3.5 h-3.5 text-teal-400" />
              {isImportingGithub ? "Importing..." : "Import GitHub"}
            </button>
          </div>
          <button
            onClick={openCreateModal}
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-zinc-500">Loading projects...</div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title="No projects logged yet"
          description="Document academic, hackathon, or open-source software projects to demonstrate applied skills."
          actionText="Add Project"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="bg-[#121215] border border-zinc-800/90 rounded-xl p-6 hover:border-zinc-700 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-100 leading-snug">
                      {proj.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-zinc-400">
                      <span className="text-teal-400 font-medium">{proj.role_title}</span>
                      <span>•</span>
                      <span className="tabular-nums">
                        {proj.start_date} – {proj.end_date || "Present"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditModal(proj)}
                      className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTargetId(proj.id)}
                      className="p-1.5 text-zinc-500 hover:text-rose-400 rounded-lg hover:bg-zinc-800"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 line-clamp-2 mb-4 leading-relaxed">
                  {proj.description}
                </p>

                <div className="p-3.5 bg-zinc-900/70 border border-zinc-800 rounded-lg text-xs mb-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                    Personal Contribution
                  </div>
                  <p className="text-zinc-300 leading-relaxed">{proj.personal_contribution}</p>
                </div>

                {proj.tools && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {proj.tools.split(",").map((tool, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] bg-zinc-900 text-zinc-400 px-2 py-0.5 rounded border border-zinc-800"
                      >
                        {tool.trim()}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {proj.mapped_skills.map((s, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] font-medium text-teal-300 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/20"
                    >
                      {s.skill_name}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {proj.repository_url && (
                    <a
                      href={proj.repository_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-400 hover:text-zinc-100 p-1"
                      title="Repository"
                    >
                      <Code2 className="w-4 h-4" />
                    </a>
                  )}
                  {proj.live_url && (
                    <a
                      href={proj.live_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-400 hover:text-zinc-100 p-1"
                      title="Live URL"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-xl shadow-modal border border-zinc-800 p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-sm font-semibold text-zinc-100">
                {editingProject ? "Edit Project" : "Log New Project"}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-zinc-500 hover:text-zinc-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Your Role</label>
                  <input
                    type="text"
                    required
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Demonstrated Level (0–100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={demonstratedLevel}
                    onChange={(e) => setDemonstratedLevel(parseFloat(e.target.value) || 80)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 font-mono outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-zinc-300 mb-1">Tools</label>
                <input
                  type="text"
                  value={tools}
                  onChange={(e) => setTools(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-zinc-300 mb-1">Overview</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-zinc-200 mb-1">What Did You Personally Build?</label>
                <textarea
                  rows={3}
                  required
                  value={personalContribution}
                  onChange={(e) => setPersonalContribution(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-teal-500/40 rounded-lg text-zinc-100 outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Repository URL</label>
                  <input
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Live URL</label>
                  <input
                    type="url"
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-zinc-300 mb-1.5">Skills Demonstrated</label>
                <div className="max-h-36 overflow-y-auto border border-zinc-800 rounded-lg p-2 space-y-1 bg-zinc-900/50">
                  {skills.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 p-1.5 hover:bg-zinc-800 rounded cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={selectedSkills.includes(s.id)}
                        onChange={() => toggleSkill(s.id)}
                        className="rounded text-teal-500 bg-zinc-900 border-zinc-700"
                      />
                      <span className="text-zinc-200 font-medium">{s.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-zinc-900 border border-zinc-700 text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg font-semibold"
                >
                  {editingProject ? "Update" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        title="Delete Project"
        message="This will delete the project and remove its mapped skill evidence records."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
