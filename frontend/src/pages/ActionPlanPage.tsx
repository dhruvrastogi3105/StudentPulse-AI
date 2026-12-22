import React, { useState, useEffect } from "react";
import {
  CheckSquare,
  Sparkles,
  Plus,
  Clock,
  CheckCircle2,
  Circle,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
  Calendar,
} from "lucide-react";
import { ActionItem, DashboardData, SkillItem, WeeklyPlanDay } from "../types";
import { api } from "../services/api";
import { buildAdaptiveWeeklyPlan } from "../services/extras";
import { EmptyState } from "../components/EmptyState";
import { ConfirmModal } from "../components/ConfirmModal";

interface ActionPlanPageProps {
  targetRoleId?: string;
  targetRoleTitle?: string;
  onDataChanged: (toastMsg?: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const ActionPlanPage: React.FC<ActionPlanPageProps> = ({
  targetRoleId,
  targetRoleTitle,
  onDataChanged,
  onNotify,
}) => {
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<"tasks" | "weekly">("tasks");
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlanDay[]>([]);

  // Add Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formSkillId, setFormSkillId] = useState("");
  const [formReason, setFormReason] = useState("");
  const [formTask, setFormTask] = useState("");
  const [formEstimatedTime, setFormEstimatedTime] = useState("2 hours");
  const [formCompletionCriteria, setFormCompletionCriteria] = useState("");
  const [formPriority, setFormPriority] = useState<"High" | "Medium" | "Low">("Medium");

  useEffect(() => {
    loadActions();
  }, [targetRoleId]);

  const loadActions = async () => {
    try {
      setLoading(true);
      const [actionList, skillList, dash] = await Promise.all([
        api.getActions(),
        api.getSkills(),
        api.getDashboard(),
      ]);
      setActions(actionList);
      setSkills(skillList);
      setWeeklyPlan(buildAdaptiveWeeklyPlan(dash));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (item: ActionItem) => {
    const nextStatus = item.status === "Completed" ? "Not Started" : "Completed";
    try {
      await api.updateAction(item.id, { status: nextStatus });
      await loadActions();
      onDataChanged(nextStatus === "Completed" ? "Task marked complete!" : "Task reopened.");
    } catch (err: any) {
      onNotify("Error updating action: " + err.message, true);
    }
  };

  const handleUpdateStatusDropdown = async (itemId: string, newStatus: string) => {
    try {
      await api.updateAction(itemId, { status: newStatus as any });
      await loadActions();
      onDataChanged();
    } catch (err: any) {
      onNotify("Error updating status: " + err.message, true);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await api.deleteAction(deleteTargetId);
      setDeleteTargetId(null);
      await loadActions();
      onDataChanged("Action item removed.");
    } catch (err: any) {
      setDeleteTargetId(null);
      onNotify("Error removing action: " + err.message, true);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const generated = await api.generateGroundedActions();
      setActions(generated);
      onDataChanged("Action Plan synced to your current goal and evidence.");
    } catch (err: any) {
      onNotify("Error generating recommendations: " + err.message, true);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formTask.trim()) return;

    try {
      await api.createAction({
        title: formTitle,
        skill_id: formSkillId || undefined,
        reason: formReason,
        task: formTask,
        estimated_time: formEstimatedTime,
        completion_criteria: formCompletionCriteria,
        priority: formPriority,
        status: "Not Started",
      });
      setShowAddModal(false);
      await loadActions();
      onDataChanged("Custom action added.");
    } catch (err: any) {
      onNotify("Error creating action: " + err.message, true);
    }
  };

  const filteredActions = actions.filter(
    (act) => statusFilter === "All" || act.status === statusFilter
  );
  const completedCount = actions.filter((a) => a.status === "Completed").length;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-400">
            Tasks for <span className="text-zinc-100 font-medium">{targetRoleTitle || "Target Role"}</span> •{" "}
            <span className="text-teal-400 font-medium">{completedCount} of {actions.length} completed</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            {isGenerating ? "Syncing..." : "Refresh from Evidence"}
          </button>
          <button
            onClick={() => {
              setFormTitle("");
              setFormSkillId("");
              setFormReason("Self-directed study to support career development.");
              setFormTask("");
              setFormEstimatedTime("2 hours");
              setFormCompletionCriteria("Demonstrate working prototype or passing test.");
              setFormPriority("Medium");
              setShowAddModal(true);
            }}
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
        </div>
      </div>

      {/* View Switcher + Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-[#121215] p-1 rounded-lg border border-zinc-800 text-xs">
          <button
            onClick={() => setViewTab("tasks")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
              viewTab === "tasks" ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Action Queue ({actions.length})
          </button>
          <button
            onClick={() => setViewTab("weekly")}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
              viewTab === "weekly" ? "bg-zinc-800 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-teal-400" />
            Adaptive Weekly Plan
          </button>
        </div>

        {viewTab === "tasks" && (
          <div className="inline-flex bg-[#121215] p-1 rounded-lg border border-zinc-800 text-xs">
            {["All", "Not Started", "In Progress", "Completed"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  statusFilter === s
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewTab === "weekly" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {weeklyPlan.map((dayPlan, idx) => (
            <div
              key={dayPlan.day}
              className="bg-[#121215] border border-zinc-800/90 rounded-xl p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">
                  {dayPlan.day}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                  {dayPlan.activity_type} • {dayPlan.duration_mins}m
                </span>
              </div>
              <div className="text-sm font-semibold text-zinc-100">{dayPlan.focus_skill}</div>
              <p className="text-xs text-zinc-400 leading-relaxed">{dayPlan.task}</p>
              <button
                type="button"
                onClick={() => {
                  setWeeklyPlan((prev) =>
                    prev.map((d, i) => (i === idx ? { ...d, completed: !d.completed } : d))
                  );
                }}
                className={`text-xs font-medium inline-flex items-center gap-1.5 pt-1 ${
                  dayPlan.completed ? "text-teal-400" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {dayPlan.completed ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Done for {dayPlan.day}
                  </>
                ) : (
                  <>
                    <Circle className="w-3.5 h-3.5" />
                    Mark day complete
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      ) : loading ? (
        <div className="py-12 text-center text-xs text-zinc-500">Loading action plan...</div>
      ) : filteredActions.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks match this filter"
          description="Refresh from evidence to generate tasks for your active career goal, or add a custom task."
          actionText="Refresh from Evidence"
          onAction={handleGenerate}
        />
      ) : (
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl divide-y divide-zinc-800/80">
          {filteredActions.map((act) => {
            const isCompleted = act.status === "Completed";
            const isExpanded = expandedId === act.id;
            return (
              <div
                key={act.id}
                className={`p-5 transition-colors ${isCompleted ? "opacity-60" : "hover:bg-zinc-900/40"}`}
              >
                <div className="flex items-start gap-4">
                  <button
                    onClick={() => handleToggleStatus(act)}
                    className="mt-0.5 text-zinc-500 hover:text-teal-400 transition-colors shrink-0"
                    title={isCompleted ? "Mark incomplete" : "Mark completed"}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-teal-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2
                          className={`text-sm font-semibold ${
                            isCompleted ? "line-through text-zinc-500" : "text-zinc-100"
                          }`}
                        >
                          {act.title}
                        </h2>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                            act.priority === "High"
                              ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                              : act.priority === "Medium"
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                              : "bg-zinc-800 text-zinc-400 border-zinc-700"
                          }`}
                        >
                          {act.priority}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={act.status}
                          onChange={(e) => handleUpdateStatusDropdown(act.id, e.target.value)}
                          className="bg-zinc-900 border border-zinc-700/80 text-zinc-300 text-xs rounded-lg px-2.5 py-1.5 outline-none cursor-pointer"
                        >
                          <option value="Not Started">Not Started</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : act.id)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800"
                          title="View evidence link & completion criteria"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => setDeleteTargetId(act.id)}
                          className="p-1.5 text-zinc-500 hover:text-rose-400 rounded-lg hover:bg-zinc-800"
                          title="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                      {act.task}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 mt-2.5 text-xs text-zinc-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {act.estimated_time}
                      </span>
                      {act.skill_name && (
                        <span className="text-teal-400">{act.skill_name}</span>
                      )}
                      {act.source === "custom" && (
                        <span className="text-zinc-400">Custom</span>
                      )}
                    </div>

                    {/* Expandable Evidence & Completion Details */}
                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                            Why This Was Suggested
                          </div>
                          <p className="text-zinc-300 leading-relaxed">{act.reason}</p>
                        </div>
                        <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                            Done When
                          </div>
                          <p className="text-zinc-300 leading-relaxed">{act.completion_criteria}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-xl shadow-modal border border-zinc-800 p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-sm font-semibold text-zinc-100">Add Action Item</h3>
              <button onClick={() => setShowAddModal(false)} className="text-zinc-500 hover:text-zinc-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Complete Docker Containerization Lab"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Skill</label>
                  <select
                    value={formSkillId}
                    onChange={(e) => setFormSkillId(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  >
                    <option value="">General Career Goal</option>
                    {skills.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Priority</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as any)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-zinc-300 mb-1">Task Description</label>
                <textarea
                  rows={2}
                  required
                  value={formTask}
                  onChange={(e) => setFormTask(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block font-medium text-zinc-300 mb-1">Why Suggested</label>
                <textarea
                  rows={2}
                  required
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Estimated Time</label>
                  <input
                    type="text"
                    required
                    value={formEstimatedTime}
                    onChange={(e) => setFormEstimatedTime(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Completion Criteria</label>
                  <input
                    type="text"
                    required
                    value={formCompletionCriteria}
                    onChange={(e) => setFormCompletionCriteria(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-zinc-900 border border-zinc-700 text-zinc-300 rounded-lg hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg font-semibold"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        title="Remove Action Item"
        message="Remove this task from your Personalized Action Plan? You can re-generate goal recommendations anytime."
        confirmLabel="Remove Task"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
