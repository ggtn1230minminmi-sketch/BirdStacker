import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  FileText,
  MapPin,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  FEATURE_OPTIONS,
  FLOCK_LEVELS,
  WEATHER_OPTIONS,
} from '../data/birdMaster';
import type {
  BirdEntry,
  BirdingSession,
  FeaturesMap,
  FlockSize,
  MemoEntry,
  RestorePayload,
} from '../types/birdstacker';
import {
  calcSessionStats,
  formatEntryBadgeLabel,
  formatJpDate,
  getBirdPredictions,
  getFlockMeta,
  nowHHMM,
  todayYYYYMMDD,
} from '../utils/birdHelpers';
import { getStorageMode, normalizeSession } from '../utils/storage';

function ModalBackdrop({
  onClose,
  children,
}: {
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-[600px] max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-1 sm:hidden" />
        {children}
      </div>
    </div>
  );
}

/* ==================== 1. 探鳥開始モーダル ==================== */
export function StartModal({
  locations,
  onClose,
  onConfirm,
  onToast,
}: {
  locations: string[];
  onClose: () => void;
  onConfirm: (data: { location: string; weather: string; startTime: string; note: string }) => void;
  onToast: (msg: string) => void;
}) {
  const [location, setLocation] = useState('');
  const [weather, setWeather] = useState<string>(WEATHER_OPTIONS[0]);
  const [startTime, setStartTime] = useState(() => nowHHMM());
  const [note, setNote] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, []);

  const handleSubmit = () => {
    const trimmed = location.trim();
    if (!trimmed) {
      onToast('⚠️ 探鳥地名を入力してください');
      inputRef.current?.focus();
      return;
    }
    onConfirm({
      location: trimmed,
      weather,
      startTime: startTime || nowHHMM(),
      note: note.trim(),
    });
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#214e39]" />
          <span>探鳥を開始する</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div>
        <label htmlFor="startLocInput" className="block text-xs font-extrabold text-slate-700 mb-1">
          探鳥地名 <span className="text-rose-600">*</span>
        </label>
        <input
          ref={inputRef}
          type="text"
          id="startLocInput"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="例: 大洗海岸、涸沼、明治神宮"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#214e39]"
        />
        <div className="flex flex-wrap gap-1.5 mt-2">
          {locations.slice(0, 8).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocation(loc)}
              className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold transition"
            >
              {loc}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="startWeatherSelect" className="block text-xs font-extrabold text-slate-700 mb-1">
            天気（任意）
          </label>
          <select
            id="startWeatherSelect"
            value={weather}
            onChange={(e) => setWeather(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900"
          >
            {WEATHER_OPTIONS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="startTimeField" className="block text-xs font-extrabold text-slate-700 mb-1">
            開始時刻
          </label>
          <input
            type="time"
            id="startTimeField"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-extrabold text-slate-900 focus:bg-white focus:border-[#214e39] tabular-nums"
          />
        </div>
      </div>

      <div>
        <label htmlFor="startNoteInput" className="block text-xs font-extrabold text-slate-700 mb-1">
          探鳥メモ（任意）
        </label>
        <input
          type="text"
          id="startNoteInput"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="例: 干潮狙い、シギ・チドリ中心"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#214e39]"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-sm transition"
        >
          キャンセル
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="min-h-[44px] py-3 rounded-xl bg-[#214e39] hover:bg-[#163828] text-white font-extrabold text-sm shadow transition"
        >
          この場所で探鳥開始
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* ==================== 2. 過去の探鳥記録追加モーダル ==================== */
export function PastSessionModal({
  locations,
  onClose,
  onConfirm,
  onToast,
}: {
  locations: string[];
  onClose: () => void;
  onConfirm: (data: {
    date: string;
    weather: string;
    startTime: string;
    endTime: string;
    location: string;
    summaryMemo: string;
  }) => void;
  onToast: (msg: string) => void;
}) {
  const [date, setDate] = useState(() => todayYYYYMMDD());
  const [weather, setWeather] = useState<string>(WEATHER_OPTIONS[0]);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [summaryMemo, setSummaryMemo] = useState('');
  const locRef = useRef<HTMLInputElement>(null);

  const handleSubmit = () => {
    const trimmed = location.trim();
    if (!trimmed) {
      onToast('⚠️ 探鳥地名を入力してください');
      locRef.current?.focus();
      return;
    }
    onConfirm({
      date: date || todayYYYYMMDD(),
      weather,
      startTime: startTime || '08:00',
      endTime,
      location: trimmed,
      summaryMemo: summaryMemo.trim(),
    });
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
          <CalendarPlus className="w-4 h-4 text-[#214e39]" />
          <span>過去の探鳥記録を追加</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pastDateField" className="block text-xs font-extrabold text-slate-700 mb-1">
            日付
          </label>
          <input
            type="date"
            id="pastDateField"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="pastWeatherField" className="block text-xs font-extrabold text-slate-700 mb-1">
            天気
          </label>
          <select
            id="pastWeatherField"
            value={weather}
            onChange={(e) => setWeather(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold"
          >
            {WEATHER_OPTIONS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pastStartField" className="block text-xs font-extrabold text-slate-700 mb-1">
            開始時刻
          </label>
          <input
            type="time"
            id="pastStartField"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="pastEndField" className="block text-xs font-extrabold text-slate-700 mb-1">
            終了時刻
          </label>
          <input
            type="time"
            id="pastEndField"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
          />
        </div>
      </div>

      <div>
        <label htmlFor="pastLocField" className="block text-xs font-extrabold text-slate-700 mb-1">
          探鳥地名 <span className="text-rose-600">*</span>
        </label>
        <input
          ref={locRef}
          type="text"
          id="pastLocField"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="例: 大洗海岸、涸沼"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
        />
        <div className="flex flex-wrap gap-1.5 mt-2">
          {locations.slice(0, 8).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocation(loc)}
              className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold transition"
            >
              {loc}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="pastSummaryField" className="block text-xs font-extrabold text-slate-700 mb-1">
          総括・感想メモ（任意）
        </label>
        <textarea
          id="pastSummaryField"
          rows={2}
          value={summaryMemo}
          onChange={(e) => setSummaryMemo(e.target.value)}
          placeholder="その日の感想やメモ..."
          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] py-3 rounded-xl bg-slate-100 text-slate-700 font-extrabold text-sm transition"
        >
          キャンセル
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="min-h-[44px] py-3 rounded-xl bg-[#214e39] hover:bg-[#163828] text-white font-extrabold text-sm shadow transition"
        >
          記録ブロックを作成
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* ==================== 3. 鳥の記録・編集モーダル ==================== */
export function BirdModal({
  mode,
  sessionLocation,
  initialEntry,
  sessions,
  activeSession,
  customBirds,
  onClose,
  onSave,
  onDelete,
  onToast,
}: {
  mode: 'add' | 'edit';
  sessionLocation: string;
  initialEntry: BirdEntry | null;
  sessions: BirdingSession[];
  activeSession: BirdingSession | null;
  customBirds: string[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    time: string;
    count: number | null;
    flockSize: FlockSize | null;
    features: FeaturesMap;
    memo: string;
  }) => void;
  onDelete?: () => void;
  onToast: (msg: string) => void;
}) {
  const [name, setName] = useState(() => initialEntry?.name || '');
  const [time, setTime] = useState(() => initialEntry?.time || nowHHMM());
  const [flockSize, setFlockSize] = useState<FlockSize | null>(
    () => initialEntry?.flockSize || null,
  );
  const [countStr, setCountStr] = useState(() =>
    initialEntry?.flockSize ? '1' : String(initialEntry?.count || 1),
  );
  const [features, setFeatures] = useState<FeaturesMap>(() =>
    mode === 'edit' ? { ...(initialEntry?.features || {}) } : {},
  );
  const [memo, setMemo] = useState(() => initialEntry?.memo || '');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => nameRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, []);

  const predictions = getBirdPredictions(name, sessions, activeSession, customBirds);
  const selectedFlock = getFlockMeta(flockSize);

  const handleStep = (delta: number) => {
    if (flockSize) {
      setFlockSize(null);
      setCountStr('1');
      return;
    }
    const cur = parseInt(countStr, 10) || (delta > 0 ? 0 : 1);
    setCountStr(String(Math.max(1, cur + delta)));
  };

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      onToast('⚠️ 鳥名を入力してください');
      nameRef.current?.focus();
      return;
    }

    let finalCount: number | null = null;
    if (!flockSize) {
      const parsed = parseInt(countStr, 10);
      finalCount = !Number.isNaN(parsed) && parsed >= 1 ? parsed : 1;
    }

    onSave({
      name: trimmed,
      time: time || nowHHMM(),
      count: finalCount,
      flockSize,
      features,
      memo: memo.trim(),
    });
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900">
          {mode === 'edit' ? '🐦 記録を編集' : `🐦 鳥を記録（${sessionLocation}）`}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 鳥名＋予測変換チップ */}
      <div>
        <label htmlFor="birdNameField" className="block text-xs font-extrabold text-slate-700 mb-1">
          鳥名（ひらがな・カタカナ・漢字で予測表示） <span className="text-rose-600">*</span>
        </label>
        <input
          ref={nameRef}
          type="text"
          id="birdNameField"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例: ジョウビタキ、かも、さぎ、カワセミ"
          autoComplete="off"
          className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#214e39] text-base font-extrabold text-slate-900 focus:outline-none"
        />
        <div className="flex flex-wrap gap-1.5 mt-2 max-h-28 overflow-y-auto">
          {predictions.map((item) => {
            const active = name.trim() === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => setName(item.name)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                  active
                    ? 'bg-[#214e39] text-white border-[#214e39]'
                    : 'bg-[#eef5f0] hover:bg-[#dcece2] text-[#163828] border-[#b7d3c2]'
                }`}
              >
                {item.freq > 0 ? `${item.name} ★` : item.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* 観察時刻 & 羽数 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="birdTimeField" className="block text-xs font-extrabold text-slate-700 mb-1">
            観察時刻
          </label>
          <input
            type="time"
            id="birdTimeField"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-extrabold text-slate-900 tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="birdCountField" className="block text-xs font-extrabold text-slate-700 mb-1">
            {selectedFlock ? '羽数（群れ記録のため対象外）' : '羽数（数値）'}
          </label>
          <div
            className={`flex items-center border border-slate-300 rounded-xl overflow-hidden transition ${
              selectedFlock ? 'bg-slate-100 opacity-60' : 'bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => handleStep(-1)}
              className={`min-h-[42px] px-3.5 py-2 font-extrabold text-base hover:bg-slate-100 ${
                selectedFlock ? 'text-slate-400' : 'text-slate-800'
              }`}
            >
              −
            </button>
            <input
              type="text"
              inputMode="numeric"
              id="birdCountField"
              disabled={Boolean(selectedFlock)}
              value={selectedFlock ? '—' : countStr}
              onChange={(e) => {
                if (flockSize) setFlockSize(null);
                setCountStr(e.target.value.replace(/[^0-9]/g, ''));
              }}
              className="w-full text-center py-2 text-sm font-extrabold text-slate-900 bg-transparent focus:outline-none tabular-nums"
            />
            <button
              type="button"
              onClick={() => handleStep(1)}
              className={`min-h-[42px] px-3.5 py-2 font-extrabold text-base hover:bg-slate-100 ${
                selectedFlock ? 'text-slate-400' : 'text-slate-800'
              }`}
            >
              ＋
            </button>
          </div>
        </div>
      </div>

      {/* 群れサイズ区分（2×2） */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-extrabold text-slate-700">
            群れサイズ区分（ワンタップ選択）
          </span>
          <button
            type="button"
            onClick={() => {
              setFlockSize(null);
              setCountStr('1');
            }}
            className="text-xs font-bold text-slate-500 underline hover:text-slate-800"
          >
            解除
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {FLOCK_LEVELS.map((opt) => {
            const isSelected = flockSize === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    setFlockSize(null);
                    setCountStr('1');
                  } else {
                    setFlockSize(opt.key);
                  }
                }}
                className={`min-h-[44px] px-3 py-2.5 rounded-xl border transition flex items-center justify-between ${
                  isSelected
                    ? 'bg-[#214e39] text-white border-[#214e39] shadow-xs'
                    : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                }`}
              >
                <span className="text-xs font-extrabold">{opt.label}</span>
                <span
                  className={`text-[11px] font-bold ${
                    isSelected ? 'text-[#b7e4c7]' : 'text-slate-500'
                  }`}
                >
                  {opt.desc}
                </span>
              </button>
            );
          })}
        </div>
        {selectedFlock && (
          <p className="text-xs font-extrabold text-[#163828] mt-1.5">
            選択中: {selectedFlock.label}（{selectedFlock.desc}）
          </p>
        )}
      </div>

      {/* 観察状況・特徴トグル（4列×2行） */}
      <div>
        <span className="block text-xs font-extrabold text-slate-700 mb-1.5">
          観察状況・特徴
        </span>
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {FEATURE_OPTIONS.map((opt) => {
            const active = Boolean(features[opt.key]);
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  setFeatures((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))
                }
                className={`min-h-[44px] px-1.5 py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold border transition flex items-center justify-center whitespace-nowrap ${
                  active
                    ? 'bg-[#214e39] text-white border-[#214e39] shadow-xs'
                    : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                }`}
              >
                <span>{active ? `✓ ${opt.label}` : opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* メモ */}
      <div>
        <label htmlFor="birdMemoField" className="block text-xs font-extrabold text-slate-700 mb-1">
          メモ（任意）
        </label>
        <input
          type="text"
          id="birdMemoField"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="例: 葦原で採餌、オス成鳥、群れで移動"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#214e39]"
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        {mode === 'edit' && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="min-h-[44px] px-4 py-3 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-extrabold text-sm transition"
          >
            削除
          </button>
        )}
        <button
          type="button"
          onClick={handleSave}
          className="flex-1 min-h-[44px] py-3 rounded-xl bg-[#214e39] hover:bg-[#163828] text-white font-extrabold text-sm shadow transition"
        >
          保存する
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* ==================== 4. フィールドメモモーダル ==================== */
export function MemoModal({
  mode,
  initialEntry,
  onClose,
  onSave,
  onDelete,
  onToast,
}: {
  mode: 'add' | 'edit';
  initialEntry: MemoEntry | null;
  onClose: () => void;
  onSave: (payload: { time: string; text: string }) => void;
  onDelete?: () => void;
  onToast: (msg: string) => void;
}) {
  const [time, setTime] = useState(() => initialEntry?.time || nowHHMM());
  const [text, setText] = useState(() => initialEntry?.text || '');
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => bodyRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, []);

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      onToast('⚠️ メモ内容を入力してください');
      bodyRef.current?.focus();
      return;
    }
    onSave({ time: time || nowHHMM(), text: trimmed });
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-amber-600" />
          <span>{mode === 'edit' ? 'フィールドメモを編集' : 'フィールドメモを追加'}</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div>
        <label htmlFor="memoTimeField" className="block text-xs font-extrabold text-slate-700 mb-1">
          時刻
        </label>
        <input
          type="time"
          id="memoTimeField"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
        />
      </div>

      <div>
        <label htmlFor="memoBodyField" className="block text-xs font-extrabold text-slate-700 mb-1">
          メモ内容
        </label>
        <textarea
          ref={bodyRef}
          id="memoBodyField"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="移動したポイント、風向きや潮位、猛禽の通過、気づいたことなど..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-amber-50/60 text-sm text-slate-900 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        {mode === 'edit' && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="min-h-[44px] px-4 py-3 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-extrabold text-sm transition"
          >
            削除
          </button>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          className="flex-1 min-h-[44px] py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-sm shadow transition"
        >
          メモを保存
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* ==================== 5. 観察種リスト・通算集計モーダル ==================== */
interface SpeciesSighting {
  entryId: string;
  sessionId: string;
  isActive: boolean;
  date: string;
  time: string;
  location: string;
  weather: string;
  countLabel: string;
  memo: string;
}

export function SpeciesModal({
  sessions,
  activeSession,
  onClose,
  onExportJson,
  onSelectSession,
}: {
  sessions: BirdingSession[];
  activeSession: BirdingSession | null;
  onClose: () => void;
  onExportJson: () => void;
  onSelectSession: (sessionId: string, isActive: boolean) => void;
}) {
  const [expandedSpecies, setExpandedSpecies] = useState<Record<string, boolean>>({});
  const [filterText, setFilterText] = useState('');

  const speciesMap: Record<string, SpeciesSighting[]> = {};
  let totalRecords = 0;

  const tally = (sess: BirdingSession | null, isActive: boolean) => {
    if (!sess || !Array.isArray(sess.entries)) return;
    sess.entries.forEach((e) => {
      if (e.type === 'bird' && e.name) {
        totalRecords++;
        if (!speciesMap[e.name]) speciesMap[e.name] = [];
        speciesMap[e.name].push({
          entryId: e.id,
          sessionId: sess.id,
          isActive,
          date: sess.date,
          time: e.time || '',
          location: sess.location,
          weather: sess.weather,
          countLabel: formatEntryBadgeLabel(e),
          memo: e.memo || '',
        });
      }
    });
  };

  tally(activeSession, true);
  sessions.forEach((s) => tally(s, false));

  const ranking = Object.keys(speciesMap)
    .map((name) => {
      const sightings = [...speciesMap[name]].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.time.localeCompare(a.time);
      });
      const uniqueLocations = Array.from(new Set(sightings.map((s) => s.location)));
      return {
        name,
        count: sightings.length,
        sightings,
        uniqueLocations,
        latest: sightings[0],
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, 'ja');
    });

  const kw = filterText.trim().toLowerCase();
  const filteredRanking = kw
    ? ranking.filter(
        (item) =>
          item.name.toLowerCase().includes(kw) ||
          item.uniqueLocations.some((loc) => loc.toLowerCase().includes(kw)),
      )
    : ranking;

  const toggleSpecies = (name: string) => {
    setExpandedSpecies((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-[#214e39]" />
          <span>観察種リスト・通算集計</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#eef5f0] border border-[#b7d3c2] p-3.5 text-center">
          <div className="text-[11px] font-bold text-slate-600">累計観察種</div>
          <div className="mt-1 tabular-nums">
            <span className="text-2xl font-extrabold text-slate-900">{ranking.length}</span>
            <span className="text-xs font-bold text-slate-700 ml-0.5">種</span>
          </div>
        </div>
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-center">
          <div className="text-[11px] font-bold text-slate-600">総記録回数</div>
          <div className="mt-1 tabular-nums">
            <span className="text-2xl font-extrabold text-slate-900">{totalRecords}</span>
            <span className="text-xs font-bold text-slate-700 ml-0.5">件</span>
          </div>
        </div>
      </div>

      {ranking.length > 0 && (
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="鳥名や探鳥地で絞り込み..."
          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-[#214e39] text-sm font-bold text-slate-900 focus:outline-none"
        />
      )}

      <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-[46vh] overflow-y-auto bg-white">
        {filteredRanking.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 text-center py-6">
            {ranking.length === 0
              ? 'まだ観察記録がありません。'
              : '一致する観察種が見つかりませんでした。'}
          </p>
        ) : (
          filteredRanking.map((item) => {
            const rankIndex = ranking.findIndex((r) => r.name === item.name) + 1;
            const isOpen = Boolean(expandedSpecies[item.name]);
            const extraPlacesCount = item.uniqueLocations.length - 1;

            return (
              <div key={item.name} className="bg-white">
                <button
                  type="button"
                  onClick={() => toggleSpecies(item.name)}
                  aria-expanded={isOpen}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 tabular-nums truncate">
                      {rankIndex}. {item.name}
                    </div>
                    {item.latest && (
                      <div className="text-xs text-slate-500 mt-0.5 truncate tabular-nums">
                        最新: {formatJpDate(item.latest.date)} · {item.latest.location}
                        {extraPlacesCount > 0 ? `（他${extraPlacesCount}ヶ所）` : ''}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-slate-600 tabular-nums">
                      {item.count}回
                    </span>
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-3 pt-1 bg-[#f8faf8] border-t border-slate-100 space-y-1.5">
                    {item.sightings.map((s) => (
                      <button
                        key={`${s.sessionId}_${s.entryId}`}
                        type="button"
                        onClick={() => onSelectSession(s.sessionId, s.isActive)}
                        className="w-full text-left px-3 py-2 rounded-xl bg-white hover:bg-[#eef5f0] border border-slate-200/80 transition block"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-slate-800 tabular-nums">
                            {formatJpDate(s.date)}
                            {s.time ? ` ${s.time}` : ''}
                            <span className="font-semibold text-slate-400 mx-1">·</span>
                            <span className="text-[#163828]">{s.location}</span>
                          </span>
                          <span className="font-bold text-slate-600 tabular-nums shrink-0">
                            {s.countLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5 text-[11px] text-slate-500">
                          <span className="truncate">
                            {s.weather}
                            {s.memo ? ` · ${s.memo}` : ''}
                          </span>
                          <span className="text-[#214e39] font-bold shrink-0">
                            {s.isActive ? '探鳥中' : '記録を開く'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onExportJson}
          className="min-h-[44px] py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-extrabold text-sm flex items-center justify-center gap-1.5 transition"
        >
          <Download className="w-4 h-4" />
          <span>JSON保存</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] py-3 rounded-xl bg-[#214e39] hover:bg-[#163828] text-white font-extrabold text-sm transition"
        >
          閉じる
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* ==================== 6. 横断検索モーダル ==================== */
export function SearchModal({
  sessions,
  activeSession,
  onClose,
  onSelectSession,
}: {
  sessions: BirdingSession[];
  activeSession: BirdingSession | null;
  onClose: () => void;
  onSelectSession: (sessionId: string) => void;
}) {
  const [keyword, setKeyword] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, []);

  const kw = keyword.trim().toLowerCase();
  const allSessions = (activeSession ? [activeSession] : []).concat(sessions);

  const matched = allSessions.filter((s) => {
    if (!kw) return true;
    const headText = [s.location, s.date, s.weather, s.summaryMemo].join(' ').toLowerCase();
    if (headText.includes(kw)) return true;
    return (s.entries || []).some((e) => {
      if (e.type === 'memo') return String(e.text || '').toLowerCase().includes(kw);
      return (
        String(e.name || '').toLowerCase().includes(kw) ||
        String(e.flockSize || '').toLowerCase().includes(kw) ||
        String(e.memo || '').toLowerCase().includes(kw)
      );
    });
  });

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
          <Search className="w-4 h-4 text-[#214e39]" />
          <span>横断検索（鳥名・探鳥地・メモ）</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <input
        ref={inputRef}
        type="text"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="例: ジョウビタキ、大洗海岸、小群、水路..."
        className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#214e39] text-sm font-bold text-slate-900 focus:outline-none"
      />

      <div className="space-y-2.5 max-h-[55vh] overflow-y-auto">
        {matched.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">
            一致する記録が見つかりませんでした。
          </p>
        ) : (
          matched.map((s) => {
            const st = calcSessionStats(s);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSession(s.id)}
                className="w-full text-left p-3 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition block"
              >
                <div className="text-xs font-bold text-slate-600 tabular-nums">
                  {formatJpDate(s.date)} · {s.weather}
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#214e39] shrink-0" />
                  <span>
                    {s.location}（確認 {st.speciesCount}種）
                  </span>
                </div>
                {st.uniqueSpeciesOrder.length > 0 && (
                  <div className="text-xs text-slate-600 mt-1 truncate">
                    {st.uniqueSpeciesOrder.join('・')}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </ModalBackdrop>
  );
}

/* ==================== 7. データ管理モーダル ==================== */
export function ManageModal({
  sessions,
  activeSession,
  locations,
  customBirds,
  onClose,
  onExportJson,
  onRestoreMerge,
  onRestoreOverwrite,
  onToast,
}: {
  sessions: BirdingSession[];
  activeSession: BirdingSession | null;
  locations: string[];
  customBirds: string[];
  onClose: () => void;
  onExportJson: () => void;
  onRestoreMerge: (payload: RestorePayload) => void;
  onRestoreOverwrite: (payload: RestorePayload) => void;
  onToast: (msg: string) => void;
}) {
  const [pendingRestore, setPendingRestore] = useState<RestorePayload | null>(null);

  const dump = JSON.stringify({
    sessions,
    activeSession,
    locations,
    customBirds,
  });
  const bytes = dump.length * 2;
  const kb = bytes / 1024;
  const usageLabel = kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb.toFixed(1)} KB`;

  const backend = getStorageMode();
  const backendLabel =
    backend === 'indexeddb'
      ? '保存ストレージ: IndexedDB（写真・記録を大容量保存）'
      : backend === 'localstorage'
        ? '保存ストレージ: localStorage（フォールバック）'
        : '保存ストレージ: メモリ（JSON保存をご利用ください）';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        const rawList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.sessions)
            ? parsed.sessions
            : null;
        if (!rawList) {
          onToast('⚠️ 有効なバックアップファイルではありません');
          return;
        }
        setPendingRestore({
          sessions: rawList.map((item: Record<string, unknown>) => normalizeSession(item)),
          locations: Array.isArray(parsed?.locations) ? parsed.locations : [],
          customBirds: Array.isArray(parsed?.customBirds) ? parsed.customBirds : [],
        });
      } catch {
        onToast('⚠️ JSONの読み込みに失敗しました');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
          <Database className="w-4 h-4 text-[#214e39]" />
          <span>データ管理・バックアップ</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="閉じる"
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-[#eef5f0] border border-[#b7d3c2] space-y-1">
        <div className="text-sm font-extrabold text-[#163828] tabular-nums">
          現在の使用容量目安: {usageLabel}
        </div>
        <div className="text-xs text-slate-600">{backendLabel}</div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={onExportJson}
          className="w-full min-h-[44px] py-3 rounded-xl bg-[#214e39] hover:bg-[#163828] text-white font-extrabold text-sm shadow flex items-center justify-center gap-2 transition"
        >
          <Download className="w-4 h-4" />
          <span>JSONバックアップを保存</span>
        </button>

        <label className="w-full min-h-[44px] py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm cursor-pointer border border-slate-300 flex items-center justify-center gap-2 transition">
          <Upload className="w-4 h-4" />
          <span>JSONバックアップを読み込んで復元</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {pendingRestore && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5">
          <div className="text-xs font-extrabold text-amber-900 tabular-nums">
            読み込み成功: {pendingRestore.sessions.length}件の探鳥記録。復元方法を選択:
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onRestoreMerge(pendingRestore)}
              className="min-h-[44px] py-2.5 rounded-xl bg-[#214e39] hover:bg-[#163828] text-white text-xs font-extrabold transition"
            >
              統合復元（既存を残す）
            </button>
            <button
              type="button"
              onClick={() => onRestoreOverwrite(pendingRestore)}
              className="min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition"
            >
              上書き復元（置き換え）
            </button>
          </div>
        </div>
      )}
    </ModalBackdrop>
  );
}

/* ==================== 8. 写真全画面ライトボックス ==================== */
export function LightboxModal({
  src,
  onDelete,
  onClose,
}: {
  src: string;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-black/92 flex flex-col items-center justify-center p-4 gap-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <img
        src={src}
        alt="拡大プレビュー"
        referrerPolicy="no-referrer"
        onClick={(e) => e.stopPropagation()}
        className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-2xl"
      />
      <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onDelete}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>この写真を削除</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-extrabold transition"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}
