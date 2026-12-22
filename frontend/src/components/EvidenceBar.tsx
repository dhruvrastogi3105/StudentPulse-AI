import React from "react";

interface EvidenceBarProps {
  score: number | null;
  target?: number;
  label?: string;
  showNumbers?: boolean;
}

export const EvidenceBar: React.FC<EvidenceBarProps> = ({
  score,
  target = 75,
  label,
  showNumbers = true,
}) => {
  const isUnmeasured = score === null || score === undefined;

  return (
    <div className="w-full">
      {label && (
        <div className="flex justify-between items-center text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          <span>{label}</span>
          {showNumbers && (
            <span>
              {isUnmeasured ? (
                <span className="text-slate-400">No score</span>
              ) : (
                <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{score}%</span>
              )}
              {target && <span className="text-slate-400"> / {target}%</span>}
            </span>
          )}
        </div>
      )}

      <div
        className="relative w-full h-2 bg-slate-200 dark:bg-navy-800 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={isUnmeasured ? 0 : score}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || "Skill Score"}
      >
        {isUnmeasured ? (
          <div className="w-full h-full bg-slate-200 dark:bg-navy-800/80" />
        ) : (
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              score >= target
                ? "bg-teal-500"
                : score >= target - 10
                ? "bg-amber-500"
                : "bg-rose-500"
            }`}
            style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
          />
        )}

        {target && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-slate-500 dark:bg-slate-300/80 z-10"
            style={{ left: `${target}%` }}
            title={`Target: ${target}%`}
          />
        )}
      </div>
    </div>
  );
};
