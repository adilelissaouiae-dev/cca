import {
  AlertCircle,
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  FolderPlus,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarApiError,
  clearCalendarAccessToken,
  createClubCalendar,
  deleteCalendarEvent,
  getCalendarAccessToken,
  getCalendarPreferences,
  GoogleCalendarEventItem,
  GoogleCalendarSummary,
  initCalendarAuth,
  listSyncedClubEvents,
  listWritableCalendars,
  parseMatchDateTime,
  setCalendarPreferences,
  signInWithGoogleCalendar,
  signOutGoogleCalendar,
  upsertMatchCalendarEvent,
} from '../services/googleCalendar';
import { MatchItem } from '../types/club';
import { isSafeExternalUrl } from '../utils/security';

export type PendingCalendarAction =
  | {
      type: 'syncMatches';
      matches: MatchItem[];
    }
  | {
      type: 'deleteEvent';
      event: GoogleCalendarEventItem;
    }
  | {
      type: 'deleteAllSynced';
      events: GoogleCalendarEventItem[];
    }
  | {
      type: 'createClubCalendar';
    };

export function useGoogleCalendarSync(matches: MatchItem[]) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getCalendarAccessToken());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getCalendarAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [calendars, setCalendars] = useState<GoogleCalendarSummary[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>(
    () => getCalendarPreferences().calendarId
  );
  const [syncedEvents, setSyncedEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [reminderMinutes, setReminderMinutes] = useState<number>(
    () => getCalendarPreferences().reminderMinutes
  );
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(
    () => getCalendarPreferences().autoSyncEnabled
  );

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingCalendarAction | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const workspaceLoadedTokenRef = useRef<string | null>(null);
  const lastAutoSyncedSigRef = useRef<string | null>(null);

  const handleApiError = useCallback((err: unknown, fallbackMessage: string) => {
    if (err instanceof CalendarApiError && err.status === 401) {
      clearCalendarAccessToken();
      workspaceLoadedTokenRef.current = null;
      setAccessToken(null);
      setNeedsAuth(true);
      setStatusMessage({
        type: 'error',
        text: 'انتهت صلاحية جلسة تقويم Google. يرجى إعادة تسجيل الدخول للمتابعة.',
      });
      return;
    }
    const detail = err instanceof Error ? err.message : '';
    setStatusMessage({
      type: 'error',
      text: detail || fallbackMessage,
    });
  }, []);

  const loadCalendarWorkspace = useCallback(
    async (token: string, targetCalendarId?: string) => {
      setIsLoadingData(true);
      try {
        const list = await listWritableCalendars(token);
        setCalendars(list);

        const activeId =
          targetCalendarId ||
          (list.some((c) => c.id === selectedCalendarId)
            ? selectedCalendarId
            : list.find((c) => c.primary)?.id || list[0]?.id || 'primary');

        setSelectedCalendarId(activeId);
        setCalendarPreferences({ calendarId: activeId });
        const events = await listSyncedClubEvents(token, activeId);
        setSyncedEvents(events);
        workspaceLoadedTokenRef.current = token;
      } catch (err) {
        handleApiError(err, 'تعذر تحميل بيانات تقويم Google حالياً.');
      } finally {
        setIsLoadingData(false);
      }
    },
    [handleApiError, selectedCalendarId]
  );

  useEffect(() => {
    const unsubscribe = initCalendarAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setAccessToken(token);
        setNeedsAuth(false);
        if (workspaceLoadedTokenRef.current !== token) {
          void loadCalendarWorkspace(token);
        }
      },
      () => {
        workspaceLoadedTokenRef.current = null;
        setAccessToken(null);
        setNeedsAuth(true);
        setCalendars([]);
        setSyncedEvents([]);
      }
    );
    return unsubscribe;
  }, [loadCalendarWorkspace]);

  const refreshSyncedEvents = useCallback(
    async (calendarId = selectedCalendarId, tokenOverride?: string) => {
      const token = tokenOverride || accessToken || getCalendarAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      setIsLoadingData(true);
      try {
        const events = await listSyncedClubEvents(token, calendarId);
        setSyncedEvents(events);
      } catch (err) {
        handleApiError(err, 'تعذر تحديث قائمة المباريات المتزامنة.');
      } finally {
        setIsLoadingData(false);
      }
    },
    [accessToken, handleApiError, selectedCalendarId]
  );

  const handleSelectCalendar = async (nextCalendarId: string) => {
    setSelectedCalendarId(nextCalendarId);
    setCalendarPreferences({ calendarId: nextCalendarId });
    setStatusMessage(null);
    await refreshSyncedEvents(nextCalendarId);
  };

  const handleReminderChange = (minutes: number) => {
    setReminderMinutes(minutes);
    setCalendarPreferences({ reminderMinutes: minutes });
  };

  const handleToggleAutoSync = (enabled: boolean) => {
    setAutoSyncEnabled(enabled);
    setCalendarPreferences({ autoSyncEnabled: enabled });
  };

  const handleSignIn = async (postSignInMatches?: MatchItem[]) => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setStatusMessage(null);
    try {
      const { user: signedInUser, accessToken: token } = await signInWithGoogleCalendar();
      setUser(signedInUser);
      setAccessToken(token);
      setNeedsAuth(false);
      await loadCalendarWorkspace(token);
      if (postSignInMatches && postSignInMatches.length > 0) {
        setPendingAction({ type: 'syncMatches', matches: postSignInMatches });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setStatusMessage({
          type: 'error',
          text: 'تعذر إتمام تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.',
        });
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    setStatusMessage(null);
    await signOutGoogleCalendar();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setCalendars([]);
    setSyncedEvents([]);
  };

  const syncedByMatchId = useMemo(() => {
    const map = new Map<string, GoogleCalendarEventItem>();
    for (const ev of syncedEvents) {
      const matchId = ev.extendedProperties?.private?.shababAssilahMatchId;
      if (matchId) {
        map.set(matchId, ev);
      }
    }
    return map;
  }, [syncedEvents]);

  const upcomingMatches = useMemo(
    () => matches.filter((m) => m.status === 'upcoming'),
    [matches]
  );

  // Automatically keep already-synced Calendar events updated when matches change in real time
  useEffect(() => {
    const token = accessToken || getCalendarAccessToken();
    if (!token || needsAuth || !autoSyncEnabled || workspaceLoadedTokenRef.current !== token) {
      return;
    }

    const sig = JSON.stringify(
      matches.map((m) => [
        m.id,
        m.date,
        m.time,
        m.stadium,
        m.status,
        m.homeScore,
        m.awayScore,
      ])
    );

    if (lastAutoSyncedSigRef.current === null) {
      lastAutoSyncedSigRef.current = sig;
      return;
    }
    if (lastAutoSyncedSigRef.current === sig) return;
    lastAutoSyncedSigRef.current = sig;

    let cancelled = false;
    const syncChangedEvents = async () => {
      let updatedAny = false;
      for (const m of matches) {
        if (cancelled) return;
        const existing = syncedByMatchId.get(m.id);
        if (existing) {
          try {
            await upsertMatchCalendarEvent(
              token,
              selectedCalendarId,
              m,
              reminderMinutes,
              existing.id
            );
            updatedAny = true;
          } catch {
            // Skip failed automatic event update cleanly
          }
        }
      }
      if (updatedAny && !cancelled) {
        await refreshSyncedEvents(selectedCalendarId, token);
      }
    };

    void syncChangedEvents();
    return () => {
      cancelled = true;
    };
  }, [
    accessToken,
    autoSyncEnabled,
    matches,
    needsAuth,
    refreshSyncedEvents,
    reminderMinutes,
    selectedCalendarId,
    syncedByMatchId,
  ]);

  const requestSyncMatches = (targetMatches: MatchItem[]) => {
    if (targetMatches.length === 0) return;
    setStatusMessage(null);
    const token = accessToken || getCalendarAccessToken();
    if (!token || needsAuth) {
      void handleSignIn(targetMatches);
      return;
    }
    setPendingAction({ type: 'syncMatches', matches: targetMatches });
  };

  const requestDeleteEvent = (event: GoogleCalendarEventItem) => {
    setStatusMessage(null);
    const token = accessToken || getCalendarAccessToken();
    if (!token || needsAuth) {
      setNeedsAuth(true);
      return;
    }
    setPendingAction({ type: 'deleteEvent', event });
  };

  const requestDeleteAllSynced = () => {
    if (syncedEvents.length === 0) return;
    setStatusMessage(null);
    const token = accessToken || getCalendarAccessToken();
    if (!token || needsAuth) {
      setNeedsAuth(true);
      return;
    }
    setPendingAction({ type: 'deleteAllSynced', events: syncedEvents });
  };

  const requestCreateClubCalendar = () => {
    setStatusMessage(null);
    const token = accessToken || getCalendarAccessToken();
    if (!token || needsAuth) {
      setNeedsAuth(true);
      return;
    }
    setPendingAction({ type: 'createClubCalendar' });
  };

  const confirmPendingAction = async () => {
    if (!pendingAction) return;
    const token = accessToken || getCalendarAccessToken();
    if (!token) {
      setPendingAction(null);
      setNeedsAuth(true);
      return;
    }

    setIsExecuting(true);
    setStatusMessage(null);

    try {
      if (pendingAction.type === 'createClubCalendar') {
        const created = await createClubCalendar(token);
        await loadCalendarWorkspace(token, created.id);
        setStatusMessage({
          type: 'success',
          text: `تم إنشاء تقويم "${created.summary}" وربطه بنجاح.`,
        });
      } else if (pendingAction.type === 'syncMatches') {
        let createdCount = 0;
        let updatedCount = 0;
        for (const match of pendingAction.matches) {
          const existing = syncedByMatchId.get(match.id);
          await upsertMatchCalendarEvent(
            token,
            selectedCalendarId,
            match,
            reminderMinutes,
            existing?.id
          );
          if (existing) {
            updatedCount += 1;
          } else {
            createdCount += 1;
          }
        }
        await refreshSyncedEvents(selectedCalendarId, token);
        const parts: string[] = [];
        if (createdCount > 0) parts.push(`إضافة ${createdCount} مباراة`);
        if (updatedCount > 0) parts.push(`تحديث ${updatedCount} مباراة`);
        setStatusMessage({
          type: 'success',
          text: `تمت ${parts.join(' و')} في تقويم Google بنجاح.`,
        });
      } else if (pendingAction.type === 'deleteEvent') {
        await deleteCalendarEvent(token, selectedCalendarId, pendingAction.event.id);
        await refreshSyncedEvents(selectedCalendarId, token);
        setStatusMessage({
          type: 'success',
          text: 'تمت إزالة المباراة من تقويم Google بنجاح.',
        });
      } else if (pendingAction.type === 'deleteAllSynced') {
        for (const ev of pendingAction.events) {
          await deleteCalendarEvent(token, selectedCalendarId, ev.id);
        }
        await refreshSyncedEvents(selectedCalendarId, token);
        setStatusMessage({
          type: 'success',
          text: `تمت إزالة ${pendingAction.events.length} حدث من تقويم Google.`,
        });
      }
      setPendingAction(null);
    } catch (err) {
      setPendingAction(null);
      handleApiError(err, 'تعذر تنفيذ العملية على تقويم Google.');
    } finally {
      setIsExecuting(false);
    }
  };

  const selectedCalendarName = useMemo(() => {
    const found = calendars.find((c) => c.id === selectedCalendarId);
    if (!found) return 'التقويم الرئيسي';
    return found.primary ? `${found.summary} (الرئيسي)` : found.summary;
  }, [calendars, selectedCalendarId]);

  const hasClubCalendar = useMemo(
    () => calendars.some((c) => c.summary === 'مباريات نادي الشباب الأصيلي'),
    [calendars]
  );

  return {
    user,
    needsAuth,
    isLoggingIn,
    calendars,
    selectedCalendarId,
    selectedCalendarName,
    hasClubCalendar,
    syncedEvents,
    syncedByMatchId,
    upcomingMatches,
    reminderMinutes,
    setReminderMinutes: handleReminderChange,
    autoSyncEnabled,
    setAutoSyncEnabled: handleToggleAutoSync,
    isLoadingData,
    isExecuting,
    pendingAction,
    setPendingAction,
    statusMessage,
    setStatusMessage,
    handleSignIn,
    handleSignOut,
    handleSelectCalendar,
    refreshSyncedEvents,
    requestSyncMatches,
    requestDeleteEvent,
    requestDeleteAllSynced,
    requestCreateClubCalendar,
    confirmPendingAction,
  };
}

interface GoogleCalendarSyncPanelProps {
  sync: ReturnType<typeof useGoogleCalendarSync>;
}

export function GoogleCalendarSyncPanel({ sync }: GoogleCalendarSyncPanelProps) {
  const {
    user,
    needsAuth,
    isLoggingIn,
    calendars,
    selectedCalendarId,
    selectedCalendarName,
    hasClubCalendar,
    syncedEvents,
    upcomingMatches,
    reminderMinutes,
    setReminderMinutes,
    autoSyncEnabled,
    setAutoSyncEnabled,
    isLoadingData,
    isExecuting,
    pendingAction,
    setPendingAction,
    statusMessage,
    setStatusMessage,
    handleSignIn,
    handleSignOut,
    handleSelectCalendar,
    refreshSyncedEvents,
    requestSyncMatches,
    requestDeleteEvent,
    requestDeleteAllSynced,
    requestCreateClubCalendar,
    confirmPendingAction,
  } = sync;

  return (
    <>
      <div className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#C8102E]">
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>المزامنة مع تقويم Google</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#171717]">
              احفظ جدول مباريات النادي في تقويمك الشخصي
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-2xl">
              اربط حسابك في Google لمزامنة مواعيد المواجهات القادمة مع تذكير تلقائي قبل صافرة البداية بتوقيت المغرب.
            </p>
          </div>

          {needsAuth ? (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={isLoggingIn}
              className="gsi-material-button shrink-0"
              dir="ltr"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
                </span>
                <span style={{ display: 'none' }}>Sign in with Google</span>
              </div>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {user?.email && (
                <span
                  className="text-xs font-mono text-neutral-700 bg-neutral-100 border border-neutral-200 px-3 py-1.5 rounded-lg"
                  dir="ltr"
                >
                  {user.email}
                </span>
              )}
              <button
                type="button"
                onClick={() => void refreshSyncedEvents()}
                disabled={isLoadingData}
                aria-label="تحديث بيانات التقويم"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 border border-neutral-200 hover:bg-neutral-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>تحديث</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#C8102E] border border-red-200 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>فصل الحساب</span>
              </button>
            </div>
          )}
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs sm:text-sm ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-[#C8102E]'
            }`}
          >
            <div className="inline-flex items-center gap-2">
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!needsAuth && (
          <div className="pt-4 border-t border-neutral-100 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5 space-y-1.5">
                <label
                  htmlFor="gcal-calendar-select"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  التقويم المستهدف
                </label>
                <select
                  id="gcal-calendar-select"
                  value={selectedCalendarId}
                  onChange={(e) => void handleSelectCalendar(e.target.value)}
                  disabled={isLoadingData}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FAFAFA] border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                >
                  {calendars.length === 0 ? (
                    <option value="primary">التقويم الرئيسي (Primary)</option>
                  ) : (
                    calendars.map((cal) => (
                      <option key={cal.id} value={cal.id}>
                        {cal.primary ? `${cal.summary} (الرئيسي)` : cal.summary}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label
                  htmlFor="gcal-reminder-select"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  تنبيه قبل المباراة
                </label>
                <select
                  id="gcal-reminder-select"
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FAFAFA] border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                >
                  <option value={30}>قبل 30 دقيقة</option>
                  <option value={60}>قبل ساعة واحدة</option>
                  <option value={180}>قبل 3 ساعات</option>
                  <option value={1440}>قبل 24 ساعة</option>
                </select>
              </div>

              <div className="sm:col-span-4 flex flex-wrap items-center gap-2 sm:justify-end">
                {!hasClubCalendar && (
                  <button
                    type="button"
                    onClick={requestCreateClubCalendar}
                    disabled={isLoadingData || isExecuting}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إنشاء تقويم للنادي</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => requestSyncMatches(upcomingMatches)}
                  disabled={upcomingMatches.length === 0 || isLoadingData || isExecuting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:bg-neutral-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    مزامنة المباريات القادمة ({upcomingMatches.length})
                  </span>
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-neutral-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoSyncEnabled}
                onChange={(e) => setAutoSyncEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#C8102E] rounded cursor-pointer"
              />
              <span>تحديث المباريات المتزامنة تلقائياً عند تعديل المواعيد أو النتائج</span>
            </label>

            {/* Synced club events currently in user's selected calendar */}
            <div className="bg-[#FAFAFA] border border-neutral-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#171717]">
                  <CalendarCheck2 className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                  <span>
                    المباريات المتزامنة في «{selectedCalendarName}» (
                    <span className="font-mono tabular-nums">{syncedEvents.length}</span>)
                  </span>
                </div>

                {syncedEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={requestDeleteAllSynced}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إزالة الكل</span>
                  </button>
                )}
              </div>

              {isLoadingData ? (
                <div className="flex items-center gap-2 text-xs text-neutral-500 py-2">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>جاري قراءة الأحداث من تقويم Google...</span>
                </div>
              ) : syncedEvents.length === 0 ? (
                <p className="text-xs text-neutral-500 leading-relaxed">
                  {upcomingMatches.length === 0
                    ? 'لا توجد مباريات متزامنة في هذا التقويم، كما لا توجد مباريات قادمة مضافة حالياً في الموقع. فور نشر جدول المباريات من طرف الإدارة يمكنك مزامنتها بضغطة زر.'
                    : 'لم تتم مزامنة أي مباراة في هذا التقويم بعد. يمكنك مزامنة جميع المباريات القادمة أو اختيار مباراة محددة أدناه.'}
                </p>
              ) : (
                <ul className="divide-y divide-neutral-200">
                  {syncedEvents.map((ev) => {
                    const startLabel = ev.start?.dateTime
                      ? ev.start.dateTime.replace('T', ' · ').slice(0, 18)
                      : ev.start?.date || '';
                    return (
                      <li
                        key={ev.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="font-semibold text-[#171717]">
                            {ev.summary || 'مباراة النادي'}
                          </div>
                          <div className="text-neutral-500 font-mono tabular-nums" dir="ltr">
                            {startLabel}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isSafeExternalUrl(ev.htmlLink) && (
                            <a
                              href={ev.htmlLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-50 rounded-md"
                            >
                              <span>فتح</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => requestDeleteEvent(ev)}
                            aria-label="إزالة المباراة من التقويم"
                            className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-[#C8102E] bg-white border border-red-200 hover:bg-red-50 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>إزالة</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mandatory User Confirmation Dialog for Calendar Mutations */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gcal-confirm-title"
          className="fixed inset-0 z-50 bg-[#140407]/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#FAFAFA] border-b border-neutral-200 flex items-center justify-between gap-4">
              <h4 id="gcal-confirm-title" className="font-display text-base font-bold text-[#171717]">
                {pendingAction.type === 'syncMatches' && 'تأكيد المزامنة مع تقويم Google'}
                {pendingAction.type === 'deleteEvent' && 'تأكيد إزالة الحدث من تقويم Google'}
                {pendingAction.type === 'deleteAllSynced' &&
                  'تأكيد إزالة جميع المباريات المتزامنة'}
                {pendingAction.type === 'createClubCalendar' && 'تأكيد إنشاء تقويم خاص بالنادي'}
              </h4>
              <button
                type="button"
                onClick={() => !isExecuting && setPendingAction(null)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-200/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-neutral-700">
              {pendingAction.type === 'syncMatches' && (
                <>
                  <p className="leading-relaxed">
                    سيتم إضافة أو تحديث{' '}
                    <span className="font-bold text-[#171717]">
                      {pendingAction.matches.length}
                    </span>{' '}
                    مباراة في تقويم{' '}
                    <span className="font-bold text-[#C8102E]">«{selectedCalendarName}»</span> مع
                    تذكير قبل المباراة بـ{' '}
                    <span className="font-mono font-bold">{reminderMinutes}</span> دقيقة:
                  </p>
                  <ul className="max-h-52 overflow-y-auto divide-y divide-neutral-100 border border-neutral-200 rounded-lg bg-[#FAFAFA] px-3">
                    {pendingAction.matches.map((m) => {
                      const parsed = parseMatchDateTime(m.date, m.time);
                      const isUpdate = sync.syncedByMatchId.has(m.id);
                      return (
                        <li key={m.id} className="py-2.5 text-xs space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#171717]">
                              {m.homeTeam} × {m.awayTeam}
                            </span>
                            <span className="font-semibold text-[#C8102E]">
                              {isUpdate ? 'تحديث' : 'إضافة جديدة'}
                            </span>
                          </div>
                          <div className="text-neutral-500">
                            {m.date} · {m.time} · {m.stadium}
                          </div>
                          {parsed.isApproximate && (
                            <div className="text-amber-700">
                              ملاحظة: التاريخ النصي سيُجدول مبدئياً ليوم {parsed.displayLabel}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {pendingAction.type === 'deleteEvent' && (
                <p className="leading-relaxed">
                  هل أنت متأكد من رغبتك في حذف الحدث{' '}
                  <span className="font-bold text-[#171717]">
                    «{pendingAction.event.summary || 'مباراة النادي'}»
                  </span>{' '}
                  من تقويم <span className="font-bold">{selectedCalendarName}</span>؟ لا يمكن
                  التراجع عن هذا الإجراء.
                </p>
              )}

              {pendingAction.type === 'deleteAllSynced' && (
                <p className="leading-relaxed">
                  سيتم حذف جميع أحداث مباريات النادي المتزامنة (
                  <span className="font-mono font-bold">{pendingAction.events.length}</span> حدث) من
                  تقويم <span className="font-bold">{selectedCalendarName}</span>. لا يمكن التراجع
                  عن هذا الإجراء.
                </p>
              )}

              {pendingAction.type === 'createClubCalendar' && (
                <p className="leading-relaxed">
                  سيتم إنشاء تقويم ثانوي جديد في حسابك على Google باسم{' '}
                  <span className="font-bold text-[#171717]">«مباريات نادي الشباب الأصيلي»</span>{' '}
                  بتوقيت الدار البيضاء (Africa/Casablanca) لفرز مباريات النادي عن مواعيدك الأخرى.
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-[#FAFAFA] border-t border-neutral-200 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isExecuting}
                onClick={() => void confirmPendingAction()}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {isExecuting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>
                  {pendingAction.type === 'deleteEvent' || pendingAction.type === 'deleteAllSynced'
                    ? 'تأكيد الحذف'
                    : 'تأكيد والمتابعة'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
