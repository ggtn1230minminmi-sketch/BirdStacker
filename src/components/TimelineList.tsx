import { FEATURE_OPTIONS } from '../data/birdMaster';
import type { TimelineEntry } from '../types/birdstacker';
import { formatEntryBadgeLabel, sortEntriesAsc } from '../utils/birdHelpers';

interface TimelineListProps {
  entries: TimelineEntry[];
  onEditBird: (entryId: string) => void;
  onEditMemo: (entryId: string) => void;
}

export function TimelineList({ entries, onEditBird, onEditMemo }: TimelineListProps) {
  const sorted = sortEntriesAsc(entries || []);

  if (sorted.length === 0) {
    return (
      <div className="text-xs text-slate-500 py-2">
        まだ観察記録がありません。
      </div>
    );
  }

  return (
    <div className="timeline-list space-y-2">
      {sorted.map((entry) => {
        const isMemo = entry.type === 'memo';

        if (isMemo) {
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onEditMemo(entry.id)}
              className="timeline-row is-memo w-full text-left py-2 px-2 rounded-xl hover:bg-amber-50/70 transition group block"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="text-xs font-extrabold px-2 py-0.5 rounded-md tabular-nums bg-amber-100 text-amber-900">
                    {entry.time || '--:--'}
                  </span>
                  <span className="text-xs font-extrabold text-amber-800">
                    📝 フィールドメモ
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-400 group-hover:text-slate-700 shrink-0">
                  編集
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 mt-1 pl-1 whitespace-pre-wrap break-words">
                {entry.text}
              </p>
            </button>
          );
        }

        const activeFeatures = FEATURE_OPTIONS.filter(
          (f) => entry.features && entry.features[f.key],
        );

        return (
          <button
            key={entry.id}
            type="button"
            onClick={() => onEditBird(entry.id)}
            className="timeline-row w-full text-left py-2 px-2 rounded-xl hover:bg-[#eef5f0]/70 transition group block"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-md tabular-nums bg-[#e3efe8] text-[#163828]">
                  {entry.time || '--:--'}
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  {entry.name}
                </span>
                <span
                  className={`text-xs font-extrabold px-2 py-0.5 rounded-md tabular-nums ${
                    entry.flockSize
                      ? 'bg-[#214e39] text-white'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {formatEntryBadgeLabel(entry)}
                </span>
              </div>
              <span className="text-xs font-bold text-slate-400 group-hover:text-slate-700 shrink-0">
                編集
              </span>
            </div>

            {activeFeatures.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {activeFeatures.map((f) => (
                  <span
                    key={f.key}
                    className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-[#e3efe8] text-[#163828]"
                  >
                    {f.label}
                  </span>
                ))}
              </div>
            )}

            {entry.memo && (
              <p className="text-xs text-slate-600 mt-1 break-words">
                {entry.memo}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
}
