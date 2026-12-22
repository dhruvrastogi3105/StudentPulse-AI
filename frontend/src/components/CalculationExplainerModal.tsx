import React from "react";
import { X, Calculator, ShieldCheck, Info } from "lucide-react";

interface CalculationExplainerModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditData?: {
    formula: string;
    source_weights: Record<string, string>;
    recency_multipliers: Record<string, string>;
    calculation_steps: string[];
    note: string;
  };
}

export const CalculationExplainerModal: React.FC<CalculationExplainerModalProps> = ({
  isOpen,
  onClose,
  auditData,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="explainer-title"
    >
      <div className="relative w-full max-w-2xl bg-[#121215] rounded-xl shadow-modal border border-zinc-800 overflow-hidden text-zinc-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-teal-500/10 rounded-lg text-teal-400">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 id="explainer-title" className="text-sm font-semibold text-zinc-100">
                How Readiness Scores Are Calculated
              </h2>
              <p className="text-xs text-zinc-500">
                Evidence-based competency alignment, not a hiring prediction.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-zinc-500 hover:text-zinc-200 rounded-lg hover:bg-zinc-800 transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-sm">
          <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-lg flex gap-3 text-amber-200 text-xs leading-relaxed">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block mb-0.5 text-amber-100">
                Advisory Estimate Only
              </strong>
              Scores align your recorded coursework, projects, and practice sessions against target competencies. They do not predict hiring outcomes.
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              Missing Evidence Rule
            </h3>
            <p className="p-3.5 bg-zinc-900/70 border border-zinc-800 rounded-lg text-xs text-zinc-300 leading-relaxed">
              Unmeasured skills are <strong>excluded from the readiness average</strong> rather than counted as 0%. Missing skills are surfaced under Evidence Coverage instead.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Formula & Source Weights
            </h3>
            <div className="p-3 bg-black border border-zinc-800 text-teal-400 font-mono text-xs rounded-lg">
              {auditData?.formula || "Readiness = Sum(Measured_Skill_Score * Weight) / Sum(Measured_Weights)"}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-1">
              {[
                ["Assessments", "35%"],
                ["Projects", "30%"],
                ["Interviews", "20%"],
                ["Certifications", "15%"],
              ].map(([name, weight]) => (
                <div
                  key={name}
                  className="p-3 bg-zinc-900/70 border border-zinc-800 rounded-lg text-center"
                >
                  <div className="text-zinc-300 font-medium">{name}</div>
                  <div className="text-teal-400 font-semibold text-sm mt-0.5">{weight}</div>
                </div>
              ))}
            </div>
          </div>

          {auditData?.calculation_steps && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Live Calculation Log
              </h3>
              <ul className="space-y-1.5 p-3.5 bg-zinc-900/70 border border-zinc-800 rounded-lg text-xs text-zinc-300">
                {auditData.calculation_steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-zinc-500">0{idx + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-zinc-900/60 border-t border-zinc-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
