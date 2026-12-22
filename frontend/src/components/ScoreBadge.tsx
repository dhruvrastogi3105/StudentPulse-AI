import React from "react";

interface ScoreBadgeProps {
  status: "INSUFFICIENT_EVIDENCE" | "SPARSE_EVIDENCE" | "SUFFICIENT_EVIDENCE" | string;
  label?: string;
}

export const ScoreBadge: React.FC<ScoreBadgeProps> = ({ status, label }) => {
  if (status === "INSUFFICIENT_EVIDENCE") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-navy-700 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
        {label || "Not enough evidence"}
      </span>
    );
  }

  if (status === "SPARSE_EVIDENCE") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        {label || "Sparse evidence"}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/25 whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
      {label || "Sufficient evidence"}
    </span>
  );
};
