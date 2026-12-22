import React, { useState, useEffect } from "react";
import { GraduationCap, Plus, Edit2, Trash2, X, AlertCircle } from "lucide-react";
import { Assessment, SkillItem } from "../types";
import { api } from "../services/api";
import { EmptyState } from "../components/EmptyState";
import { ConfirmModal } from "../components/ConfirmModal";

interface AssessmentsPageProps {
  onDataChanged: (toastMsg?: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const AssessmentsPage: React.FC<AssessmentsPageProps> = ({ onDataChanged, onNotify }) => {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<Assessment | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState("Course Exam");
  const [formSubject, setFormSubject] = useState("");
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formRawScore, setFormRawScore] = useState<number>(85);
  const [formMaxScore, setFormMaxScore] = useState<number>(100);
  const [formNotes, setFormNotes] = useState("");
  const [formSelectedSkills, setFormSelectedSkills] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [asmtList, skillList] = await Promise.all([
        api.getAssessments(),
        api.getSkills(),
      ]);
      setAssessments(asmtList);
      setSkills(skillList);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingAssessment(null);
    setFormTitle("");
    setFormType("Course Exam");
    setFormSubject("");
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormRawScore(85);
    setFormMaxScore(100);
    setFormNotes("");
    setFormSelectedSkills(skills.length > 0 ? [skills[0].id] : []);
    setFormError(null);
    setShowModal(true);
  };

  const openEditModal = (a: Assessment) => {
    setEditingAssessment(a);
    setFormTitle(a.title);
    setFormType(a.assessment_type);
    setFormSubject(a.subject);
    setFormDate(a.date);
    setFormRawScore(a.raw_score);
    setFormMaxScore(a.max_score);
    setFormNotes(a.notes || "");
    setFormSelectedSkills(a.mapped_skills.map((s) => s.skill_id));
    setFormError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formMaxScore <= 0) {
      setFormError("Max score must be greater than zero.");
      return;
    }
    if (formRawScore < 0) {
      setFormError("Score cannot be negative.");
      return;
    }

    try {
      if (editingAssessment) {
        await api.updateAssessment(editingAssessment.id, {
          title: formTitle,
          assessment_type: formType,
          subject: formSubject,
          date: formDate,
          raw_score: formRawScore,
          max_score: formMaxScore,
          notes: formNotes,
          skill_ids: formSelectedSkills,
        });
      } else {
        await api.createAssessment({
          title: formTitle,
          assessment_type: formType,
          subject: formSubject,
          date: formDate,
          raw_score: formRawScore,
          max_score: formMaxScore,
          notes: formNotes,
          skill_ids: formSelectedSkills,
        });
      }
      setShowModal(false);
      await loadData();
      onDataChanged(editingAssessment ? "Assessment updated." : "Assessment logged.");
    } catch (err: any) {
      setFormError(err.message || "Failed to save assessment.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await api.deleteAssessment(deleteTargetId);
      setDeleteTargetId(null);
      await loadData();
      onDataChanged("Assessment deleted.");
    } catch (err: any) {
      setDeleteTargetId(null);
      onNotify("Error deleting assessment: " + err.message, true);
    }
  };

  const toggleSkill = (skillId: string) => {
    setFormSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
  };

  const normalizedPreview =
    formMaxScore > 0 ? Math.min(100, Math.round((formRawScore / formMaxScore) * 1000) / 10) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-zinc-400">
          {assessments.length} recorded assessment{assessments.length === 1 ? "" : "s"} • Normalized to 0–100 scale
        </p>
        <button
          onClick={openCreateModal}
          className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Assessment
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-zinc-500">Loading assessments...</div>
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No assessments recorded yet"
          description="Log your coursework exams, quizzes, or certifications to supply evidence for your career competencies."
          actionText="Add Assessment"
          onAction={openCreateModal}
        />
      ) : (
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800 uppercase font-semibold text-[11px] tracking-wider">
                <tr>
                  <th className="py-3.5 px-5">Assessment</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Score</th>
                  <th className="py-3.5 px-4">Skills</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-zinc-300">
                {assessments.map((a) => (
                  <tr key={a.id} className="hover:bg-zinc-900/40 transition-colors">
                    <td className="py-4 px-5">
                      <div className="font-medium text-sm text-zinc-100">{a.title}</div>
                      <div className="text-xs text-zinc-500 mt-0.5">
                        {a.subject} • {a.assessment_type}
                      </div>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-zinc-400 tabular-nums">
                      {a.date}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                          a.normalized_score >= 85
                            ? "bg-teal-500/10 text-teal-300 border border-teal-500/25"
                            : a.normalized_score >= 75
                            ? "bg-zinc-800 text-zinc-200 border border-zinc-700"
                            : "bg-amber-500/10 text-amber-300 border border-amber-500/25"
                        }`}
                      >
                        {a.normalized_score}%
                      </span>
                      <span className="text-[11px] text-zinc-500 ml-2 font-mono">
                        ({a.raw_score}/{a.max_score})
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {a.mapped_skills.map((s, idx) => (
                          <span
                            key={idx}
                            className="inline-block px-2 py-0.5 rounded bg-zinc-900 text-zinc-300 text-[11px] border border-zinc-800"
                          >
                            {s.skill_name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(a)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg"
                          title="Edit assessment"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetId(a.id)}
                          className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 rounded-lg"
                          title="Delete assessment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-xl shadow-modal border border-zinc-800 p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-sm font-semibold text-zinc-100">
                {editingAssessment ? "Edit Assessment" : "Log New Assessment"}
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
                <label className="block font-medium text-zinc-300 mb-1">Assessment Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CS 301 Data Structures Midterm"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Course / Subject</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CS 301"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Type</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  >
                    <option value="Course Exam">Course Exam</option>
                    <option value="Coding Test">Coding Test</option>
                    <option value="Lab Practical">Lab Practical</option>
                    <option value="Quiz">Quiz</option>
                    <option value="Technical Certification">Certification</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Score</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={formRawScore}
                    onChange={(e) => setFormRawScore(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Max Score</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={formMaxScore}
                    onChange={(e) => setFormMaxScore(parseFloat(e.target.value) || 100)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  />
                </div>
              </div>

              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-lg flex items-center justify-between">
                <span className="text-zinc-400">Normalized Scale:</span>
                <span className="font-mono font-bold text-teal-400 text-sm">{normalizedPreview}%</span>
              </div>

              <div>
                <label className="block font-medium text-zinc-300 mb-1.5">Mapped Skills</label>
                <div className="max-h-36 overflow-y-auto border border-zinc-800 rounded-lg p-2 space-y-1 bg-zinc-900/50">
                  {skills.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 p-1.5 hover:bg-zinc-800 rounded cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={formSelectedSkills.includes(s.id)}
                        onChange={() => toggleSkill(s.id)}
                        className="rounded text-teal-500 bg-zinc-900 border-zinc-700"
                      />
                      <span className="text-zinc-200 font-medium">{s.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-medium text-zinc-300 mb-1">Notes (optional)</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                />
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
                  {editingAssessment ? "Update" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        title="Delete Assessment"
        message="This will remove the assessment and any skill evidence linked to it."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
