import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Binoculars,
  CalendarPlus,
  Database,
  MapPin,
  Play,
  Search,
  Trees,
} from 'lucide-react';
import { ActiveSessionCard } from './components/ActiveSessionCard';
import {
  BirdModal,
  LightboxModal,
  ManageModal,
  MemoModal,
  PastSessionModal,
  SearchModal,
  SpeciesModal,
  StartModal,
} from './components/Modals';
import { SessionCard } from './components/SessionCard';
import { COMMON_BIRDS, DEFAULT_LOCATIONS } from './data/birdMaster';
import type {
  BirdEntry,
  BirdingSession,
  FeaturesMap,
  FlockSize,
  MemoEntry,
  RestorePayload,
} from './types/birdstacker';
import {
  buildClipboardText,
  copyToClipboard,
  nowHHMM,
  sortEntriesAsc,
  sortSessionsDesc,
  todayYYYYMMDD,
  uid,
} from './utils/birdHelpers';
import {
  compressPhotoFile,
  loadInitialAppData,
  storageSet,
} from './utils/storage';

type ModalState =
  | { type: 'none' }
  | { type: 'start' }
  | { type: 'past' }
  | { type: 'species' }
  | { type: 'search' }
  | { type: 'manage' }
  | { type: 'bird'; mode: 'add' | 'edit'; sessionId: string; entryId: string | null }
  | { type: 'memo'; mode: 'add' | 'edit'; sessionId: string; entryId: string | null };

export default function App() {
  const [ready, setReady] = useState(false);
  const [sessions, setSessions] = useState<BirdingSession[]>([]);
  const [activeSession, setActiveSession] = useState<BirdingSession | null>(null);
  const [locations, setLocations] = useState<string[]>([...DEFAULT_LOCATIONS]);
  const [customBirds, setCustomBirds] = useState<string[]>([]);
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});

  const [modal, setModal] = useState<ModalState>({ type: 'none' });
  const [lightbox, setLightbox] = useState<{ sessionId: string; index: number } | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoTargetIdRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  }, []);

  useEffect(() => {
    let mounted = true;
    loadInitialAppData()
      .then((data) => {
        if (!mounted) return;
        setSessions(data.sessions);
        setActiveSession(data.activeSession);
        setLocations(data.locations);
        setCustomBirds(data.customBirds);
        if (data.sessions.length > 0) {
          setExpandedMap({ [data.sessions[0].id]: true });
        }
        setReady(true);
        if (data.migrated) {
          showToast('📦 既存データをIndexedDBへ自動移行しました');
        }
      })
      .catch(() => {
        if (!mounted) return;
        setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, [showToast]);

  const persistState = useCallback(
    async (next: {
      sessions?: BirdingSession[];
      activeSession?: BirdingSession | null;
      locations?: string[];
      customBirds?: string[];
    }) => {
      const s = sortSessionsDesc(next.sessions ?? sessions);
      const a = next.activeSession !== undefined ? next.activeSession : activeSession;
      const l = next.locations ?? locations;
      const c = next.customBirds ?? customBirds;

      await Promise.all([
        storageSet('sessions', s),
        storageSet('activeSession', a),
        storageSet('locations', l),
        storageSet('customBirds', c),
      ]);
    },
    [sessions, activeSession, locations, customBirds],
  );

  const pushLocationHistory = useCallback(
    (loc: string, currentLocs: string[]): string[] => {
      const t = loc.trim();
      if (!t) return currentLocs;
      return [t, ...currentLocs.filter((x) => x !== t)].slice(0, 20);
    },
    [],
  );

  const pushCustomBird = useCallback(
    (name: string, currentCustom: string[]): string[] => {
      const t = name.trim();
      if (!t) return currentCustom;
      const inMaster = COMMON_BIRDS.some((b) => b.name === t);
      if (!inMaster && !currentCustom.includes(t)) {
        return [t, ...currentCustom];
      }
      return currentCustom;
    },
    [],
  );

  const getSessionById = useCallback(
    (sessionId: string): BirdingSession | null => {
      if (activeSession && activeSession.id === sessionId) return activeSession;
      return sessions.find((s) => s.id === sessionId) || null;
    },
    [activeSession, sessions],
  );

  const updateSessionById = useCallback(
    (sessionId: string, updater: (prev: BirdingSession) => BirdingSession) => {
      if (activeSession && activeSession.id === sessionId) {
        const updated = updater(activeSession);
        setActiveSession(updated);
        void persistState({ activeSession: updated });
        return;
      }
      const nextSessions = sortSessionsDesc(
        sessions.map((s) => (s.id === sessionId ? updater(s) : s)),
      );
      setSessions(nextSessions);
      void persistState({ sessions: nextSessions });
    },
    [activeSession, sessions, persistState],
  );

  // ==================== 探鳥開始・終了 ====================
  const handleConfirmStart = (data: {
    location: string;
    weather: string;
    startTime: string;
    note: string;
  }) => {
    const nextLocs = pushLocationHistory(data.location, locations);
    const initialEntries = data.note
      ? [
          {
            id: uid('memo'),
            type: 'memo' as const,
            time: data.startTime,
            text: data.note,
          },
        ]
      : [];

    const created: BirdingSession = {
      id: uid('sess'),
      date: todayYYYYMMDD(),
      startTime: data.startTime,
      endTime: '',
      weather: data.weather,
      location: data.location,
      summaryMemo: '',
      entries: initialEntries,
      photos: [],
    };

    setLocations(nextLocs);
    setActiveSession(created);
    setModal({ type: 'none' });
    void persistState({ activeSession: created, locations: nextLocs });
    showToast(`🔭 「${data.location}」で探鳥を開始しました`);
  };

  const handleFinishActive = () => {
    if (!activeSession) return;
    const done: BirdingSession = {
      ...activeSession,
      endTime: activeSession.endTime || nowHHMM(),
      entries: sortEntriesAsc(activeSession.entries || []),
    };
    const nextSessions = sortSessionsDesc([done, ...sessions]);
    setSessions(nextSessions);
    setActiveSession(null);
    setExpandedMap((prev) => ({ ...prev, [done.id]: true }));
    void persistState({ sessions: nextSessions, activeSession: null });
    showToast(`✅ 「${done.location}」の探鳥をまとめました`);
  };

  const handleConfirmPast = (data: {
    date: string;
    weather: string;
    startTime: string;
    endTime: string;
    location: string;
    summaryMemo: string;
  }) => {
    const nextLocs = pushLocationHistory(data.location, locations);
    const created: BirdingSession = {
      id: uid('sess'),
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      weather: data.weather,
      location: data.location,
      summaryMemo: data.summaryMemo,
      entries: [],
      photos: [],
    };
    const nextSessions = sortSessionsDesc([created, ...sessions]);
    setLocations(nextLocs);
    setSessions(nextSessions);
    setExpandedMap((prev) => ({ ...prev, [created.id]: true }));
    setModal({ type: 'none' });
    void persistState({ sessions: nextSessions, locations: nextLocs });
    showToast('📅 過去の探鳥ブロックを作成しました');
  };

  // ==================== 鳥・メモ編集 ====================
  const handleSaveBird = (payload: {
    name: string;
    time: string;
    count: number | null;
    flockSize: FlockSize | null;
    features: FeaturesMap;
    memo: string;
  }) => {
    if (modal.type !== 'bird') return;
    const { mode, sessionId, entryId } = modal;
    const nextCustom = pushCustomBird(payload.name, customBirds);
    setCustomBirds(nextCustom);

    updateSessionById(sessionId, (sess) => {
      const nextEntries =
        mode === 'edit' && entryId
          ? (sess.entries || []).map((e) =>
              e.id === entryId && e.type === 'bird'
                ? {
                    ...e,
                    name: payload.name,
                    time: payload.time,
                    count: payload.count,
                    flockSize: payload.flockSize,
                    features: payload.features,
                    memo: payload.memo,
                  }
                : e,
            )
          : [
              ...(sess.entries || []),
              {
                id: uid('bird'),
                type: 'bird' as const,
                time: payload.time,
                name: payload.name,
                count: payload.count,
                flockSize: payload.flockSize,
                features: payload.features,
                memo: payload.memo,
              },
            ];

      return { ...sess, entries: sortEntriesAsc(nextEntries) };
    });

    void storageSet('customBirds', nextCustom);
    setModal({ type: 'none' });
    showToast(mode === 'edit' ? '✅ 記録を更新しました' : `🐦 ${payload.name} を記録しました`);
  };

  const handleDeleteBird = () => {
    if (modal.type !== 'bird' || modal.mode !== 'edit' || !modal.entryId) return;
    const { sessionId, entryId } = modal;
    updateSessionById(sessionId, (sess) => ({
      ...sess,
      entries: (sess.entries || []).filter((e) => e.id !== entryId),
    }));
    setModal({ type: 'none' });
    showToast('🗑️ 記録を削除しました');
  };

  const handleSaveMemo = (payload: { time: string; text: string }) => {
    if (modal.type !== 'memo') return;
    const { mode, sessionId, entryId } = modal;

    updateSessionById(sessionId, (sess) => {
      const nextEntries =
        mode === 'edit' && entryId
          ? (sess.entries || []).map((e) =>
              e.id === entryId && e.type === 'memo'
                ? { ...e, time: payload.time, text: payload.text }
                : e,
            )
          : [
              ...(sess.entries || []),
              {
                id: uid('memo'),
                type: 'memo' as const,
                time: payload.time,
                text: payload.text,
              },
            ];
      return { ...sess, entries: sortEntriesAsc(nextEntries) };
    });

    setModal({ type: 'none' });
    showToast(mode === 'edit' ? '✅ メモを更新しました' : '📝 フィールドメモを追加しました');
  };

  const handleDeleteMemo = () => {
    if (modal.type !== 'memo' || modal.mode !== 'edit' || !modal.entryId) return;
    const { sessionId, entryId } = modal;
    updateSessionById(sessionId, (sess) => ({
      ...sess,
      entries: (sess.entries || []).filter((e) => e.id !== entryId),
    }));
    setModal({ type: 'none' });
    showToast('🗑️ メモを削除しました');
  };

  // ==================== 写真アップロード・削除 ====================
  const triggerPhotoUpload = (sessionId: string) => {
    photoTargetIdRef.current = sessionId;
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
      photoInputRef.current.click();
    }
  };

  const handlePhotoFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    const targetId = photoTargetIdRef.current;
    if (files.length === 0 || !targetId) return;

    showToast('📷 写真を圧縮・保存中...');
    try {
      const urls = await Promise.all(files.map(compressPhotoFile));
      updateSessionById(targetId, (sess) => ({
        ...sess,
        photos: [...(sess.photos || []), ...urls],
      }));
      showToast(`✅ ${files.length}枚の写真を保存しました`);
    } catch {
      showToast('⚠️ 写真の保存に失敗しました');
    }
  };

  const handleDeletePhoto = (sessionId: string, index: number) => {
    updateSessionById(sessionId, (sess) => ({
      ...sess,
      photos: (sess.photos || []).filter((_, i) => i !== index),
    }));
    setLightbox(null);
    showToast('🗑️ 写真を削除しました');
  };

  // ==================== バックアップ・復元 ====================
  const handleDownloadBackup = () => {
    const data = {
      app: 'BirdStacker',
      version: 5,
      exportedAt: new Date().toISOString(),
      sessions,
      locations,
      customBirds,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `birdstacker_backup_${todayYYYYMMDD()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('💾 JSONバックアップを保存しました');
  };

  const handleRestoreMerge = (payload: RestorePayload) => {
    const idMap = new Set(sessions.map((s) => s.id));
    let added = 0;
    const mergedSessions = [...sessions];
    let nextLocs = [...locations];
    let nextCustom = [...customBirds];

    payload.sessions.forEach((s) => {
      if (!idMap.has(s.id)) {
        mergedSessions.push(s);
        nextLocs = pushLocationHistory(s.location, nextLocs);
        added++;
      }
    });
    payload.locations.forEach((l) => {
      nextLocs = pushLocationHistory(l, nextLocs);
    });
    payload.customBirds.forEach((b) => {
      nextCustom = pushCustomBird(b, nextCustom);
    });

    const sorted = sortSessionsDesc(mergedSessions);
    setSessions(sorted);
    setLocations(nextLocs);
    setCustomBirds(nextCustom);
    setModal({ type: 'none' });
    void persistState({ sessions: sorted, locations: nextLocs, customBirds: nextCustom });
    showToast(`✅ ${added}件を追加統合しました`);
  };

  const handleRestoreOverwrite = (payload: RestorePayload) => {
    const sorted = sortSessionsDesc(payload.sessions);
    const nextLocs = payload.locations.length > 0 ? payload.locations : locations;
    const nextCustom = payload.customBirds;

    setSessions(sorted);
    setLocations(nextLocs);
    setCustomBirds(nextCustom);
    setExpandedMap(sorted.length > 0 ? { [sorted[0].id]: true } : {});
    setModal({ type: 'none' });
    void persistState({ sessions: sorted, locations: nextLocs, customBirds: nextCustom });
    showToast(`✅ ${sorted.length}件で上書き復元しました`);
  };

  // ==================== モーダル用編集中エントリ取得 ====================
  const editingBirdEntry: BirdEntry | null = (() => {
    if (modal.type !== 'bird' || modal.mode !== 'edit' || !modal.entryId) return null;
    const sess = getSessionById(modal.sessionId);
    const found = sess?.entries.find((e) => e.id === modal.entryId);
    return found && found.type === 'bird' ? found : null;
  })();

  const editingMemoEntry: MemoEntry | null = (() => {
    if (modal.type !== 'memo' || modal.mode !== 'edit' || !modal.entryId) return null;
    const sess = getSessionById(modal.sessionId);
    const found = sess?.entries.find((e) => e.id === modal.entryId);
    return found && found.type === 'memo' ? found : null;
  })();

  const lightboxPhotoSrc = (() => {
    if (!lightbox) return null;
    const sess = getSessionById(lightbox.sessionId);
    return sess?.photos?.[lightbox.index] || null;
  })();

  return (
    <div className="min-h-screen bg-[#f2f4f2] text-slate-900 pb-16">
      {/* トースト通知 */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed top-16 left-1/2 -translate-x-1/2 z-[120] bg-slate-900 text-white px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold shadow-lg whitespace-nowrap pointer-events-none transition-all duration-200 ${
          toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
        }`}
      >
        {toastMsg}
      </div>

      {/* 隠し写真選択インプット */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handlePhotoFilesSelected}
        className="hidden"
      />

      {/* ヘッダー（1行コンパクト構成） */}
      <header className="sticky top-0 z-30 bg-[#163828] text-white shadow-md">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#244c39] border border-white/15 flex items-center justify-center shrink-0">
              <Binoculars className="w-4 h-4 text-[#a7d7be]" />
            </div>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0">
              BirdStacker
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setModal({ type: 'species' })}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold border border-white/15 transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#b7e4c7]" />
              <span>観察種</span>
            </button>
            <button
              type="button"
              onClick={() => setModal({ type: 'search' })}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold border border-white/15 transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-[#b7e4c7]" />
              <span>検索</span>
            </button>
            <button
              type="button"
              onClick={() => setModal({ type: 'manage' })}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold border border-white/15 transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5 text-[#b7e4c7]" />
              <span>管理</span>
            </button>
          </div>
        </div>
      </header>

      {/* メイン（モバイル1カラム / デスクトップ2カラム） */}
      <main className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6">
        {!ready ? (
          <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm font-bold text-slate-500">
            フィールドノートを読み込み中...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* 左カラム：待機カード or 探鳥中ライブコンソール */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
              {!activeSession ? (
                <section className="space-y-2.5">
                  <div className="bg-white border-2 border-dashed border-[#8db59f] rounded-[22px] px-5 py-6 text-center shadow-sm">
                    <div className="w-10 h-10 rounded-full bg-[#eef5f0] text-[#214e39] flex items-center justify-center mx-auto mb-2">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      新しい探鳥をはじめますか？
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
                      探鳥地を入れて開始すると、見つけた鳥を連続メモでき、終了時に1つのブロックにまとまります。
                    </p>
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'start' })}
                        className="min-h-[44px] px-7 py-3 rounded-xl bg-[#214e39] hover:bg-[#163828] active:scale-[0.99] text-white font-extrabold text-sm shadow transition inline-flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>探鳥開始</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setModal({ type: 'past' })}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-700 font-bold text-xs border border-slate-200 shadow-sm transition flex items-center justify-center gap-1.5"
                  >
                    <CalendarPlus className="w-4 h-4 text-[#214e39]" />
                    <span>過去の探鳥記録を追加</span>
                  </button>
                </section>
              ) : (
                <ActiveSessionCard
                  session={activeSession}
                  onFinish={handleFinishActive}
                  onUpdateTimes={(field, value) =>
                    updateSessionById(activeSession.id, (s) => ({ ...s, [field]: value }))
                  }
                  onUpdateSummary={(value) =>
                    updateSessionById(activeSession.id, (s) => ({ ...s, summaryMemo: value }))
                  }
                  onAddBird={() =>
                    setModal({
                      type: 'bird',
                      mode: 'add',
                      sessionId: activeSession.id,
                      entryId: null,
                    })
                  }
                  onAddMemo={() =>
                    setModal({
                      type: 'memo',
                      mode: 'add',
                      sessionId: activeSession.id,
                      entryId: null,
                    })
                  }
                  onAddPhoto={() => triggerPhotoUpload(activeSession.id)}
                  onEditBird={(entryId) =>
                    setModal({
                      type: 'bird',
                      mode: 'edit',
                      sessionId: activeSession.id,
                      entryId,
                    })
                  }
                  onEditMemo={(entryId) =>
                    setModal({
                      type: 'memo',
                      mode: 'edit',
                      sessionId: activeSession.id,
                      entryId,
                    })
                  }
                  onOpenLightbox={(index) =>
                    setLightbox({ sessionId: activeSession.id, index })
                  }
                  onDeletePhoto={(index) => handleDeletePhoto(activeSession.id, index)}
                />
              )}
            </div>

            {/* 右カラム：過去の探鳥記録一覧 */}
            <div className="lg:col-span-7 space-y-3.5">
              <div className="flex items-center justify-between pt-1 lg:pt-0">
                <div className="flex items-center gap-1.5">
                  <Trees className="w-4 h-4 text-[#214e39]" />
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-800">
                    過去の探鳥記録（探鳥地グループ）
                  </h2>
                </div>
                <span className="text-xs font-bold text-slate-600 tabular-nums">
                  {sessions.length}件
                </span>
              </div>

              {sessions.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 text-center text-xs sm:text-sm text-slate-500 border border-slate-200">
                  まだ探鳥記録がありません。「探鳥開始」または「過去の探鳥記録を追加」から記録を始めましょう。
                </div>
              ) : (
                <div className="space-y-4">
                  {sessions.map((session) => (
                    <SessionCard
                      key={session.id}
                      session={session}
                      isExpanded={Boolean(expandedMap[session.id])}
                      onToggleExpand={() =>
                        setExpandedMap((prev) => ({
                          ...prev,
                          [session.id]: !prev[session.id],
                        }))
                      }
                      onCopy={async () => {
                        const ok = await copyToClipboard(buildClipboardText(session));
                        showToast(ok ? '📋 記録をコピーしました' : '⚠️ コピーに失敗しました');
                      }}
                      onAddPhoto={() => triggerPhotoUpload(session.id)}
                      onOpenLightbox={(index) =>
                        setLightbox({ sessionId: session.id, index })
                      }
                      onDeletePhoto={(index) => handleDeletePhoto(session.id, index)}
                      onUpdateSessionFields={(patch) =>
                        updateSessionById(session.id, (s) => ({ ...s, ...patch }))
                      }
                      onCommitLocation={(loc) => {
                        const trimmed = loc.trim();
                        if (!trimmed) return;
                        const nextLocs = pushLocationHistory(trimmed, locations);
                        setLocations(nextLocs);
                        void storageSet('locations', nextLocs);
                      }}
                      onUpdateSummary={(value) =>
                        updateSessionById(session.id, (s) => ({ ...s, summaryMemo: value }))
                      }
                      onAddBird={() =>
                        setModal({
                          type: 'bird',
                          mode: 'add',
                          sessionId: session.id,
                          entryId: null,
                        })
                      }
                      onAddMemo={() =>
                        setModal({
                          type: 'memo',
                          mode: 'add',
                          sessionId: session.id,
                          entryId: null,
                        })
                      }
                      onEditBird={(entryId) =>
                        setModal({
                          type: 'bird',
                          mode: 'edit',
                          sessionId: session.id,
                          entryId,
                        })
                      }
                      onEditMemo={(entryId) =>
                        setModal({
                          type: 'memo',
                          mode: 'edit',
                          sessionId: session.id,
                          entryId,
                        })
                      }
                      onDeleteSession={() => {
                        const nextSessions = sessions.filter((s) => s.id !== session.id);
                        setSessions(nextSessions);
                        void persistState({ sessions: nextSessions });
                        showToast('🗑️ 探鳥記録を削除しました');
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ==================== モーダル群 ==================== */}
      {modal.type === 'start' && (
        <StartModal
          locations={locations}
          onClose={() => setModal({ type: 'none' })}
          onConfirm={handleConfirmStart}
          onToast={showToast}
        />
      )}

      {modal.type === 'past' && (
        <PastSessionModal
          locations={locations}
          onClose={() => setModal({ type: 'none' })}
          onConfirm={handleConfirmPast}
          onToast={showToast}
        />
      )}

      {modal.type === 'bird' && (
        <BirdModal
          mode={modal.mode}
          sessionLocation={getSessionById(modal.sessionId)?.location || ''}
          initialEntry={editingBirdEntry}
          sessions={sessions}
          activeSession={activeSession}
          customBirds={customBirds}
          onClose={() => setModal({ type: 'none' })}
          onSave={handleSaveBird}
          onDelete={modal.mode === 'edit' ? handleDeleteBird : undefined}
          onToast={showToast}
        />
      )}

      {modal.type === 'memo' && (
        <MemoModal
          mode={modal.mode}
          initialEntry={editingMemoEntry}
          onClose={() => setModal({ type: 'none' })}
          onSave={handleSaveMemo}
          onDelete={modal.mode === 'edit' ? handleDeleteMemo : undefined}
          onToast={showToast}
        />
      )}

      {modal.type === 'species' && (
        <SpeciesModal
          sessions={sessions}
          activeSession={activeSession}
          onClose={() => setModal({ type: 'none' })}
          onExportJson={handleDownloadBackup}
          onSelectSession={(sessionId, isActive) => {
            if (!isActive) {
              setExpandedMap((prev) => ({ ...prev, [sessionId]: true }));
            }
            setModal({ type: 'none' });
          }}
        />
      )}

      {modal.type === 'search' && (
        <SearchModal
          sessions={sessions}
          activeSession={activeSession}
          onClose={() => setModal({ type: 'none' })}
          onSelectSession={(sessionId) => {
            setExpandedMap((prev) => ({ ...prev, [sessionId]: true }));
            setModal({ type: 'none' });
          }}
        />
      )}

      {modal.type === 'manage' && (
        <ManageModal
          sessions={sessions}
          activeSession={activeSession}
          locations={locations}
          customBirds={customBirds}
          onClose={() => setModal({ type: 'none' })}
          onExportJson={handleDownloadBackup}
          onRestoreMerge={handleRestoreMerge}
          onRestoreOverwrite={handleRestoreOverwrite}
          onToast={showToast}
        />
      )}

      {lightbox && lightboxPhotoSrc && (
        <LightboxModal
          src={lightboxPhotoSrc}
          onDelete={() => handleDeletePhoto(lightbox.sessionId, lightbox.index)}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
