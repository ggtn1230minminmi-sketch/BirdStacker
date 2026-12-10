import { Binoculars, Camera, Clock, FileText, MapPin, Plus, Square } from 'lucide-react';
import type { BirdingSession } from '../types/birdstacker';
import { calcSessionStats, formatJpDate } from '../utils/birdHelpers';
import { PhotoStrip } from './PhotoStrip';
import { TimelineList } from './TimelineList';

interface ActiveSessionCardProps {
  session: BirdingSession;
  onFinish: () => void;
  onUpdateTimes: (field: 'startTime' | 'endTime', value: string) => void;
  onUpdateSummary: (value: string) => void;
  onAddBird: () => void;
  onAddMemo: () => void;
  onAddPhoto: () => void;
  onEditBird: (entryId: string) => void;
  onEditMemo: (entryId: string) => void;
  onOpenLightbox: (index: number) => void;
  onDeletePhoto: (index: number) => void;
}

export function ActiveSessionCard({
  session,
  onFinish,
  onUpdateTimes,
  onUpdateSummary,
  onAddBird,
  onAddMemo,
  onAddPhoto,
  onEditBird,
  onEditMemo,
  onOpenLightbox,
  onDeletePhoto,
}: ActiveSessionCardProps) {
  const st = calcSessionStats(session);

  return (
    <section className="rounded-2xl overflow-hidden shadow-md border-2 border-[#214e39] bg-white">
      <div className="bg-[#163828] text-white p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#b7e4c7] font-bold flex-wrap">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Binoculars className="w-3.5 h-3.5" />
                探鳥中
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatJpDate(session.date)}</span>
              <span aria-hidden="true">·</span>
              <span>{session.weather}</span>
            </div>
            <h2 className="text-xl font-extrabold mt-1 flex items-center gap-1.5 truncate">
              <MapPin className="w-4 h-4 text-[#a7d7be] shrink-0" />
              <span className="truncate">{session.location}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#d8f3dc] hover:bg-white text-[#163828] font-extrabold text-xs shadow-sm transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>探鳥を終了</span>
          </button>
        </div>

        {/* 開始時刻・終了予定時刻 */}
        <div className="flex flex-wrap items-center gap-2 bg-white/10 rounded-xl px-3 py-2 text-xs">
          <span className="font-bold text-[#d8f3dc] inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            開始:
          </span>
          <input
            type="time"
            aria-label="探鳥開始時刻"
            value={session.startTime || ''}
            onChange={(e) => onUpdateTimes('startTime', e.target.value)}
            className="px-2 py-1 rounded-lg bg-white text-slate-900 font-bold text-xs tabular-nums"
          />
          <span className="font-bold text-[#d8f3dc]">〜 終了予定:</span>
          <input
            type="time"
            aria-label="探鳥終了予定時刻"
            value={session.endTime || ''}
            onChange={(e) => onUpdateTimes('endTime', e.target.value)}
            className="px-2 py-1 rounded-lg bg-white text-slate-900 font-bold text-xs tabular-nums"
          />
        </div>

        {/* アクションボタン */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onAddBird}
            className="min-h-[44px] py-2.5 px-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs shadow-sm transition inline-flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>鳥を記録</span>
          </button>
          <button
            type="button"
            onClick={onAddMemo}
            className="min-h-[44px] py-2.5 px-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-extrabold text-xs shadow-sm transition inline-flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>メモ</span>
          </button>
          <button
            type="button"
            onClick={onAddPhoto}
            className="min-h-[44px] py-2.5 px-2 rounded-xl bg-sky-200 hover:bg-sky-100 text-slate-950 font-extrabold text-xs shadow-sm transition inline-flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" />
            <span>写真追加</span>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* サマリー統計 */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-[#214e39] text-white font-extrabold tabular-nums">
            確認 {st.speciesCount}種
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 font-extrabold tabular-nums">
            {st.numericBirdsSum > 0
              ? `計 ${st.numericBirdsSum}羽（${st.birdRecordsCount}件）`
              : `記録 ${st.birdRecordsCount}件`}
          </span>
          {st.photoCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-[#eef5f0] text-[#163828] border border-[#b7d3c2] font-extrabold tabular-nums">
              写真 {st.photoCount}枚
            </span>
          )}
        </div>

        {/* 探鳥中の写真 */}
        {st.photoCount > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold text-slate-700">
              看板・現地情報写真（{st.photoCount}枚）
            </div>
            <PhotoStrip
              photos={session.photos}
              onOpenLightbox={onOpenLightbox}
              onDeletePhoto={onDeletePhoto}
            />
          </div>
        )}

        {/* 観察タイムライン */}
        <div>
          <div className="text-xs font-extrabold text-slate-600 mb-2">
            観察タイムライン
          </div>
          <TimelineList
            entries={session.entries}
            onEditBird={onEditBird}
            onEditMemo={onEditMemo}
          />
        </div>

        {/* 総括・感想メモ */}
        <div className="p-3 rounded-xl bg-[#eef5f0] border border-[#b7d3c2]">
          <label
            htmlFor="activeSummaryMemoInput"
            className="block text-xs font-extrabold text-[#163828] mb-1"
          >
            総括・感想メモ
          </label>
          <textarea
            id="activeSummaryMemoInput"
            rows={2}
            value={session.summaryMemo || ''}
            onChange={(e) => onUpdateSummary(e.target.value)}
            placeholder="全体の感想、環境や天候の変化、次回へのメモなど..."
            className="w-full px-3 py-2 rounded-xl bg-white border border-[#9ec5b0] text-sm text-slate-900 focus:outline-none focus:border-[#214e39]"
          />
        </div>
      </div>
    </section>
  );
}
