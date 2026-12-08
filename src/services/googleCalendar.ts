import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { auth } from '../firebase';
import { MatchItem } from '../types/club';

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.acls',
  'https://www.googleapis.com/auth/calendar.acls.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.calendars',
  'https://www.googleapis.com/auth/calendar.calendars.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events.public.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.freebusy',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
];

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';
const CLUB_TIMEZONE = 'Africa/Casablanca';
const GCAL_PREFS_STORAGE_KEY = 'shabab_assilah_gcal_prefs_v1';

export interface CalendarSyncPreferences {
  calendarId: string;
  reminderMinutes: number;
  autoSyncEnabled: boolean;
}

const DEFAULT_GCAL_PREFS: CalendarSyncPreferences = {
  calendarId: 'primary',
  reminderMinutes: 60,
  autoSyncEnabled: true,
};

export function getCalendarPreferences(): CalendarSyncPreferences {
  if (typeof window === 'undefined') return DEFAULT_GCAL_PREFS;
  try {
    const raw = window.localStorage.getItem(GCAL_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_GCAL_PREFS;
    const parsed = JSON.parse(raw) as Partial<CalendarSyncPreferences>;
    return {
      calendarId:
        typeof parsed.calendarId === 'string' && parsed.calendarId.trim()
          ? parsed.calendarId.trim()
          : DEFAULT_GCAL_PREFS.calendarId,
      reminderMinutes:
        typeof parsed.reminderMinutes === 'number' &&
        [30, 60, 180, 1440].includes(parsed.reminderMinutes)
          ? parsed.reminderMinutes
          : DEFAULT_GCAL_PREFS.reminderMinutes,
      autoSyncEnabled:
        typeof parsed.autoSyncEnabled === 'boolean'
          ? parsed.autoSyncEnabled
          : DEFAULT_GCAL_PREFS.autoSyncEnabled,
    };
  } catch {
    return DEFAULT_GCAL_PREFS;
  }
}

export function setCalendarPreferences(
  updates: Partial<CalendarSyncPreferences>
): CalendarSyncPreferences {
  const next = { ...getCalendarPreferences(), ...updates };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GCAL_PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

const calendarProvider = new GoogleAuthProvider();
SCOPES.forEach((scope) => calendarProvider.addScope(scope));
calendarProvider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory token cache (never stored in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export class CalendarApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'CalendarApiError';
    this.status = status;
  }
}

export interface GoogleCalendarSummary {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
  accessRole?: string;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary?: string;
  location?: string;
  description?: string;
  htmlLink?: string;
  start?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

export interface ParsedMatchSchedule {
  startDateTime: string;
  endDateTime: string;
  timeZone: string;
  displayLabel: string;
  isApproximate: boolean;
}

export const initCalendarAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleCalendar = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, calendarProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('تعذر الحصول على رمز الوصول لتقويم Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getCalendarAccessToken = (): string | null => cachedAccessToken;

export const clearCalendarAccessToken = () => {
  cachedAccessToken = null;
};

export const signOutGoogleCalendar = async () => {
  cachedAccessToken = null;
  await signOut(auth);
};

function normalizeDigits(input: string): string {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  const easternArabic = '۰۱۲۳۴۵۶۷۸۹';
  return input
    .replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(easternArabic.indexOf(d)));
}

const ARABIC_MONTHS: Array<[RegExp, number]> = [
  [/يناير|جانفي|كانون\s*الثاني/, 1],
  [/فبراير|فيفري|شباط/, 2],
  [/مارس|آذار|اذار/, 3],
  [/أبريل|ابريل|إبريل|أفريل|افريل|نيسان/, 4],
  [/مايو|ماي|أيار|ايار/, 5],
  [/يونيو|جوان|حزيران/, 6],
  [/يوليوز|يوليو|جويلية|تموز/, 7],
  [/غشت|أغسطس|اغسطس|أوت|اوت|آب|اب/, 8],
  [/شتنبر|سبتمبر|أيلول|ايلول/, 9],
  [/أكتوبر|اكتوبر|تشرين\s*الأول|تشرين\s*الاول/, 10],
  [/نونبر|نوفمبر|تشرين\s*الثاني/, 11],
  [/دجنبر|ديسمبر|كانون\s*الأول|كانون\s*الاول/, 12],
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLocalDateTime(date: Date): string {
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}:${pad2(date.getMinutes())}:00`
  );
}

export function parseMatchDateTime(dateStr: string, timeStr: string): ParsedMatchSchedule {
  const normDate = normalizeDigits(dateStr).trim();
  const normTime = normalizeDigits(timeStr).trim();

  let hour = 15;
  let minute = 0;
  const timeMatch = normTime.match(/(\d{1,2})[:hH.](\d{2})/);
  if (timeMatch) {
    hour = Math.min(23, Math.max(0, Number(timeMatch[1])));
    minute = Math.min(59, Math.max(0, Number(timeMatch[2])));
  }

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;
  let isApproximate = false;

  // 1. YYYY-MM-DD
  const isoMatch = normDate.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY
  if (!year) {
    const dmyMatch = normDate.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      day = Number(dmyMatch[1]);
      month = Number(dmyMatch[2]);
      year = Number(dmyMatch[3]);
    }
  }

  // 3. Arabic month text (e.g., "الأحد 27 ديسمبر 2026" or "27 دجنبر 2026")
  if (!year) {
    for (const [pattern, mIndex] of ARABIC_MONTHS) {
      if (pattern.test(normDate)) {
        month = mIndex;
        break;
      }
    }
    if (month !== null) {
      const yearMatch = normDate.match(/\b(20\d{2})\b/);
      const dayMatch = normDate.match(/\b(\d{1,2})\b/);
      year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
      day = dayMatch ? Number(dayMatch[1]) : 1;
    }
  }

  let startDate: Date;
  if (year && month && day && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
    startDate = new Date(year, month - 1, day, hour, minute, 0, 0);
  } else {
    isApproximate = true;
    const now = new Date();
    const daysUntilSunday = (7 - now.getDay()) % 7 || 7;
    startDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + daysUntilSunday,
      hour,
      minute,
      0,
      0
    );
  }

  // Standard football match window: 2 hours
  const endDate = new Date(startDate.getTime() + 120 * 60 * 1000);

  const displayLabel = `${startDate.getFullYear()}-${pad2(startDate.getMonth() + 1)}-${pad2(
    startDate.getDate()
  )} · ${pad2(hour)}:${pad2(minute)}`;

  return {
    startDateTime: formatLocalDateTime(startDate),
    endDateTime: formatLocalDateTime(endDate),
    timeZone: CLUB_TIMEZONE,
    displayLabel,
    isApproximate,
  };
}

async function calendarFetch<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${CALENDAR_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = {};
    }
  }

  if (!res.ok) {
    if (res.status === 401) {
      cachedAccessToken = null;
    }
    const errObj = json.error as { message?: string } | undefined;
    const message = errObj?.message || `خطأ من واجهة تقويم Google (${res.status})`;
    throw new CalendarApiError(message, res.status);
  }

  return json as T;
}

export async function listWritableCalendars(
  accessToken: string
): Promise<GoogleCalendarSummary[]> {
  const data = await calendarFetch<{ items?: GoogleCalendarSummary[] }>(
    '/users/me/calendarList?minAccessRole=writer',
    accessToken
  );
  return data.items || [];
}

export async function createClubCalendar(
  accessToken: string
): Promise<GoogleCalendarSummary> {
  return calendarFetch<GoogleCalendarSummary>('/calendars', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      summary: 'مباريات نادي الشباب الأصيلي',
      description: 'الجدول الرسمي لمباريات نادي الشباب الأصيلي لكرة القدم — أصيلة',
      timeZone: CLUB_TIMEZONE,
    }),
  });
}

export async function listSyncedClubEvents(
  accessToken: string,
  calendarId: string
): Promise<GoogleCalendarEventItem[]> {
  const encodedId = encodeURIComponent(calendarId);
  const query = new URLSearchParams({
    privateExtendedProperty: 'shababAssilahSource=clubMatch',
    maxResults: '250',
    singleEvents: 'true',
  });
  const data = await calendarFetch<{ items?: GoogleCalendarEventItem[] }>(
    `/calendars/${encodedId}/events?${query.toString()}`,
    accessToken
  );
  return data.items || [];
}

export async function upsertMatchCalendarEvent(
  accessToken: string,
  calendarId: string,
  match: MatchItem,
  reminderMinutes: number,
  existingEventId?: string
): Promise<GoogleCalendarEventItem> {
  const schedule = parseMatchDateTime(match.date, match.time);
  const encodedId = encodeURIComponent(calendarId);

  const summary = `مباراة: ${match.homeTeam} × ${match.awayTeam}`;
  const location = match.stadium.includes('أصيلة')
    ? match.stadium
    : `${match.stadium}، أصيلة`;
  const descriptionLines = [
    `المسابقة: ${match.competition}`,
    `الجولة: ${match.round}`,
    `الملعب: ${match.stadium}`,
    `الحكم: ${match.referee}`,
    match.status === 'finished' &&
    typeof match.homeScore === 'number' &&
    typeof match.awayScore === 'number'
      ? `النتيجة النهائية: ${match.homeTeam} ${match.homeScore} - ${match.awayScore} ${match.awayTeam}`
      : 'مباراة مبرمجة ضمن جدول نادي الشباب الأصيلي لكرة القدم',
  ];

  const payload = {
    summary,
    location,
    description: descriptionLines.join('\n'),
    start: {
      dateTime: schedule.startDateTime,
      timeZone: schedule.timeZone,
    },
    end: {
      dateTime: schedule.endDateTime,
      timeZone: schedule.timeZone,
    },
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: reminderMinutes }],
    },
    extendedProperties: {
      private: {
        shababAssilahSource: 'clubMatch',
        shababAssilahMatchId: match.id,
      },
    },
  };

  if (existingEventId) {
    return calendarFetch<GoogleCalendarEventItem>(
      `/calendars/${encodedId}/events/${encodeURIComponent(existingEventId)}`,
      accessToken,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  }

  return calendarFetch<GoogleCalendarEventItem>(
    `/calendars/${encodedId}/events`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string
): Promise<void> {
  const encodedCalId = encodeURIComponent(calendarId);
  const encodedEventId = encodeURIComponent(eventId);
  await calendarFetch<void>(
    `/calendars/${encodedCalId}/events/${encodedEventId}`,
    accessToken,
    {
      method: 'DELETE',
    }
  );
}

export async function findSyncedMatchEventId(
  accessToken: string,
  calendarId: string,
  matchId: string
): Promise<string | undefined> {
  const encodedId = encodeURIComponent(calendarId);
  const query = new URLSearchParams({
    privateExtendedProperty: `shababAssilahMatchId=${matchId}`,
    maxResults: '5',
    singleEvents: 'true',
  });
  const data = await calendarFetch<{ items?: GoogleCalendarEventItem[] }>(
    `/calendars/${encodedId}/events?${query.toString()}`,
    accessToken
  );
  return data.items?.[0]?.id;
}

export async function syncMatchToActiveCalendar(
  match: MatchItem,
  onlyIfAlreadySynced = false
): Promise<boolean> {
  const token = getCalendarAccessToken();
  if (!token) return false;
  const prefs = getCalendarPreferences();
  if (!prefs.autoSyncEnabled) return false;

  try {
    const existingId = await findSyncedMatchEventId(token, prefs.calendarId, match.id);
    if (onlyIfAlreadySynced && !existingId) {
      return false;
    }
    if (match.status !== 'upcoming' && !existingId) {
      return false;
    }
    await upsertMatchCalendarEvent(
      token,
      prefs.calendarId,
      match,
      prefs.reminderMinutes,
      existingId
    );
    return true;
  } catch {
    return false;
  }
}

export async function removeMatchFromActiveCalendar(matchId: string): Promise<boolean> {
  const token = getCalendarAccessToken();
  if (!token) return false;
  const prefs = getCalendarPreferences();
  if (!prefs.autoSyncEnabled) return false;

  try {
    const existingId = await findSyncedMatchEventId(token, prefs.calendarId, matchId);
    if (!existingId) return false;
    await deleteCalendarEvent(token, prefs.calendarId, existingId);
    return true;
  } catch {
    return false;
  }
}
