export type MatchStatus = 'upcoming' | 'finished';

export interface MatchEvent {
  minute: number;
  player: string;
  team: 'home' | 'away';
  type: 'goal' | 'assist' | 'yellow' | 'sub';
}

export type MatchType = 'رسمية' | 'ودية';
export type MatchAgeGroup = 'الفريق الأول (الكبار)' | 'الأمل' | 'الشبان' | 'الفتيان' | 'الصغار' | 'البراعم';

export interface MatchItem {
  id: string;
  competition: string;
  round: string;
  date: string;
  time: string;
  stadium: string;
  homeTeam: string;
  awayTeam: string;
  homeScore?: number;
  awayScore?: number;
  status: MatchStatus;
  isHomeGame: boolean;
  referee: string;
  attendance?: string;
  ageGroup?: MatchAgeGroup;
  matchType?: MatchType;
  events: MatchEvent[];
}

export interface StandingRow {
  rank: number;
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  isOurClub?: boolean;
}

export interface TopScorer {
  rank: number;
  name: string;
  position: string;
  matches: number;
  goals: number;
  assists: number;
}

export type PlayerPosition = 'حارس مرمى' | 'مدافع' | 'وسط ميدان' | 'مهاجم';

export interface Player {
  id: string;
  number?: number;
  name: string;
  position: PlayerPosition;
  roleLabel: string;
  age?: number;
  preferredFoot: 'اليمنى' | 'اليسرى' | 'القدمان';
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets?: number;
  isCaptain?: boolean;
  portrait?: string;
  pitchCoords?: { x: number; y: number };
  bio: string;
}

export interface NewsArticle {
  id: string;
  category: string;
  date: string;
  readTime: string;
  title: string;
  excerpt: string;
  body: string[];
  image?: string;
  images?: string[];
  featured?: boolean;
}

export interface PollCandidate {
  id: string;
  name: string;
  number: number;
  role: string;
  initialVotes: number;
}

export interface StandZone {
  id: string;
  name: string;
  description: string;
  priceMad: number;
  available: number;
}

export interface AgeGroupPlayer {
  number?: number;
  name: string;
  position: PlayerPosition;
  birthYear?: number;
  portrait?: string;
  appearances: number;
  goals: number;
  note: string;
}

export interface AgeGroupInfo {
  id: string;
  label: string;
  shortLabel: string;
  ageRange: string;
  competition: string;
  coach: string;
  coachRole: string;
  schedule: string;
  standingNote: string;
  nextFixture: string;
  lastResult: string;
  summary: string;
  talents: AgeGroupPlayer[];
}

export type RegistrationStatus = 'قيد المراجعة' | 'مقبول' | 'مؤجل';

export interface SchoolRegistration {
  id: string;
  referenceCode: string;
  playerName: string;
  guardianName: string;
  phone: string;
  category: string;
  preferredPosition: PlayerPosition;
  birthYear?: string;
  notes?: string;
  trialDate?: string;
  adminNote?: string;
  applicantUid?: string;
  verificationHash?: string;
  submittedAt: string;
  status: RegistrationStatus;
}

export interface RegistrationTracker {
  referenceCode: string;
  registrationId: string;
  category: string;
  preferredPosition: PlayerPosition;
  birthYear?: string;
  submittedAt: string;
  status: RegistrationStatus;
  trialDate?: string;
  adminNote?: string;
  verificationHash?: string;
}

export type MessageStatus = 'جديد' | 'تمت المعالجة';

export interface ContactMessage {
  id: string;
  referenceCode: string;
  fullName: string;
  contactInfo: string;
  subject: string;
  message: string;
  submittedAt: string;
  status: MessageStatus;
}



export interface ClubPersonality {
  id: string;
  name: string;
  role: string;
  category: 'الرؤساء التاريخيون' | 'أساطير العصر الذهبي' | 'النجوم القدامى' | 'المدربون التاريخيون' | 'أطر المدرسة الرياضية';
  era: string;
  highlights: string[];
  bio: string;
  portrait?: string;
  badge: string;
}

export type GalleryCategory = 'الكل' | 'المباريات الرسمية' | 'الحصص التدريبية' | 'مدرسة النادي والناشئين' | 'أجواء الملعب والجماهير';

export interface GalleryPhoto {
  id: string;
  title: string;
  category: 'المباريات الرسمية' | 'الحصص التدريبية' | 'مدرسة النادي والناشئين' | 'أجواء الملعب والجماهير';
  date: string;
  location: string;
  image: string;
  description: string;
  tags: string[];
}
