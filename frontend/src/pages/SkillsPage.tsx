import React, { useState, useEffect } from "react";
import {
  Plus,
  ChevronDown,
  ChevronUp,
  Trash2,
} from "lucide-react";
import { EvidenceItem, SkillItem } from "../types";
import { api } from "../services/api";
import { ScoreBadge } from "../components/ScoreBadge";
import { EvidenceBar } from "../components/EvidenceBar";
import { ConfirmModal } from "../components/ConfirmModal";

interface SkillsPageProps {
  onDataChanged: (toastMsg?: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const SkillsPage: React.FC<SkillsPageProps> = ({ onDataChanged, onNotify }) => {
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSkillId, setExpandedSkillId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [deleteEvId, setDeleteEvId] = useState<string | null>(null);

  const [showAddEvidenceModal, setShowAddEvidenceModal] = useState(false);
  const [selectedSkillIdForModal, setSelectedSkillIdForModal] = useState<string>("");
  const [evSourceType, setEvSourceType] = useState<EvidenceItem["source_type"]>("certification");
  const [evTitle, setEvTitle] = useState("");
  const [evScore, setEvScore] = useState<number>(85);
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evNotes, setEvNotes] = useState("");

  useEffect(() => {
    loadSkills();
  }, []);

  const loadSkills = async () => {
    try {
      setLoading(true);
      const list = await api.getSkills();
      setSkills(list);
      if (list.length > 0 && !selectedSkillIdForModal) {
        setSelectedSkillIdForModal(list[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const categories = ["All", ...Array.from(new Set(skills.map((s) => s.category)))];
  const filteredSkills = skills.filter(
    (s) => categoryFilter === "All" || s.category === categoryFilter
  );

  const handleOpenAddEvidence = (skillId?: string) => {
    if (skillId) setSelectedSkillIdForModal(skillId);
    setEvSourceType("certification");
    setEvTitle("");
    setEvScore(85);
    setEvDate(new Date().toISOString().slice(0, 10));
    setEvNotes("");
    setShowAddEvidenceModal(true);
  };

  const handleAddEvidenceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    try {
      await api.addEvidence({
        skill_id: selectedSkillIdForModal,
        source_type: evSourceType,
        title: evTitle,
        score: evScore,
        date: evDate,
        notes: evNotes,
      });
      setShowAddEvidenceModal(false);
      await loadSkills();
      onDataChanged("Evidence added.");
    } catch (err: any) {
      onNotify("Error adding evidence: " + err.message, true);
    }
  };

  const confirmDeleteEvidence = async () => {
    if (!deleteEvId) return;
    try {
      await api.deleteEvidence(deleteEvId);
      setDeleteEvId(null);
      await loadSkills();
      onDataChanged("Evidence removed.");
    } catch (err: any) {
      setDeleteEvId(null);
      onNotify("Error removing evidence: " + err.message, true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors font-medium ${
                categoryFilter === cat
                  ? "bg-zinc-800 text-zinc-100 border border-zinc-700"
                  : "bg-[#121215] border border-zinc-800/90 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          onClick={() => handleOpenAddEvidence()}
          className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Evidence
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-zinc-500">Loading skill analytics...</div>
      ) : (
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl divide-y divide-zinc-800/80">
          {filteredSkills.map((skill) => {
            const isExpanded = expandedSkillId === skill.id;
            const hasEvidence = skill.evidence_count > 0;

            return (
              <div key={skill.id} className="transition-colors">
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-900/30">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-semibold text-sm text-zinc-100">
                        {skill.name}
                      </span>
                      <ScoreBadge status={skill.status} label={skill.status_label} />
                    </div>
                    <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs text-zinc-500">
                      <span>{skill.category}</span>
                      <span>•</span>
                      <span>{skill.evidence_count} evidence record{skill.evidence_count === 1 ? "" : "s"}</span>
                      {skill.latest_evidence_date && (
                        <>
                          <span>•</span>
                          <span>Latest {skill.latest_evidence_date}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 sm:w-72 shrink-0">
                    <div className="flex-1">
                      <EvidenceBar score={skill.estimated_level} target={80} showNumbers={true} />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenAddEvidence(skill.id)}
                        className="p-1.5 text-zinc-400 hover:text-teal-400 hover:bg-zinc-800 rounded-lg"
                        title="Add evidence"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setExpandedSkillId(isExpanded ? null : skill.id)}
                        className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg"
                        title="Inspect evidence"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-zinc-800/80 bg-zinc-950/50 p-5 text-xs">
                    <p className="text-zinc-400 mb-3">{skill.calculation_summary}</p>
                    {!hasEvidence ? (
                      <div className="p-4 bg-zinc-900/60 border border-dashed border-zinc-800 rounded-lg flex items-center justify-between">
                        <span className="text-zinc-400">
                          No evidence recorded yet for {skill.name}.
                        </span>
                        <button
                          onClick={() => handleOpenAddEvidence(skill.id)}
                          className="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-lg font-medium"
                        >
                          Add Baseline
                        </button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border border-zinc-800 rounded-lg overflow-hidden">
                          <thead className="bg-zinc-900 text-zinc-400 text-[11px] uppercase">
                            <tr>
                              <th className="py-2.5 px-3">Source</th>
                              <th className="py-2.5 px-3">Type</th>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Score</th>
                              <th className="py-2.5 px-3">Weight</th>
                              <th className="py-2.5 px-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/80 text-zinc-300">
                            {skill.evidence_breakdown.map((ev) => (
                              <tr key={ev.id}>
                                <td className="py-2.5 px-3 font-medium text-zinc-100">{ev.title}</td>
                                <td className="py-2.5 px-3 capitalize text-zinc-400">{ev.source_type}</td>
                                <td className="py-2.5 px-3 text-zinc-500 tabular-nums">{ev.date}</td>
                                <td className="py-2.5 px-3 font-mono text-teal-400">{ev.raw_score}%</td>
                                <td className="py-2.5 px-3 text-zinc-400 font-mono">{ev.effective_weight}</td>
                                <td className="py-2.5 px-3 text-right">
                                  <button
                                    onClick={() => setDeleteEvId(ev.id)}
                                    className="p-1 text-zinc-500 hover:text-rose-400 rounded"
                                    title="Delete evidence"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showAddEvidenceModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-xl shadow-modal border border-zinc-800 p-6 max-w-md w-full">
            <h3 className="text-sm font-semibold text-zinc-100 mb-4">Add Evidence Record</h3>
            <form onSubmit={handleAddEvidenceSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Skill</label>
                <select
                  value={selectedSkillIdForModal}
                  onChange={(e) => setSelectedSkillIdForModal(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                >
                  {skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Category</label>
                  <select
                    value={evSourceType}
                    onChange={(e) => setEvSourceType(e.target.value as EvidenceItem["source_type"])}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                  >
                    <option value="certification">Certification</option>
                    <option value="activity">Activity / Hackathon</option>
                    <option value="assessment">Assessment</option>
                    <option value="project">Project</option>
                    <option value="interview">Interview</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-zinc-300 mb-1">Score (0–100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={evScore}
                    onChange={(e) => setEvScore(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 font-mono outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AWS Cloud Practitioner"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Notes (optional)</label>
                <textarea
                  rows={2}
                  value={evNotes}
                  onChange={(e) => setEvNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAddEvidenceModal(false)}
                  className="px-4 py-2 bg-zinc-900 border border-zinc-700 text-zinc-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg font-semibold"
                >
                  Save Evidence
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteEvId !== null}
        title="Remove Evidence Record"
        message="This will remove the selected evidence source from your skill estimate."
        confirmLabel="Remove"
        onConfirm={confirmDeleteEvidence}
        onCancel={() => setDeleteEvId(null)}
      />
    </div>
  );
};
