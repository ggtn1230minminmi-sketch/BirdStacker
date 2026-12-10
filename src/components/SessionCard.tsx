import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { WEATHER_OPTIONS } from '../data/birdMaster';
import type { BirdingSession } from '../types/birdstacker';
import { calcSessionStats, formatJpDate } from '../utils/birdHelpers';
import { PhotoStrip } from './PhotoStrip';
import { TimelineList } from './TimelineList';

interface SessionCardProps {
  session: BirdingSession;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onCopy: () => void;
  onAddPhoto: () => void;
  onOpenLightbox: (index: number) => void;
  onDeletePhoto: (index: number) => void;
  onUpdateSessionFields: (
    patch: Partial<Pick<BirdingSession, 'date' | 'startTime' | 'endTime' | 'location' | 'weather'>>,
  ) => void;
  onCommitLocation: (location: string) => void;
  onUpdateSummary: (value: string) => void;
  onAddBird: () => void;
  onAddMemo: () => void;
  onEditBird: (entryId: string) => void;
  onEditMemo: (entryId: string) => void;
  onDeleteSession: () => void;
}

export function SessionCard({
  session,
  isExpanded,
  onToggleExpand,
  onCopy,
  onAddPhoto,
  onOpenLightbox,
  onDeletePhoto,
  onUpdateSessionFields,
  onCommitLocation,
  onUpdateSummary,
  onAddBird,
  onAddMemo,
  onEditBird,
  onEditMemo,
  onDeleteSession,
}: SessionCardProps) {
  const [armedDelete, setArmedDelete] = useState(false);
  const st = calcSessionStats(session);

  const timeRange = session.startTime
    ? session.endTime
      ? `${session.startTime} 〜 ${session.endTime}`
      : `${session.startTime} 〜`
    : '';

  const handleDeleteClick = () => {
    if (!armedDelete) {
      setArmedDelete(true);
      window.setTimeout(() => setArmedDelete(false), 3000);
      return;
    }
    onDeleteSession();
  };

  return (
    <article className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 space-y-2.5">
        {/* 1行目：日付・時刻・天気テキスト ＋ コピー・開閉 */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600 font-semibold">
              <span className="font-extrabold text-slate-800 tabular-nums">
                {formatJpDate(session.date)}
              </span>
              {timeRange && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-bold text-slate-700">{timeRange}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{session.weather}</span>
            </div>

            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#214e39] shrink-0" />
              <span className="truncate">{session.location}</span>
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onCopy}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 transition inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>コピー</span>
            </button>

            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={isExpanded ? '折りたたむ' : '詳細を開く'}
              aria-expanded={isExpanded}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center transition"
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* 集計表示 */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
          <span className="px-3 py-1 rounded-lg bg-[#214e39] text-white font-extrabold tabular-nums">
            確認 {st.speciesCount}種
          </span>
          <span className="px-3 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-extrabold tabular-nums">
            {st.numericBirdsSum > 0
              ? `計 ${st.numericBirdsSum}羽（${st.birdRecordsCount}件）`
              : `記録 ${st.birdRecordsCount}件`}
          </span>
          {st.photoCount > 0 && (
            <span className="px-3 py-1 rounded-lg bg-[#eef5f0] border border-[#b7d3c2] text-[#163828] font-extrabold tabular-nums">
              写真 {st.photoCount}枚
            </span>
          )}
        </div>

        {/* 写真バー */}
        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-600 tabular-nums">
            看板・現地情報写真（{st.photoCount}枚）
          </span>
          <button
            type="button"
            onClick={onAddPhoto}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-xs font-extrabold text-slate-700 inline-flex items-center gap-1 whitespace-nowrap transition"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>写真追加</span>
          </button>
        </div>

        {st.photoCount > 0 && (
          <PhotoStrip
            photos={session.photos}
            onOpenLightbox={onOpenLightbox}
            onDeletePhoto={onDeletePhoto}
          />
        )}
      </div>

      {/* 折りたたみ時 vs 展開時 */}
      {!isExpanded ? (
        <button
          type="button"
          onClick={onToggleExpand}
          className="w-full text-left px-4 pb-3.5 pt-2.5 border-t border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition block"
        >
          {st.uniqueSpeciesOrder.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {st.uniqueSpeciesOrder.map((spName) => (
                <span
                  key={spName}
                  className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold"
                >
                  {spName}
                </span>
              ))}
            </div>
          )}
          <div className="text-right text-xs font-extrabold text-slate-500">
            タップして詳細を表示 ▼
          </div>
        </button>
      ) : (
        <div className="px-4 pb-4 pt-3 border-t border-slate-100 space-y-4 bg-white">
          {/* 日時・場所・天候の編集 */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor={`date_${session.id}`}
                  className="block font-bold text-slate-600 mb-1"
                >
                  日付
                </label>
                <input
                  id={`date_${session.id}`}
                  type="date"
                  value={session.date || ''}
                  onChange={(e) => onUpdateSessionFields({ date: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor={`weather_${session.id}`}
                  className="block font-bold text-slate-600 mb-1"
                >
                  天候
                </label>
                <select
                  id={`weather_${session.id}`}
                  value={session.weather || WEATHER_OPTIONS[0]}
                  onChange={(e) => onUpdateSessionFields({ weather: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-900"
                >
                  {WEATHER_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                  {!WEATHER_OPTIONS.includes(session.weather as (typeof WEATHER_OPTIONS)[number]) &&
                    session.weather && (
                      <option value={session.weather}>{session.weather}</option>
                    )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor={`start_${session.id}`}
                  className="block font-bold text-slate-600 mb-1"
                >
                  開始時刻
                </label>
                <input
                  id={`start_${session.id}`}
                  type="time"
                  value={session.startTime || ''}
                  onChange={(e) => onUpdateSessionFields({ startTime: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor={`end_${session.id}`}
                  className="block font-bold text-slate-600 mb-1"
                >
                  終了時刻
                </label>
                <input
                  id={`end_${session.id}`}
                  type="time"
                  value={session.endTime || ''}
                  onChange={(e) => onUpdateSessionFields({ endTime: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-900 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`loc_${session.id}`}
                className="block font-bold text-slate-600 mb-1"
              >
                探鳥地
              </label>
              <input
                id={`loc_${session.id}`}
                type="text"
                value={session.location || ''}
                onChange={(e) => onUpdateSessionFields({ location: e.target.value })}
                onBlur={(e) => onCommitLocation(e.target.value)}
                placeholder="探鳥地名を入力..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-900 focus:outline-none focus:border-[#214e39]"
              />
            </div>
          </div>

          <TimelineList
            entries={session.entries}
            onEditBird={onEditBird}
            onEditMemo={onEditMemo}
          />

          {/* 総括・感想メモ */}
          <div className="p-3 rounded-xl bg-[#eef5f0] border border-[#b7d3c2]">
            <label
              htmlFor={`summary_${session.id}`}
              className="block text-xs font-extrabold text-[#163828] mb-1"
            >
              総括・感想メモ
            </label>
            <textarea
              id={`summary_${session.id}`}
              rows={2}
              value={session.summaryMemo || ''}
              onChange={(e) => onUpdateSummary(e.target.value)}
              placeholder="探鳥全体の感想や振り返り..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#9ec5b0] text-sm text-slate-900 focus:outline-none focus:border-[#214e39]"
            />
          </div>

          {/* 下部アクション */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAddBird}
              className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#214e39] hover:bg-[#163828] text-white text-xs font-extrabold transition inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>鳥を追加</span>
            </button>
            <button
              type="button"
              onClick={onAddMemo}
              className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold transition inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>メモ追記</span>
            </button>
            <button
              type="button"
              onClick={handleDeleteClick}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-extrabold shrink-0 transition inline-flex items-center gap-1 whitespace-nowrap ${
                armedDelete
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{armedDelete ? '本当に削除？' : '削除'}</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
