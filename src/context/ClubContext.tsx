import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import {
  removeMatchFromActiveCalendar,
  syncMatchToActiveCalendar,
} from '../services/googleCalendar';
import {
  AGE_GROUPS,
  COMPETITION_BY_MATCH_AGE_GROUP,
  GALLERY_PHOTOS,
  INITIAL_PERSONALITIES,
  MATCHES,
  NEWS_ARTICLES,
  SQUAD_PLAYERS,
  STANDINGS,
} from '../data/clubData';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaError,
  isTransientConnectionError,
  OperationType,
} from '../firebase';
import {
  AgeGroupInfo,
  AgeGroupPlayer,
  ClubPersonality,
  ContactMessage,
  GalleryPhoto,
  MatchItem,
  MessageStatus,
  NewsArticle,
  Player,
  RegistrationStatus,
  RegistrationTracker,
  SchoolRegistration,
  StandingRow,
} from '../types/club';
import {
  checkSubmissionRateLimit,
  computeRegistrationVerificationHash,
  normalizeAcademyPhone,
  recordSubmissionTimestamp,
  sanitizeCachedValue,
  sanitizeImageUrl,
  sanitizePlainText,
} from '../utils/security';
import { DEFAULT_WATERMARK_LOGO, getEffectiveWatermarkLogoUrl } from '../utils/watermark';

interface ClubStoreData {
  matches: MatchItem[];
  standings: StandingRow[];
  squadPlayers: Player[];
  ageGroups: AgeGroupInfo[];
  newsArticles: NewsArticle[];
  galleryPhotos: GalleryPhoto[];
  personalities: ClubPersonality[];
  watermarkLogoUrl: string;
  registrations: SchoolRegistration[];
  messages: ContactMessage[];
}

const DEFAULT_DATA: ClubStoreData = {
  matches: MATCHES,
  standings: STANDINGS,
  squadPlayers: SQUAD_PLAYERS,
  ageGroups: AGE_GROUPS,
  newsArticles: NEWS_ARTICLES,
  galleryPhotos: GALLERY_PHOTOS,
  personalities: INITIAL_PERSONALITIES,
  watermarkLogoUrl: DEFAULT_WATERMARK_LOGO,
  registrations: [],
  messages: [],
};

const STORAGE_KEY = 'shabab_assilah_club_cache_v3';
const MY_REGISTRATIONS_STORAGE_KEY = 'shabab_assilah_my_registrations_v1';
const SYNC_CHANNEL_NAME = 'shabab_assilah_club_sync_v1';
const TAB_ID = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function loadLocalMyRegistrations(): SchoolRegistration[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MY_REGISTRATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = sanitizeCachedValue(JSON.parse(raw));
    return Array.isArray(parsed) ? (parsed as SchoolRegistration[]).slice(0, 25) : [];
  } catch {
    return [];
  }
}

function saveLocalMyRegistrations(items: SchoolRegistration[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MY_REGISTRATIONS_STORAGE_KEY, JSON.stringify(items.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}

function extractIdTimestamp(id: string): number {
  const match = id.match(/(?:^|-)(\d{10,15})(?:-|$)/);
  return match ? Number(match[1]) : 0;
}

function sortByOrderAndNewest<T extends { id: string; sortOrder?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    if (orderDiff !== 0) return orderDiff;
    const tsDiff = extractIdTimestamp(b.id) - extractIdTimestamp(a.id);
    if (tsDiff !== 0) return tsDiff;
    return b.id.localeCompare(a.id);
  });
}

const LEGACY_COMPETITIONS: Record<string, string> = {
  senior: 'القسم الوطني الثاني هواة',
  u21: 'بطولة عصبة الشمال لأقل من 21 سنة',
  u19: 'البطولة الجهوية للشبان · الشمال',
  u17: 'دوري الفتيان الجهوي · طنجة تطوان',
  u15: 'المهرجانات الجهوية والتكوين القاعدي',
};

function normalizeAgeGroup(group: AgeGroupInfo): AgeGroupInfo {
  const defaultGroup = AGE_GROUPS.find((g) => g.id === group.id);
  const legacyComp = LEGACY_COMPETITIONS[group.id];
  const competition =
    defaultGroup && (!group.competition || group.competition === legacyComp)
      ? defaultGroup.competition
      : group.competition;

  if (group.id === 'u19') {
    return {
      ...group,
      competition,
      ageRange: group.ageRange.includes('مواليد') ? 'أقل من 19 سنة' : group.ageRange,
      summary:
        defaultGroup && group.summary === 'فئة الشبان لتطوير المهارات التنافسية والانضباط التكتيكي.'
          ? defaultGroup.summary
          : group.summary,
      talents: (group.talents || []).map(({ birthYear: _omitBirth, number: _omitNum, ...rest }) => rest),
    };
  }

  if (group.id === 'u15' && defaultGroup) {
    return {
      ...group,
      label: group.label === 'فئة الصغار والبراعم' ? defaultGroup.label : group.label,
      shortLabel: group.shortLabel === 'الصغار والبراعم' ? defaultGroup.shortLabel : group.shortLabel,
      ageRange: group.ageRange === 'مواليد 2011 - 2015' ? defaultGroup.ageRange : group.ageRange,
      coachRole: group.coachRole === 'منسق التكوين القاعدي' ? defaultGroup.coachRole : group.coachRole,
      summary:
        group.summary === 'القاعدة الأساسية لمدرسة النادي لتكوين البراعم والصغار.'
          ? defaultGroup.summary
          : group.summary,
      competition,
    };
  }

  if (defaultGroup && group.competition === legacyComp) {
    return {
      ...group,
      competition,
      summary: defaultGroup.summary,
    };
  }

  return {
    ...group,
    competition,
  };
}

function normalizeAgeGroupsList(groups: Array<AgeGroupInfo & { sortOrder?: number }>): AgeGroupInfo[] {
  const normalizedMap = new Map<string, AgeGroupInfo & { sortOrder?: number }>();
  for (const g of groups) {
    const norm = normalizeAgeGroup(g) as AgeGroupInfo & { sortOrder?: number };
    if (typeof g.sortOrder === 'number') {
      norm.sortOrder = g.sortOrder;
    }
    normalizedMap.set(norm.id, norm);
  }
  for (let i = 0; i < AGE_GROUPS.length; i++) {
    const def = AGE_GROUPS[i];
    if (!normalizedMap.has(def.id)) {
      normalizedMap.set(def.id, { ...def, sortOrder: i });
    }
  }
  const orderIndex = new Map(AGE_GROUPS.map((g, idx) => [g.id, idx]));
  return Array.from(normalizedMap.values()).sort((a, b) => {
    const idxA = orderIndex.get(a.id) ?? (a.sortOrder ?? 99);
    const idxB = orderIndex.get(b.id) ?? (b.sortOrder ?? 99);
    return idxA - idxB;
  });
}

function normalizeSeniorPlayer(player: Player): Player {
  const { number: _omitNum, age: _omitAge, ...rest } = player;
  return rest;
}

function normalizeMatch(match: MatchItem): MatchItem {
  if (match.competition === 'القسم الوطني الثاني هواة') {
    const mapped =
      COMPETITION_BY_MATCH_AGE_GROUP[match.ageGroup || 'الفريق الأول (الكبار)'] || 'القسم الثالث';
    return {
      ...match,
      competition: match.matchType === 'ودية' ? `مباراة ودية · ${mapped}` : mapped,
    };
  }
  return match;
}

function getInitialData(): ClubStoreData {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = sanitizeCachedValue(JSON.parse(raw)) as Partial<ClubStoreData>;
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_DATA,
          ...parsed,
          matches: Array.isArray(parsed.matches)
            ? parsed.matches.map(normalizeMatch)
            : DEFAULT_DATA.matches,
          standings: Array.isArray(parsed.standings)
            ? parsed.standings
            : DEFAULT_DATA.standings,
          squadPlayers: Array.isArray(parsed.squadPlayers)
            ? parsed.squadPlayers.map(normalizeSeniorPlayer)
            : DEFAULT_DATA.squadPlayers,
          ageGroups: Array.isArray(parsed.ageGroups)
            ? normalizeAgeGroupsList(parsed.ageGroups)
            : DEFAULT_DATA.ageGroups,
          newsArticles: Array.isArray(parsed.newsArticles)
            ? parsed.newsArticles
            : DEFAULT_DATA.newsArticles,
          galleryPhotos: Array.isArray(parsed.galleryPhotos)
            ? parsed.galleryPhotos
            : DEFAULT_DATA.galleryPhotos,
          personalities: Array.isArray(parsed.personalities)
            ? parsed.personalities
            : DEFAULT_DATA.personalities,
          watermarkLogoUrl: getEffectiveWatermarkLogoUrl(parsed.watermarkLogoUrl),
          registrations: [],
          messages: [],
        };
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_DATA;
}

function stripLargeDataUrls(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.startsWith('data:image/') && value.length > 4000 ? undefined : value;
  }
  if (Array.isArray(value)) {
    return value.map(stripLargeDataUrls).filter((item) => item !== undefined);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = stripLargeDataUrls(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return value;
}

function buildCatalogPayload(data: ClubStoreData) {
  return {
    matches: data.matches,
    standings: data.standings,
    squadPlayers: data.squadPlayers,
    ageGroups: data.ageGroups,
    newsArticles: data.newsArticles,
    galleryPhotos: data.galleryPhotos,
    personalities: data.personalities,
    watermarkLogoUrl: data.watermarkLogoUrl,
  };
}

function persistCachePayload(
  toSave: ReturnType<typeof buildCatalogPayload>,
  serializedJson: string,
  broadcast = true
) {
  if (typeof window === 'undefined') return;

  if (broadcast && typeof BroadcastChannel !== 'undefined') {
    try {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.postMessage({ sender: TAB_ID, payload: toSave, timestamp: Date.now() });
      channel.close();
    } catch {
      // ignore broadcast errors
    }
  }

  try {
    localStorage.setItem(STORAGE_KEY, serializedJson);
  } catch {
    try {
      const compact = stripLargeDataUrls(toSave) as Record<string, unknown>;
      compact.__compactFallback = true;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore if storage is completely full or disabled
    }
  }
}

interface ClubContextValue extends ClubStoreData {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  authError: string | null;
  quotaExceeded: boolean;
  isRealtimeSyncing: boolean;
  isRefreshing: boolean;
  lastSyncTimestamp: number | null;
  refreshClubData: (forceReconnect?: boolean) => Promise<boolean>;
  signInAdmin: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  addMatch: (match: Omit<MatchItem, 'id' | 'events'>) => Promise<void>;
  updateMatch: (id: string, matchUpdates: Partial<MatchItem>) => Promise<void>;
  updateMatchScore: (id: string, homeScore: number, awayScore: number) => Promise<void>;
  deleteMatch: (id: string) => Promise<void>;
  updateStandingPoints: (team: string, deltaPoints: number) => Promise<void>;
  updateStandingRow: (team: string, updates: Partial<StandingRow>) => Promise<void>;
  addSeniorPlayer: (player: Omit<Player, 'id'>) => Promise<void>;
  updateSeniorPlayer: (id: string, playerUpdates: Partial<Player>) => Promise<void>;
  incrementSeniorPlayerGoal: (id: string) => Promise<void>;
  deleteSeniorPlayer: (id: string) => Promise<void>;
  addYouthTalent: (groupId: string, talent: AgeGroupPlayer) => Promise<void>;
  updateYouthTalent: (groupId: string, oldName: string, updatedTalent: AgeGroupPlayer) => Promise<void>;
  deleteYouthTalent: (groupId: string, name: string, number?: number) => Promise<void>;
  addNewsArticle: (article: Omit<NewsArticle, 'id'>) => Promise<void>;
  updateNewsArticle: (id: string, articleUpdates: Partial<NewsArticle>) => Promise<void>;
  toggleNewsFeatured: (id: string) => Promise<void>;
  deleteNewsArticle: (id: string) => Promise<void>;
  addGalleryPhoto: (photo: Omit<GalleryPhoto, 'id'>) => Promise<void>;
  addGalleryPhotosBatch: (photos: Array<Omit<GalleryPhoto, 'id'>>) => Promise<void>;
  updateGalleryPhoto: (id: string, photoUpdates: Partial<GalleryPhoto>) => Promise<void>;
  deleteGalleryPhoto: (id: string) => Promise<void>;
  clearGalleryPhotos: () => Promise<void>;
  addPersonality: (personality: Omit<ClubPersonality, 'id'>) => Promise<void>;
  updatePersonality: (id: string, updates: Partial<ClubPersonality>) => Promise<void>;
  deletePersonality: (id: string) => Promise<void>;
  updateWatermarkLogo: (logoUrl: string | null) => Promise<void>;
  myRegistrations: SchoolRegistration[];
  signInApplicant: () => Promise<void>;
  signOutApplicant: () => Promise<void>;
  addRegistration: (
    reg: Omit<SchoolRegistration, 'id' | 'referenceCode' | 'submittedAt' | 'status'>
  ) => Promise<string>;
  updateRegistrationStatus: (
    id: string,
    status: RegistrationStatus,
    details?: { trialDate?: string; adminNote?: string }
  ) => Promise<void>;
  deleteRegistration: (id: string) => Promise<void>;
  lookupRegistrationTracker: (
    referenceCode: string,
    phone: string
  ) => Promise<RegistrationTracker | null>;
  refreshMyRegistrationStatuses: () => Promise<void>;
  addContactMessage: (
    msg: Omit<ContactMessage, 'id' | 'referenceCode' | 'submittedAt' | 'status'>
  ) => Promise<string>;
  updateMessageStatus: (id: string, status: MessageStatus) => Promise<void>;
  deleteContactMessage: (id: string) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const ClubContext = createContext<ClubContextValue | null>(null);

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeNewsArticle(article: NewsArticle): NewsArticle {
  const safeId = article.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || `n-${Date.now()}`;
  const rawTitle = (article.title || '').trim();
  const title = (rawTitle.length >= 3 ? rawTitle : 'خبر النادي الرسمي').slice(0, 200);
  const category = (article.category || 'أخبار النادي').trim().slice(0, 80) || 'أخبار النادي';
  const date = (article.date || '07 ديسمبر 2026').trim().slice(0, 60) || '07 ديسمبر 2026';
  const readTime = (article.readTime || 'دقيقتان قراءة').trim().slice(0, 60) || 'دقيقتان قراءة';

  const rawParagraphs = Array.isArray(article.body)
    ? article.body.flatMap((p) => String(p || '').split(/\n+/)).map((s) => s.trim()).filter(Boolean)
    : [];
  const chunkedBody: string[] = [];
  for (const para of rawParagraphs) {
    if (para.length <= 1900) {
      chunkedBody.push(para);
    } else {
      for (let i = 0; i < para.length; i += 1900) {
        chunkedBody.push(para.slice(i, i + 1900));
      }
    }
    if (chunkedBody.length >= 30) break;
  }

  const rawExcerpt = (article.excerpt || '').trim();
  if (chunkedBody.length === 0) {
    chunkedBody.push((rawExcerpt || title).slice(0, 1900));
  }
  const safeBody = chunkedBody.slice(0, 30);

  const excerptBase = rawExcerpt || safeBody[0] || title;
  const excerpt =
    excerptBase.length > 490
      ? `${excerptBase.slice(0, 487)}...`
      : excerptBase.length < 3
        ? title.slice(0, 490)
        : excerptBase;

  const MAX_SINGLE_IMAGE_CHARS = 480000;
  const MAX_TOTAL_IMAGES_BYTES = 780000;
  const validImages: string[] = [];
  let runningBytes = 0;
  if (Array.isArray(article.images)) {
    for (const img of article.images) {
      const safeImg = sanitizeImageUrl(img);
      if (!safeImg || safeImg.length > MAX_SINGLE_IMAGE_CHARS) continue;
      if (validImages.includes(safeImg)) continue;
      if (runningBytes + safeImg.length > MAX_TOTAL_IMAGES_BYTES && validImages.length > 0) break;
      validImages.push(safeImg);
      runningBytes += safeImg.length;
      if (validImages.length >= 10) break;
    }
  }

  const safePrimary = sanitizeImageUrl(article.image);
  const primaryImage =
    safePrimary && safePrimary.length <= MAX_SINGLE_IMAGE_CHARS
      ? safePrimary
      : validImages[0] || undefined;

  return {
    ...article,
    id: safeId,
    category,
    date,
    readTime,
    title,
    excerpt,
    body: safeBody,
    image: primaryImage,
    images: validImages.length > 0 ? validImages : undefined,
    featured: Boolean(article.featured),
  };
}

export function ClubProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<ClubStoreData>(() => getInitialData());
  const [myRegistrations, setMyRegistrations] = useState<SchoolRegistration[]>(() =>
    loadLocalMyRegistrations()
  );
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [syncGeneration, setSyncGeneration] = useState(0);
  const [lastSyncTimestamp, setLastSyncTimestamp] = useState<number | null>(Date.now());

  const isRefreshingRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const lastAutoSyncRef = useRef(0);
  const hiddenAtRef = useRef<number | null>(null);
  const suppressNextBroadcastRef = useRef(false);
  const lastCatalogJsonRef = useRef<string | null>(null);
  const refreshClubDataRef = useRef<(forceReconnect?: boolean) => Promise<boolean>>(
    async () => false
  );

  // Persist catalog updates to localStorage and broadcast across tabs outside state updaters
  useEffect(() => {
    const payload = buildCatalogPayload(data);
    const serialized = JSON.stringify(payload);
    if (lastCatalogJsonRef.current === null) {
      lastCatalogJsonRef.current = serialized;
      return;
    }
    if (serialized === lastCatalogJsonRef.current) {
      suppressNextBroadcastRef.current = false;
      return;
    }
    lastCatalogJsonRef.current = serialized;
    const shouldBroadcast = !suppressNextBroadcastRef.current;
    suppressNextBroadcastRef.current = false;
    persistCachePayload(payload, serialized, shouldBroadcast);
  }, [
    data.matches,
    data.standings,
    data.squadPlayers,
    data.ageGroups,
    data.newsArticles,
    data.galleryPhotos,
    data.personalities,
    data.watermarkLogoUrl,
  ]);

  const scheduleListenerReconnect = (error: unknown) => {
    if (isQuotaError(error)) {
      setQuotaExceeded(true);
      return;
    }
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code).toLowerCase()
        : '';
    if (code.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
      return;
    }
    if (typeof window === 'undefined' || reconnectTimerRef.current !== null) return;
    const attempt = reconnectAttemptsRef.current;
    reconnectAttemptsRef.current = Math.min(attempt + 1, 6);
    const delayMs = Math.min(30000, 1500 * 2 ** attempt);
    reconnectTimerRef.current = window.setTimeout(() => {
      reconnectTimerRef.current = null;
      setSyncGeneration((g) => g + 1);
    }, delayMs);
  };

  const handleFirestoreMutationError = (
    error: unknown,
    operationType: OperationType,
    path: string
  ): never => {
    if (isQuotaError(error)) {
      setQuotaExceeded(true);
      throw new Error('تم بلوغ الحد اليومي لقاعدة البيانات، تعذرت المزامنة السحابية حالياً.');
    }
    if (isTransientConnectionError(error)) {
      scheduleListenerReconnect(error);
      throw new Error('تعذر الاتصال بالخادم حالياً، يرجى التحقق من الإنترنت والمحاولة مرة أخرى.');
    }
    handleFirestoreError(error, operationType, path);
  };

  const standingDocIdsRef = useRef<Record<string, string>>({});

  // Instant cross-tab, storage, focus, visibility, and online auto-synchronization
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applySyncedCatalog = (rawPartial: Partial<ClubStoreData>, ts?: number) => {
      const partial = sanitizeCachedValue(rawPartial);
      if (!partial || typeof partial !== 'object') return;
      suppressNextBroadcastRef.current = true;
      setData((prev) => ({
        ...prev,
        matches: Array.isArray(partial.matches) ? partial.matches.map(normalizeMatch) : prev.matches,
        standings: Array.isArray(partial.standings) ? partial.standings : prev.standings,
        squadPlayers: Array.isArray(partial.squadPlayers)
          ? partial.squadPlayers.map(normalizeSeniorPlayer)
          : prev.squadPlayers,
        ageGroups: Array.isArray(partial.ageGroups)
          ? normalizeAgeGroupsList(partial.ageGroups)
          : prev.ageGroups,
        newsArticles: Array.isArray(partial.newsArticles) ? partial.newsArticles : prev.newsArticles,
        galleryPhotos: Array.isArray(partial.galleryPhotos) ? partial.galleryPhotos : prev.galleryPhotos,
        personalities: Array.isArray(partial.personalities) ? partial.personalities : prev.personalities,
        watermarkLogoUrl:
          typeof partial.watermarkLogoUrl === 'string'
            ? getEffectiveWatermarkLogoUrl(partial.watermarkLogoUrl)
            : prev.watermarkLogoUrl,
      }));
      setLastSyncTimestamp(ts || Date.now());
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = (event) => {
          const msg = event.data as {
            sender?: string;
            payload?: Partial<ClubStoreData>;
            timestamp?: number;
          };
          if (!msg || msg.sender === TAB_ID || !msg.payload) return;
          applySyncedCatalog(msg.payload, msg.timestamp);
        };
      } catch {
        channel = null;
      }
    }

    const triggerBackgroundSync = (forceReconnect = false, bypassThrottle = false) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const now = Date.now();
      if (!forceReconnect && !bypassThrottle && now - lastAutoSyncRef.current < 6000) return;
      lastAutoSyncRef.current = now;
      void refreshClubDataRef.current(forceReconnect);
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as Partial<ClubStoreData> & {
          __compactFallback?: boolean;
        };
        if (parsed.__compactFallback) {
          triggerBackgroundSync(false, true);
          return;
        }
        applySyncedCatalog(parsed);
      } catch {
        // ignore invalid storage payload
      }
    };

    const onOnline = () => {
      setIsOnline(true);
      triggerBackgroundSync(true, true);
    };

    const onOffline = () => {
      setIsOnline(false);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }
      if (document.visibilityState === 'visible') {
        const hiddenDuration =
          hiddenAtRef.current !== null ? Date.now() - hiddenAtRef.current : 0;
        hiddenAtRef.current = null;
        const shouldReconnect = hiddenDuration >= 20000;
        triggerBackgroundSync(shouldReconnect, shouldReconnect);
      }
    };

    const onFocus = () => {
      triggerBackgroundSync(false, false);
    };

    const onHashChange = () => {
      triggerBackgroundSync(false, false);
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);
    window.addEventListener('hashchange', onHashChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      if (channel) channel.close();
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('hashchange', onHashChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Subscribe to live real-time Firestore listeners for public club catalog (with auto-recovery)
  useEffect(() => {
    const onServerSnapshot = (fromCache: boolean) => {
      if (!fromCache) {
        reconnectAttemptsRef.current = 0;
        setQuotaExceeded(false);
      }
      setLastSyncTimestamp(Date.now());
    };

    // 1. Matches real-time listener
    const unsubMatches = onSnapshot(
      query(collection(db, 'matches'), orderBy(documentId(), 'desc'), limit(40)),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const loaded = !snapshot.empty
          ? sortByOrderAndNewest(
              snapshot.docs.map((d) =>
                normalizeMatch(d.data() as MatchItem) as MatchItem & { sortOrder?: number }
              )
            )
          : DEFAULT_DATA.matches;
        setData((prev) => ({ ...prev, matches: loaded }));
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    // 2. Standings real-time listener
    const unsubStandings = onSnapshot(
      query(collection(db, 'standings'), limit(20)),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        if (!snapshot.empty) {
          const map: Record<string, string> = {};
          const loaded = snapshot.docs
            .map((d) => {
              const row = d.data() as StandingRow;
              map[row.team] = d.id;
              return row;
            })
            .sort((a, b) => a.rank - b.rank);
          standingDocIdsRef.current = map;
          setData((prev) => ({ ...prev, standings: loaded }));
        } else {
          setData((prev) => ({ ...prev, standings: DEFAULT_DATA.standings }));
        }
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    // 3. Players real-time listener
    const unsubPlayers = onSnapshot(
      query(collection(db, 'players'), limit(60)),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const loaded = !snapshot.empty
          ? snapshot.docs
              .map((d) => normalizeSeniorPlayer(d.data() as Player))
              .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
          : DEFAULT_DATA.squadPlayers;
        setData((prev) => ({ ...prev, squadPlayers: loaded }));
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    // 4. Age Groups real-time listener
    const unsubAgeGroups = onSnapshot(
      query(collection(db, 'ageGroups'), limit(10)),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const loaded = !snapshot.empty
          ? normalizeAgeGroupsList(
              snapshot.docs.map((d) => d.data() as AgeGroupInfo & { sortOrder?: number })
            )
          : DEFAULT_DATA.ageGroups;
        setData((prev) => ({ ...prev, ageGroups: loaded }));
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    // 5. News Articles real-time listener
    const unsubNews = onSnapshot(
      query(collection(db, 'news'), orderBy(documentId(), 'desc'), limit(40)),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const loaded = !snapshot.empty
          ? sortByOrderAndNewest(
              snapshot.docs.map((d) => d.data() as NewsArticle & { sortOrder?: number })
            )
          : DEFAULT_DATA.newsArticles;
        setData((prev) => ({ ...prev, newsArticles: loaded }));
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    // 6. Gallery Photos real-time listener
    const unsubGallery = onSnapshot(
      query(collection(db, 'gallery'), orderBy(documentId(), 'desc'), limit(50)),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const loaded = !snapshot.empty
          ? sortByOrderAndNewest(
              snapshot.docs.map((d) => d.data() as GalleryPhoto & { sortOrder?: number })
            )
          : [];
        setData((prev) => ({ ...prev, galleryPhotos: loaded }));
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    // 7. Team Personalities real-time listener
    const unsubPersonalities = onSnapshot(
      query(collection(db, 'personalities'), orderBy(documentId(), 'desc'), limit(50)),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const loaded = !snapshot.empty
          ? sortByOrderAndNewest(
              snapshot.docs.map((d) => d.data() as ClubPersonality & { sortOrder?: number })
            )
          : [];
        setData((prev) => ({ ...prev, personalities: loaded }));
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    // 8. Custom watermark logo setting listener
    const unsubWatermark = onSnapshot(
      doc(db, 'settings', 'watermark'),
      (snapshot) => {
        if (!snapshot.exists() && snapshot.metadata.fromCache) return;
        const logoUrl = snapshot.exists()
          ? getEffectiveWatermarkLogoUrl((snapshot.data() as { logoUrl?: string })?.logoUrl)
          : DEFAULT_WATERMARK_LOGO;
        setData((prev) => ({ ...prev, watermarkLogoUrl: logoUrl }));
        onServerSnapshot(snapshot.metadata.fromCache);
      },
      scheduleListenerReconnect
    );

    return () => {
      unsubMatches();
      unsubStandings();
      unsubPlayers();
      unsubAgeGroups();
      unsubNews();
      unsubGallery();
      unsubPersonalities();
      unsubWatermark();
    };
  }, [syncGeneration]);

  // Track Firebase Authentication & Admin verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthError(null);

      if (!currentUser) {
        setIsAdmin(false);
        setData((prev) => ({ ...prev, registrations: [], messages: [] }));
        setAuthReady(true);
        return;
      }

      if (!currentUser.emailVerified) {
        setIsAdmin(false);
        setAuthError('يرجى التحقق من بريدك الإلكتروني أولاً.');
        setAuthReady(true);
        return;
      }

      let verifiedAdmin = currentUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      if (!verifiedAdmin) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
          verifiedAdmin = adminDoc.exists();
        } catch {
          verifiedAdmin = false;
        }
      }

      setIsAdmin(verifiedAdmin);
      setAuthReady(true);
    });

    return unsubscribe;
  }, []);

  // Sync applicant's own registrations across devices when signed in with Google
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || quotaExceeded) return;

    const myRegsQuery = query(
      collection(db, 'registrations'),
      where('applicantUid', '==', user.uid),
      limit(25)
    );

    const unsubscribe = onSnapshot(
      myRegsQuery,
      (snapshot) => {
        const remoteRegs = snapshot.docs.map((d) => d.data() as SchoolRegistration);
        setMyRegistrations((prev) => {
          const byId = new Map<string, SchoolRegistration>();
          for (const item of prev) {
            byId.set(item.id, item);
          }
          for (const remote of remoteRegs) {
            byId.set(remote.id, remote);
          }
          const merged = Array.from(byId.values())
            .sort((a, b) => extractIdTimestamp(b.id) - extractIdTimestamp(a.id))
            .slice(0, 25);
          saveLocalMyRegistrations(merged);
          return merged;
        });
      },
      (error) => {
        if (isQuotaError(error)) {
          setQuotaExceeded(true);
        }
      }
    );

    return unsubscribe;
  }, [authReady, user, quotaExceeded, syncGeneration]);

  // Subscribe to live real-time listeners for private admin collections
  useEffect(() => {
    if (!authReady || !isAdmin || quotaExceeded) return;

    const unsubRegs = onSnapshot(
      query(collection(db, 'registrations'), orderBy('createdAt', 'desc'), limit(25)),
      (snapshot) => {
        setData((prev) => ({
          ...prev,
          registrations: snapshot.docs.map((d) => d.data() as SchoolRegistration),
        }));
        setLastSyncTimestamp(Date.now());
      },
      (error) => {
        if (isQuotaError(error)) {
          setQuotaExceeded(true);
          return;
        }
        if (isTransientConnectionError(error)) {
          scheduleListenerReconnect(error);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'registrations');
      }
    );

    const unsubMsgs = onSnapshot(
      query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(25)),
      (snapshot) => {
        setData((prev) => ({
          ...prev,
          messages: snapshot.docs.map((d) => d.data() as ContactMessage),
        }));
        setLastSyncTimestamp(Date.now());
      },
      (error) => {
        if (isQuotaError(error)) {
          setQuotaExceeded(true);
          return;
        }
        if (isTransientConnectionError(error)) {
          scheduleListenerReconnect(error);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'messages');
      }
    );

    return () => {
      unsubRegs();
      unsubMsgs();
    };
  }, [authReady, isAdmin, quotaExceeded, syncGeneration]);

  const signInAdmin = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('تعذر إتمام تسجيل الدخول. يرجى المحاولة مرة أخرى.');
      }
    }
  };

  const signOutAdmin = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const signInApplicant = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        throw new Error('تعذر تسجيل الدخول بحساب Google. يرجى المحاولة مرة أخرى.');
      }
    }
  };

  const signOutApplicant = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const requireAdmin = () => {
    if (!isAdmin) {
      throw new Error('صلاحيات الأدمين مطلوبة لتنفيذ هذا الإجراء.');
    }
  };

  const addMatch = async (match: Omit<MatchItem, 'id' | 'events'>) => {
    requireAdmin();
    const newMatch: MatchItem = {
      ...match,
      id: `m-${Date.now()}`,
      events: [],
    };
    const previousMatches = data.matches;
    setData((prev) => ({ ...prev, matches: [newMatch, ...prev.matches] }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'matches', newMatch.id), stripUndefined({ ...newMatch, sortOrder: 0 }));
      void syncMatchToActiveCalendar(newMatch, false);
    } catch (error) {
      setData((prev) => ({ ...prev, matches: previousMatches }));
      handleFirestoreMutationError(error, OperationType.CREATE, `matches/${newMatch.id}`);
    }
  };

  const updateMatch = async (id: string, matchUpdates: Partial<MatchItem>) => {
    requireAdmin();
    const target = data.matches.find((m) => m.id === id);
    if (!target) return;
    const updated: MatchItem = { ...target, ...matchUpdates };
    const previousMatches = data.matches;
    setData((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => (m.id === id ? updated : m)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'matches', id), stripUndefined({ ...updated }));
      void syncMatchToActiveCalendar(updated, true);
    } catch (error) {
      setData((prev) => ({ ...prev, matches: previousMatches }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `matches/${id}`);
    }
  };

  const updateMatchScore = async (id: string, homeScore: number, awayScore: number) => {
    requireAdmin();
    const target = data.matches.find((m) => m.id === id);
    if (!target) return;
    const updated: MatchItem = { ...target, homeScore, awayScore, status: 'finished' };
    const previousMatches = data.matches;
    setData((prev) => ({
      ...prev,
      matches: prev.matches.map((m) => (m.id === id ? updated : m)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'matches', id), stripUndefined({ ...updated }));
      void syncMatchToActiveCalendar(updated, true);
    } catch (error) {
      setData((prev) => ({ ...prev, matches: previousMatches }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `matches/${id}`);
    }
  };

  const deleteMatch = async (id: string) => {
    requireAdmin();
    const previousMatches = data.matches;
    setData((prev) => ({
      ...prev,
      matches: prev.matches.filter((m) => m.id !== id),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await deleteDoc(doc(db, 'matches', id));
      void removeMatchFromActiveCalendar(id);
    } catch (error) {
      setData((prev) => ({ ...prev, matches: previousMatches }));
      handleFirestoreMutationError(error, OperationType.DELETE, `matches/${id}`);
    }
  };

  const updateStandingPoints = async (team: string, deltaPoints: number) => {
    requireAdmin();
    const previousStandings = data.standings;
    const updated = data.standings
      .map((row) =>
        row.team === team ? { ...row, points: Math.max(0, row.points + deltaPoints) } : row
      )
      .sort((a, b) => b.points - a.points)
      .map((row, idx) => ({ ...row, rank: idx + 1 }));

    setData((prev) => ({ ...prev, standings: updated }));
    setLastSyncTimestamp(Date.now());

    try {
      const batch = writeBatch(db);
      updated.forEach((row, idx) => {
        const docId = standingDocIdsRef.current[row.team] || `st_${idx + 1}`;
        standingDocIdsRef.current[row.team] = docId;
        batch.set(doc(db, 'standings', docId), stripUndefined({ ...row }));
      });
      await batch.commit();
    } catch (error) {
      setData((prev) => ({ ...prev, standings: previousStandings }));
      handleFirestoreMutationError(error, OperationType.WRITE, 'standings');
    }
  };

  const updateStandingRow = async (team: string, updates: Partial<StandingRow>) => {
    requireAdmin();
    const previousStandings = data.standings;
    const updated = data.standings
      .map((row) => (row.team === team ? { ...row, ...updates } : row))
      .sort((a, b) => b.points - a.points)
      .map((row, idx) => ({ ...row, rank: idx + 1 }));

    setData((prev) => ({ ...prev, standings: updated }));
    setLastSyncTimestamp(Date.now());

    try {
      const batch = writeBatch(db);
      updated.forEach((row, idx) => {
        const docId = standingDocIdsRef.current[row.team] || `st_${idx + 1}`;
        standingDocIdsRef.current[row.team] = docId;
        batch.set(doc(db, 'standings', docId), stripUndefined({ ...row }));
      });
      await batch.commit();
    } catch (error) {
      setData((prev) => ({ ...prev, standings: previousStandings }));
      handleFirestoreMutationError(error, OperationType.WRITE, 'standings');
    }
  };

  const sanitizePortraitValue = (portrait: unknown, maxLen: number): string | undefined => {
    const safe = sanitizeImageUrl(portrait);
    if (!safe || safe.length > maxLen) return undefined;
    return safe;
  };

  const clampPlayerStat = (value: unknown): number => {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(500, Math.floor(n)));
  };

  const addSeniorPlayer = async (player: Omit<Player, 'id'>) => {
    requireAdmin();
    const cleanPortrait = sanitizePortraitValue(player.portrait, 140000);
    const basePlayer = normalizeSeniorPlayer({
      ...player,
      appearances: clampPlayerStat(player.appearances),
      goals: clampPlayerStat(player.goals),
      assists: clampPlayerStat(player.assists),
      id: `p-${Date.now()}`,
    });
    const newPlayer: Player = cleanPortrait
      ? { ...basePlayer, portrait: cleanPortrait }
      : basePlayer;
    if (!cleanPortrait) delete newPlayer.portrait;
    const previousPlayers = data.squadPlayers;
    setData((prev) => ({
      ...prev,
      squadPlayers: [...prev.squadPlayers, newPlayer],
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'players', newPlayer.id), stripUndefined({ ...newPlayer }));
    } catch (error) {
      setData((prev) => ({ ...prev, squadPlayers: previousPlayers }));
      handleFirestoreMutationError(error, OperationType.CREATE, `players/${newPlayer.id}`);
    }
  };

  const updateSeniorPlayer = async (id: string, playerUpdates: Partial<Player>) => {
    requireAdmin();
    const target = data.squadPlayers.find((p) => p.id === id);
    if (!target) return;
    const merged: Player = normalizeSeniorPlayer({
      ...target,
      ...playerUpdates,
      appearances: clampPlayerStat(
        'appearances' in playerUpdates ? playerUpdates.appearances : target.appearances
      ),
      goals: clampPlayerStat('goals' in playerUpdates ? playerUpdates.goals : target.goals),
      assists: clampPlayerStat('assists' in playerUpdates ? playerUpdates.assists : target.assists),
    });
    if ('portrait' in playerUpdates) {
      const cleanPortrait = sanitizePortraitValue(playerUpdates.portrait, 140000);
      if (cleanPortrait) {
        merged.portrait = cleanPortrait;
      } else {
        delete merged.portrait;
      }
    }
    const previousPlayers = data.squadPlayers;
    setData((prev) => ({
      ...prev,
      squadPlayers: prev.squadPlayers.map((p) => (p.id === id ? merged : p)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'players', id), stripUndefined({ ...merged }));
    } catch (error) {
      setData((prev) => ({ ...prev, squadPlayers: previousPlayers }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `players/${id}`);
    }
  };

  const incrementSeniorPlayerGoal = async (id: string) => {
    requireAdmin();
    const target = data.squadPlayers.find((p) => p.id === id);
    if (!target) return;
    const updated: Player = { ...target, goals: clampPlayerStat((target.goals || 0) + 1) };
    const previousPlayers = data.squadPlayers;
    setData((prev) => ({
      ...prev,
      squadPlayers: prev.squadPlayers.map((p) => (p.id === id ? updated : p)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'players', id), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({ ...prev, squadPlayers: previousPlayers }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `players/${id}`);
    }
  };

  const deleteSeniorPlayer = async (id: string) => {
    requireAdmin();
    const previousPlayers = data.squadPlayers;
    setData((prev) => ({
      ...prev,
      squadPlayers: prev.squadPlayers.filter((p) => p.id !== id),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await deleteDoc(doc(db, 'players', id));
    } catch (error) {
      setData((prev) => ({ ...prev, squadPlayers: previousPlayers }));
      handleFirestoreMutationError(error, OperationType.DELETE, `players/${id}`);
    }
  };

  const sanitizeTalent = (groupId: string, talent: AgeGroupPlayer): AgeGroupPlayer => {
    const cleanPortrait = sanitizePortraitValue(talent.portrait, 25000);
    const normalizedStats = {
      ...talent,
      appearances: clampPlayerStat(talent.appearances),
      goals: clampPlayerStat(talent.goals),
    };
    const base =
      groupId === 'u19'
        ? (({ birthYear: _omitBirth, number: _omitNum, portrait: _omitPortrait, ...rest }) => rest)(
            normalizedStats
          )
        : (({ portrait: _omitPortrait, ...rest }) => rest)(normalizedStats);
    const withPortrait: AgeGroupPlayer = cleanPortrait ? { ...base, portrait: cleanPortrait } : base;
    return stripUndefined(withPortrait as unknown as Record<string, unknown>) as unknown as AgeGroupPlayer;
  };

  const addYouthTalent = async (groupId: string, talent: AgeGroupPlayer) => {
    requireAdmin();
    const target = data.ageGroups.find((g) => g.id === groupId);
    if (!target) return;
    const cleanTalent = sanitizeTalent(groupId, talent);
    const updated: AgeGroupInfo = normalizeAgeGroup({
      ...target,
      talents: [...target.talents, cleanTalent],
    });
    const previousGroups = data.ageGroups;
    setData((prev) => ({
      ...prev,
      ageGroups: prev.ageGroups.map((g) => (g.id === groupId ? updated : g)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'ageGroups', groupId), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({ ...prev, ageGroups: previousGroups }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `ageGroups/${groupId}`);
    }
  };

  const updateYouthTalent = async (
    groupId: string,
    oldName: string,
    updatedTalent: AgeGroupPlayer
  ) => {
    requireAdmin();
    const target = data.ageGroups.find((g) => g.id === groupId);
    if (!target) return;
    const cleanTalent = sanitizeTalent(groupId, updatedTalent);
    const updated: AgeGroupInfo = normalizeAgeGroup({
      ...target,
      talents: target.talents.map((t) => (t.name === oldName ? cleanTalent : t)),
    });
    const previousGroups = data.ageGroups;
    setData((prev) => ({
      ...prev,
      ageGroups: prev.ageGroups.map((g) => (g.id === groupId ? updated : g)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'ageGroups', groupId), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({ ...prev, ageGroups: previousGroups }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `ageGroups/${groupId}`);
    }
  };

  const deleteYouthTalent = async (groupId: string, name: string, number?: number) => {
    requireAdmin();
    const target = data.ageGroups.find((g) => g.id === groupId);
    if (!target) return;
    const updated: AgeGroupInfo = normalizeAgeGroup({
      ...target,
      talents: target.talents.filter((t) =>
        groupId === 'u19' || number === undefined
          ? t.name !== name
          : !(t.name === name && t.number === number)
      ),
    });
    const previousGroups = data.ageGroups;
    setData((prev) => ({
      ...prev,
      ageGroups: prev.ageGroups.map((g) => (g.id === groupId ? updated : g)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'ageGroups', groupId), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({ ...prev, ageGroups: previousGroups }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `ageGroups/${groupId}`);
    }
  };

  const addNewsArticle = async (article: Omit<NewsArticle, 'id'>) => {
    requireAdmin();
    const newArticle = sanitizeNewsArticle({ ...article, id: `n-${Date.now()}` });
    setData((prev) => ({
      ...prev,
      newsArticles: [newArticle, ...prev.newsArticles],
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'news', newArticle.id), stripUndefined({ ...newArticle, sortOrder: 0 }));
    } catch (error) {
      setData((prev) => ({
        ...prev,
        newsArticles: prev.newsArticles.filter((a) => a.id !== newArticle.id),
      }));
      handleFirestoreMutationError(error, OperationType.CREATE, `news/${newArticle.id}`);
    }
  };

  const updateNewsArticle = async (id: string, articleUpdates: Partial<NewsArticle>) => {
    requireAdmin();
    const target = data.newsArticles.find((a) => a.id === id);
    if (!target) return;
    const updated = sanitizeNewsArticle({ ...target, ...articleUpdates });
    const previousNews = data.newsArticles;
    setData((prev) => ({
      ...prev,
      newsArticles: prev.newsArticles.map((a) => (a.id === id ? updated : a)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'news', id), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({ ...prev, newsArticles: previousNews }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `news/${id}`);
    }
  };

  const toggleNewsFeatured = async (id: string) => {
    requireAdmin();
    const target = data.newsArticles.find((a) => a.id === id);
    if (!target) return;
    const updated = sanitizeNewsArticle({ ...target, featured: !target.featured });
    setData((prev) => ({
      ...prev,
      newsArticles: prev.newsArticles.map((a) => (a.id === id ? updated : a)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'news', id), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({
        ...prev,
        newsArticles: prev.newsArticles.map((a) => (a.id === id ? target : a)),
      }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `news/${id}`);
    }
  };

  const deleteNewsArticle = async (id: string) => {
    requireAdmin();
    const previousNews = data.newsArticles;
    setData((prev) => ({
      ...prev,
      newsArticles: prev.newsArticles.filter((a) => a.id !== id),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await deleteDoc(doc(db, 'news', id));
    } catch (error) {
      setData((prev) => ({ ...prev, newsArticles: previousNews }));
      handleFirestoreMutationError(error, OperationType.DELETE, `news/${id}`);
    }
  };

  const sanitizeGalleryPhotoInput = (photo: Omit<GalleryPhoto, 'id'>, id: string): GalleryPhoto => {
    const safeImg = sanitizeImageUrl(photo.image);
    if (!safeImg || safeImg.length > 480000) {
      throw new Error('رابط أو صيغة الصورة غير صالحة أو تتجاوز الحد المسموح.');
    }
    const cleanTitle = sanitizePlainText(photo.title, 200);
    return {
      id,
      title: cleanTitle.length >= 2 ? cleanTitle : 'لقطة النادي',
      category: photo.category,
      date: sanitizePlainText(photo.date, 60) || '2026',
      location: sanitizePlainText(photo.location, 120) || 'الملعب البلدي لأصيلة',
      image: safeImg,
      description: sanitizePlainText(photo.description, 1000, true),
      tags: Array.isArray(photo.tags)
        ? photo.tags
            .map((t) => sanitizePlainText(t, 60))
            .filter(Boolean)
            .slice(0, 20)
        : ['الشباب الأصيلي'],
    };
  };

  const addGalleryPhoto = async (photo: Omit<GalleryPhoto, 'id'>) => {
    requireAdmin();
    const newPhoto = sanitizeGalleryPhotoInput(photo, `gal-${Date.now()}`);
    const previousGallery = data.galleryPhotos;
    setData((prev) => ({ ...prev, galleryPhotos: [newPhoto, ...prev.galleryPhotos] }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'gallery', newPhoto.id), stripUndefined({ ...newPhoto, sortOrder: 0 }));
    } catch (error) {
      setData((prev) => ({ ...prev, galleryPhotos: previousGallery }));
      handleFirestoreMutationError(error, OperationType.CREATE, `gallery/${newPhoto.id}`);
    }
  };

  const addGalleryPhotosBatch = async (photos: Array<Omit<GalleryPhoto, 'id'>>) => {
    requireAdmin();
    if (!photos.length) return;
    const baseTime = Date.now();
    const newPhotos: GalleryPhoto[] = photos.map((p, idx) =>
      sanitizeGalleryPhotoInput(p, `gal-${baseTime}-${idx}-${Math.floor(Math.random() * 1000)}`)
    );

    const previousGallery = data.galleryPhotos;
    setData((prev) => ({ ...prev, galleryPhotos: [...newPhotos, ...prev.galleryPhotos] }));
    setLastSyncTimestamp(Date.now());

    try {
      const CHUNK_SIZE = 2;
      for (let i = 0; i < newPhotos.length; i += CHUNK_SIZE) {
        const chunk = newPhotos.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach((photo, idx) => {
          batch.set(doc(db, 'gallery', photo.id), stripUndefined({ ...photo, sortOrder: i + idx }));
        });
        await batch.commit();
      }
    } catch (error) {
      setData((prev) => ({ ...prev, galleryPhotos: previousGallery }));
      handleFirestoreMutationError(error, OperationType.WRITE, 'gallery');
    }
  };

  const updateGalleryPhoto = async (id: string, photoUpdates: Partial<GalleryPhoto>) => {
    requireAdmin();
    const target = data.galleryPhotos.find((p) => p.id === id);
    if (!target) return;
    const updated = sanitizeGalleryPhotoInput({ ...target, ...photoUpdates }, id);
    const previousGallery = data.galleryPhotos;
    setData((prev) => ({
      ...prev,
      galleryPhotos: prev.galleryPhotos.map((p) => (p.id === id ? updated : p)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'gallery', id), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({ ...prev, galleryPhotos: previousGallery }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `gallery/${id}`);
    }
  };

  const deleteGalleryPhoto = async (id: string) => {
    requireAdmin();
    const previousGallery = data.galleryPhotos;
    setData((prev) => ({
      ...prev,
      galleryPhotos: prev.galleryPhotos.filter((p) => p.id !== id),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await deleteDoc(doc(db, 'gallery', id));
    } catch (error) {
      setData((prev) => ({ ...prev, galleryPhotos: previousGallery }));
      handleFirestoreMutationError(error, OperationType.DELETE, `gallery/${id}`);
    }
  };

  const clearGalleryPhotos = async () => {
    requireAdmin();
    const previousGallery = data.galleryPhotos;
    setData((prev) => ({ ...prev, galleryPhotos: [] }));
    setLastSyncTimestamp(Date.now());
    try {
      const snap = await getDocs(query(collection(db, 'gallery'), limit(200)));
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } catch (error) {
      setData((prev) => ({ ...prev, galleryPhotos: previousGallery }));
      handleFirestoreMutationError(error, OperationType.WRITE, 'gallery_clear');
    }
  };

  const VALID_PERSONALITY_CATEGORIES: Array<ClubPersonality['category']> = [
    'الرؤساء التاريخيون',
    'أساطير العصر الذهبي',
    'النجوم القدامى',
    'المدربون التاريخيون',
    'أطر المدرسة الرياضية',
  ];

  const sanitizePersonalityInput = (
    input: Omit<ClubPersonality, 'id'>,
    id: string
  ): ClubPersonality => {
    const cleanName = sanitizePlainText(input.name, 100);
    const cleanRole = sanitizePlainText(input.role, 120);
    if (cleanName.length < 2 || cleanRole.length < 2) {
      throw new Error('يرجى إدخال اسم الشخصية وصفتها في النادي بشكل صحيح.');
    }
    const category = VALID_PERSONALITY_CATEGORIES.includes(input.category)
      ? input.category
      : 'النجوم القدامى';
    const cleanPortrait = sanitizePortraitValue(input.portrait, 180000);
    const rawHighlights = Array.isArray(input.highlights)
      ? input.highlights
          .map((item) => sanitizePlainText(item, 120))
          .filter(Boolean)
          .slice(0, 10)
      : [];
    const base: ClubPersonality = {
      id,
      name: cleanName,
      role: cleanRole,
      category,
      era: sanitizePlainText(input.era, 80) || 'تاريخ النادي',
      highlights: rawHighlights.length > 0 ? rawHighlights : [cleanRole.slice(0, 120)],
      bio: sanitizePlainText(input.bio, 1000, true) || cleanRole,
      badge: sanitizePlainText(input.badge, 60) || category,
    };
    if (cleanPortrait) {
      base.portrait = cleanPortrait;
    }
    return base;
  };

  const addPersonality = async (personality: Omit<ClubPersonality, 'id'>) => {
    requireAdmin();
    const newPerson = sanitizePersonalityInput(personality, `per-${Date.now()}`);
    const previousPersonalities = data.personalities;
    setData((prev) => ({ ...prev, personalities: [newPerson, ...prev.personalities] }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(
        doc(db, 'personalities', newPerson.id),
        stripUndefined({ ...newPerson, sortOrder: 0 })
      );
    } catch (error) {
      setData((prev) => ({ ...prev, personalities: previousPersonalities }));
      handleFirestoreMutationError(error, OperationType.CREATE, `personalities/${newPerson.id}`);
    }
  };

  const updatePersonality = async (id: string, updates: Partial<ClubPersonality>) => {
    requireAdmin();
    const target = data.personalities.find((p) => p.id === id);
    if (!target) return;
    const updated = sanitizePersonalityInput({ ...target, ...updates }, id);
    const previousPersonalities = data.personalities;
    setData((prev) => ({
      ...prev,
      personalities: prev.personalities.map((p) => (p.id === id ? updated : p)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'personalities', id), stripUndefined({ ...updated }));
    } catch (error) {
      setData((prev) => ({ ...prev, personalities: previousPersonalities }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `personalities/${id}`);
    }
  };

  const deletePersonality = async (id: string) => {
    requireAdmin();
    const previousPersonalities = data.personalities;
    setData((prev) => ({
      ...prev,
      personalities: prev.personalities.filter((p) => p.id !== id),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await deleteDoc(doc(db, 'personalities', id));
    } catch (error) {
      setData((prev) => ({ ...prev, personalities: previousPersonalities }));
      handleFirestoreMutationError(error, OperationType.DELETE, `personalities/${id}`);
    }
  };

  const updateWatermarkLogo = async (logoUrl: string | null) => {
    requireAdmin();
    const previousLogo = data.watermarkLogoUrl;
    if (!logoUrl) {
      setData((prev) => ({ ...prev, watermarkLogoUrl: DEFAULT_WATERMARK_LOGO }));
      setLastSyncTimestamp(Date.now());
      try {
        await deleteDoc(doc(db, 'settings', 'watermark'));
      } catch (error) {
        setData((prev) => ({ ...prev, watermarkLogoUrl: previousLogo }));
        handleFirestoreMutationError(error, OperationType.DELETE, 'settings/watermark');
      }
      return;
    }

    const safeLogo = sanitizeImageUrl(logoUrl);
    if (!safeLogo || safeLogo.length > 160000) {
      throw new Error('صيغة الشعار غير صالحة أو يتجاوز الحجم المسموح.');
    }

    setData((prev) => ({ ...prev, watermarkLogoUrl: safeLogo }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'settings', 'watermark'), {
        id: 'watermark',
        logoUrl: safeLogo,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      setData((prev) => ({ ...prev, watermarkLogoUrl: previousLogo }));
      handleFirestoreMutationError(error, OperationType.WRITE, 'settings/watermark');
    }
  };

  const addRegistration = async (
    reg: Omit<SchoolRegistration, 'id' | 'referenceCode' | 'submittedAt' | 'status'>
  ) => {
    const rate = checkSubmissionRateLimit('academy_registration', 20000, 3, 10 * 60 * 1000);
    if (!rate.allowed) {
      throw new Error(`يرجى الانتظار ${rate.retryAfterSeconds} ثانية قبل إرسال طلب جديد.`);
    }

    const playerName = sanitizePlainText(reg.playerName, 100);
    const guardianName = sanitizePlainText(reg.guardianName, 100);
    const phone = sanitizePlainText(reg.phone, 30);
    const category = sanitizePlainText(reg.category, 100);
    const birthYear = reg.birthYear ? sanitizePlainText(reg.birthYear, 10) : '';
    const notes = reg.notes ? sanitizePlainText(reg.notes, 400, true) : '';

    if (playerName.length < 3 || guardianName.length < 3 || phone.length < 8) {
      throw new Error('يرجى التأكد من صحة جميع البيانات المطلوبة.');
    }

    const id = `reg_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
    const referenceCode = `ACA-2026-${Math.floor(100000 + Math.random() * 900000)}`;
    const submittedAt = new Date()
      .toLocaleDateString('ar-MA', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
      .slice(0, 60);
    const verificationHash = await computeRegistrationVerificationHash(referenceCode, phone);
    const applicantUid =
      auth.currentUser && auth.currentUser.emailVerified ? auth.currentUser.uid : undefined;

    const newReg: SchoolRegistration = {
      id,
      referenceCode,
      playerName,
      guardianName,
      phone,
      category,
      preferredPosition: reg.preferredPosition,
      ...(birthYear ? { birthYear } : {}),
      ...(notes ? { notes } : {}),
      ...(applicantUid ? { applicantUid } : {}),
      verificationHash,
      submittedAt,
      status: 'قيد المراجعة',
    };

    const trackerDoc: RegistrationTracker = {
      referenceCode,
      registrationId: id,
      category,
      preferredPosition: reg.preferredPosition,
      ...(birthYear ? { birthYear } : {}),
      submittedAt,
      status: 'قيد المراجعة',
      verificationHash,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'registrations', id), {
        ...newReg,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'registrationTrackers', referenceCode), {
        ...trackerDoc,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      recordSubmissionTimestamp('academy_registration');
    } catch (error) {
      handleFirestoreMutationError(error, OperationType.CREATE, `registrations/${id}`);
    }

    setMyRegistrations((prev) => {
      const next = [newReg, ...prev.filter((r) => r.id !== newReg.id)].slice(0, 25);
      saveLocalMyRegistrations(next);
      return next;
    });

    if (isAdmin) {
      setData((prev) => ({
        ...prev,
        registrations: [newReg, ...prev.registrations],
      }));
    }

    setLastSyncTimestamp(Date.now());
    return referenceCode;
  };

  const updateRegistrationStatus = async (
    id: string,
    status: RegistrationStatus,
    details?: { trialDate?: string; adminNote?: string }
  ) => {
    requireAdmin();
    const target = data.registrations.find((r) => r.id === id);
    const previousRegistrations = data.registrations;

    const cleanTrialDate =
      details && typeof details.trialDate === 'string'
        ? sanitizePlainText(details.trialDate, 120)
        : target?.trialDate;
    const cleanAdminNote =
      details && typeof details.adminNote === 'string'
        ? sanitizePlainText(details.adminNote, 300, true)
        : target?.adminNote;

    const regPatch: Record<string, unknown> = { status };
    if (cleanTrialDate) regPatch.trialDate = cleanTrialDate;
    if (cleanAdminNote) regPatch.adminNote = cleanAdminNote;

    setData((prev) => ({
      ...prev,
      registrations: prev.registrations.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              ...(cleanTrialDate ? { trialDate: cleanTrialDate } : {}),
              ...(cleanAdminNote ? { adminNote: cleanAdminNote } : {}),
            }
          : r
      ),
    }));

    setMyRegistrations((prev) => {
      const hasItem = prev.some((r) => r.id === id);
      if (!hasItem) return prev;
      const next = prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              ...(cleanTrialDate ? { trialDate: cleanTrialDate } : {}),
              ...(cleanAdminNote ? { adminNote: cleanAdminNote } : {}),
            }
          : r
      );
      saveLocalMyRegistrations(next);
      return next;
    });

    setLastSyncTimestamp(Date.now());
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'registrations', id), regPatch, { merge: true });

      if (target?.referenceCode) {
        const trackerRef = doc(db, 'registrationTrackers', target.referenceCode);
        const existingTracker = await getDoc(trackerRef);
        if (existingTracker.exists()) {
          batch.update(trackerRef, {
            ...regPatch,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(
            trackerRef,
            stripUndefined({
              referenceCode: target.referenceCode,
              registrationId: target.id,
              category: target.category,
              preferredPosition: target.preferredPosition,
              birthYear: target.birthYear,
              submittedAt: target.submittedAt,
              status,
              trialDate: cleanTrialDate,
              adminNote: cleanAdminNote,
              verificationHash: target.verificationHash,
              createdAt: serverTimestamp(),
            })
          );
        }
      }

      await batch.commit();
    } catch (error) {
      setData((prev) => ({ ...prev, registrations: previousRegistrations }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `registrations/${id}`);
    }
  };

  const deleteRegistration = async (id: string) => {
    requireAdmin();
    const target = data.registrations.find((r) => r.id === id);
    const previousRegistrations = data.registrations;
    setData((prev) => ({
      ...prev,
      registrations: prev.registrations.filter((r) => r.id !== id),
    }));
    setMyRegistrations((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveLocalMyRegistrations(next);
      return next;
    });
    setLastSyncTimestamp(Date.now());
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'registrations', id));
      if (target?.referenceCode) {
        batch.delete(doc(db, 'registrationTrackers', target.referenceCode));
      }
      await batch.commit();
    } catch (error) {
      setData((prev) => ({ ...prev, registrations: previousRegistrations }));
      handleFirestoreMutationError(error, OperationType.DELETE, `registrations/${id}`);
    }
  };

  const lookupRegistrationTracker = async (
    referenceCodeInput: string,
    phoneInput: string
  ): Promise<RegistrationTracker | null> => {
    const code = referenceCodeInput.trim().toUpperCase();
    if (!/^ACA-2026-[0-9]{4,6}$/.test(code)) {
      throw new Error('صيغة رقم ملف التسجيل غير صحيحة (مثال: ACA-2026-123456).');
    }
    const cleanPhone = normalizeAcademyPhone(phoneInput);
    if (cleanPhone.length < 8) {
      throw new Error('يرجى إدخال رقم هاتف ولي الأمر للتحقق من صاحب الطلب.');
    }

    try {
      const snap = await getDoc(doc(db, 'registrationTrackers', code));
      if (!snap.exists()) {
        return null;
      }
      const tracker = snap.data() as RegistrationTracker;
      if (tracker.verificationHash) {
        const expectedHash = await computeRegistrationVerificationHash(code, cleanPhone);
        if (tracker.verificationHash !== expectedHash) {
          throw new Error('رقم الهاتف المدخل لا يطابق رقم الملف المرجعي.');
        }
      }

      setMyRegistrations((prev) => {
        const hasMatch = prev.some((r) => r.referenceCode === code);
        if (!hasMatch) return prev;
        const next = prev.map((r) =>
          r.referenceCode === code
            ? {
                ...r,
                status: tracker.status,
                ...(tracker.trialDate ? { trialDate: tracker.trialDate } : {}),
                ...(tracker.adminNote ? { adminNote: tracker.adminNote } : {}),
              }
            : r
        );
        saveLocalMyRegistrations(next);
        return next;
      });

      return tracker;
    } catch (error) {
      if (error instanceof Error && error.message.includes('لا يطابق')) {
        throw error;
      }
      if (isQuotaError(error)) {
        setQuotaExceeded(true);
        throw new Error('تم بلوغ الحد اليومي لقاعدة البيانات حالياً.');
      }
      if (isTransientConnectionError(error)) {
        throw new Error('تعذر الاتصال بقاعدة البيانات، يرجى المحاولة مجدداً.');
      }
      throw error;
    }
  };

  const refreshMyRegistrationStatuses = async () => {
    const current = myRegistrations.slice(0, 10);
    if (current.length === 0) return;

    const results = await Promise.allSettled(
      current.map((item) => getDoc(doc(db, 'registrationTrackers', item.referenceCode)))
    );

    const updatesMap = new Map<string, RegistrationTracker>();
    results.forEach((res) => {
      if (res.status === 'fulfilled' && res.value.exists()) {
        const tracker = res.value.data() as RegistrationTracker;
        updatesMap.set(tracker.referenceCode, tracker);
      }
    });

    if (updatesMap.size === 0) return;

    setMyRegistrations((prev) => {
      const next = prev.map((item) => {
        const tracker = updatesMap.get(item.referenceCode);
        if (!tracker) return item;
        return {
          ...item,
          status: tracker.status,
          ...(tracker.trialDate ? { trialDate: tracker.trialDate } : {}),
          ...(tracker.adminNote ? { adminNote: tracker.adminNote } : {}),
        };
      });
      saveLocalMyRegistrations(next);
      return next;
    });
  };

  const addContactMessage = async (
    msg: Omit<ContactMessage, 'id' | 'referenceCode' | 'submittedAt' | 'status'>
  ) => {
    const rate = checkSubmissionRateLimit('contact_message', 20000, 3, 10 * 60 * 1000);
    if (!rate.allowed) {
      throw new Error(`يرجى الانتظار ${rate.retryAfterSeconds} ثانية قبل إرسال رسالة جديدة.`);
    }

    const fullName = sanitizePlainText(msg.fullName, 100);
    const contactInfo = sanitizePlainText(msg.contactInfo, 120);
    const subject = sanitizePlainText(msg.subject, 140);
    const message = sanitizePlainText(msg.message, 2000, true);

    if (fullName.length < 3 || contactInfo.length < 6 || message.length < 10) {
      throw new Error('يرجى التأكد من استيفاء جميع الحقول المطلوبة.');
    }

    const id = `msg_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
    const referenceCode = `MSG-${Math.floor(100000 + Math.random() * 900000)}`;
    const submittedAt = new Date().toLocaleDateString('ar-MA', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).slice(0, 60);
    const newMsg: ContactMessage = {
      id,
      referenceCode,
      fullName,
      contactInfo,
      subject,
      message,
      submittedAt,
      status: 'جديد',
    };

    try {
      await setDoc(doc(db, 'messages', id), {
        ...newMsg,
        createdAt: serverTimestamp(),
      });
      recordSubmissionTimestamp('contact_message');
    } catch (error) {
      handleFirestoreMutationError(error, OperationType.CREATE, `messages/${id}`);
    }

    if (isAdmin) {
      setData((prev) => ({
        ...prev,
        messages: [newMsg, ...prev.messages],
      }));
    }

    setLastSyncTimestamp(Date.now());
    return referenceCode;
  };

  const updateMessageStatus = async (id: string, status: MessageStatus) => {
    requireAdmin();
    const previousMessages = data.messages;
    setData((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => (m.id === id ? { ...m, status } : m)),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await setDoc(doc(db, 'messages', id), { status }, { merge: true });
    } catch (error) {
      setData((prev) => ({ ...prev, messages: previousMessages }));
      handleFirestoreMutationError(error, OperationType.UPDATE, `messages/${id}`);
    }
  };

  const deleteContactMessage = async (id: string) => {
    requireAdmin();
    const previousMessages = data.messages;
    setData((prev) => ({
      ...prev,
      messages: prev.messages.filter((m) => m.id !== id),
    }));
    setLastSyncTimestamp(Date.now());
    try {
      await deleteDoc(doc(db, 'messages', id));
    } catch (error) {
      setData((prev) => ({ ...prev, messages: previousMessages }));
      handleFirestoreMutationError(error, OperationType.DELETE, `messages/${id}`);
    }
  };

  const resetAllData = async () => {
    requireAdmin();
    const previousData = data;
    setData((prev) => ({
      ...prev,
      matches: DEFAULT_DATA.matches,
      standings: DEFAULT_DATA.standings,
      squadPlayers: DEFAULT_DATA.squadPlayers,
      ageGroups: DEFAULT_DATA.ageGroups,
      newsArticles: DEFAULT_DATA.newsArticles,
      galleryPhotos: [],
      personalities: [],
      watermarkLogoUrl: DEFAULT_WATERMARK_LOGO,
    }));
    standingDocIdsRef.current = {};
    setLastSyncTimestamp(Date.now());

    try {
      const [matchesSnap, standingsSnap, playersSnap, newsSnap, gallerySnap, personalitiesSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'matches'), limit(200))),
          getDocs(query(collection(db, 'standings'), limit(200))),
          getDocs(query(collection(db, 'players'), limit(200))),
          getDocs(query(collection(db, 'news'), limit(200))),
          getDocs(query(collection(db, 'gallery'), limit(200))),
          getDocs(query(collection(db, 'personalities'), limit(200))),
        ]);

      const batch = writeBatch(db);
      matchesSnap.docs.forEach((d) => batch.delete(d.ref));
      standingsSnap.docs.forEach((d) => batch.delete(d.ref));
      playersSnap.docs.forEach((d) => batch.delete(d.ref));
      newsSnap.docs.forEach((d) => batch.delete(d.ref));
      gallerySnap.docs.forEach((d) => batch.delete(d.ref));
      personalitiesSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'settings', 'watermark'));
      DEFAULT_DATA.ageGroups.forEach((g, i) =>
        batch.set(doc(db, 'ageGroups', g.id), stripUndefined({ ...g, sortOrder: i }))
      );
      await batch.commit();
    } catch (error) {
      setData(previousData);
      handleFirestoreMutationError(error, OperationType.WRITE, 'club_catalog_reset');
    }
  };

  const refreshClubData = async (forceReconnect = false): Promise<boolean> => {
    if (isRefreshingRef.current) return false;
    isRefreshingRef.current = true;
    setIsRefreshing(true);

    if (forceReconnect) {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      reconnectAttemptsRef.current = 0;
      setSyncGeneration((g) => g + 1);
    }

    try {
      const results = await Promise.allSettled([
        getDocs(query(collection(db, 'matches'), orderBy(documentId(), 'desc'), limit(40))),
        getDocs(query(collection(db, 'standings'), limit(20))),
        getDocs(query(collection(db, 'players'), limit(60))),
        getDocs(query(collection(db, 'ageGroups'), limit(10))),
        getDocs(query(collection(db, 'news'), orderBy(documentId(), 'desc'), limit(40))),
        getDocs(query(collection(db, 'gallery'), orderBy(documentId(), 'desc'), limit(50))),
        getDocs(query(collection(db, 'personalities'), orderBy(documentId(), 'desc'), limit(50))),
        getDoc(doc(db, 'settings', 'watermark')),
        isAdmin
          ? getDocs(query(collection(db, 'registrations'), orderBy('createdAt', 'desc'), limit(25)))
          : Promise.resolve(null),
        isAdmin
          ? getDocs(query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(25)))
          : Promise.resolve(null),
      ]);

      const [
        matchesRes,
        standingsRes,
        playersRes,
        ageGroupsRes,
        newsRes,
        galleryRes,
        personalitiesRes,
        watermarkRes,
        regsRes,
        msgsRes,
      ] = results;

      const publicResults = results.slice(0, 8);
      const fulfilledCount = publicResults.filter((r) => r.status === 'fulfilled').length;
      const quotaHit = results.some(
        (r) => r.status === 'rejected' && isQuotaError(r.reason)
      );

      if (fulfilledCount === 0) {
        if (quotaHit) {
          setQuotaExceeded(true);
        }
        return false;
      }

      if (!quotaHit) {
        setQuotaExceeded(false);
      }
      reconnectAttemptsRef.current = 0;

      setData((prev) => {
        const next: ClubStoreData = { ...prev };

        if (matchesRes.status === 'fulfilled') {
          const snap = matchesRes.value;
          next.matches = !snap.empty
            ? sortByOrderAndNewest(
                snap.docs.map((d) =>
                  normalizeMatch(d.data() as MatchItem) as MatchItem & { sortOrder?: number }
                )
              )
            : DEFAULT_DATA.matches;
        }

        if (standingsRes.status === 'fulfilled') {
          const snap = standingsRes.value;
          if (!snap.empty) {
            const standingsMap: Record<string, string> = {};
            next.standings = snap.docs
              .map((d) => {
                const row = d.data() as StandingRow;
                standingsMap[row.team] = d.id;
                return row;
              })
              .sort((a, b) => a.rank - b.rank);
            standingDocIdsRef.current = standingsMap;
          } else {
            next.standings = DEFAULT_DATA.standings;
          }
        }

        if (playersRes.status === 'fulfilled') {
          const snap = playersRes.value;
          next.squadPlayers = !snap.empty
            ? snap.docs
                .map((d) => normalizeSeniorPlayer(d.data() as Player))
                .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
            : DEFAULT_DATA.squadPlayers;
        }

        if (ageGroupsRes.status === 'fulfilled') {
          const snap = ageGroupsRes.value;
          next.ageGroups = !snap.empty
            ? normalizeAgeGroupsList(
                snap.docs.map((d) => d.data() as AgeGroupInfo & { sortOrder?: number })
              )
            : DEFAULT_DATA.ageGroups;
        }

        if (newsRes.status === 'fulfilled') {
          const snap = newsRes.value;
          next.newsArticles = !snap.empty
            ? sortByOrderAndNewest(
                snap.docs.map((d) => d.data() as NewsArticle & { sortOrder?: number })
              )
            : DEFAULT_DATA.newsArticles;
        }

        if (galleryRes.status === 'fulfilled') {
          const snap = galleryRes.value;
          next.galleryPhotos = !snap.empty
            ? sortByOrderAndNewest(
                snap.docs.map((d) => d.data() as GalleryPhoto & { sortOrder?: number })
              )
            : [];
        }

        if (personalitiesRes.status === 'fulfilled') {
          const snap = personalitiesRes.value;
          next.personalities = !snap.empty
            ? sortByOrderAndNewest(
                snap.docs.map((d) => d.data() as ClubPersonality & { sortOrder?: number })
              )
            : [];
        }

        if (watermarkRes.status === 'fulfilled') {
          const snap = watermarkRes.value;
          next.watermarkLogoUrl = snap.exists()
            ? getEffectiveWatermarkLogoUrl((snap.data() as { logoUrl?: string })?.logoUrl)
            : DEFAULT_WATERMARK_LOGO;
        }

        if (regsRes.status === 'fulfilled' && regsRes.value) {
          next.registrations = regsRes.value.docs.map((d) => d.data() as SchoolRegistration);
        }

        if (msgsRes.status === 'fulfilled' && msgsRes.value) {
          next.messages = msgsRes.value.docs.map((d) => d.data() as ContactMessage);
        }

        return next;
      });

      setLastSyncTimestamp(Date.now());
      return true;
    } catch (error) {
      if (isQuotaError(error)) {
        setQuotaExceeded(true);
      }
      return false;
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
    }
  };

  refreshClubDataRef.current = refreshClubData;

  return (
    <ClubContext.Provider
      value={{
        ...data,
        authReady,
        user,
        isAdmin,
        authError,
        quotaExceeded,
        isRealtimeSyncing: isOnline && !quotaExceeded,
        isRefreshing,
        lastSyncTimestamp,
        refreshClubData,
        signInAdmin,
        signOutAdmin,
        addMatch,
        updateMatch,
        updateMatchScore,
        deleteMatch,
        updateStandingPoints,
        updateStandingRow,
        addSeniorPlayer,
        updateSeniorPlayer,
        incrementSeniorPlayerGoal,
        deleteSeniorPlayer,
        addYouthTalent,
        updateYouthTalent,
        deleteYouthTalent,
        addNewsArticle,
        updateNewsArticle,
        toggleNewsFeatured,
        deleteNewsArticle,
        addGalleryPhoto,
        addGalleryPhotosBatch,
        updateGalleryPhoto,
        deleteGalleryPhoto,
        clearGalleryPhotos,
        addPersonality,
        updatePersonality,
        deletePersonality,
        updateWatermarkLogo,
        myRegistrations,
        signInApplicant,
        signOutApplicant,
        addRegistration,
        updateRegistrationStatus,
        deleteRegistration,
        lookupRegistrationTracker,
        refreshMyRegistrationStatuses,
        addContactMessage,
        updateMessageStatus,
        deleteContactMessage,
        resetAllData,
      }}
    >
      {children}
    </ClubContext.Provider>
  );
}

export function useClubStore() {
  const ctx = useContext(ClubContext);
  if (!ctx) {
    throw new Error('useClubStore must be used inside ClubProvider');
  }
  return ctx;
}

export function useOptionalWatermarkLogo(): string {
  const ctx = useContext(ClubContext);
  return ctx?.watermarkLogoUrl || DEFAULT_WATERMARK_LOGO;
}
