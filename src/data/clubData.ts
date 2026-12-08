import {
  AgeGroupInfo,
  ClubPersonality,
  ContactMessage,
  GalleryPhoto,
  MatchAgeGroup,
  MatchItem,
  NewsArticle,
  Player,
  PollCandidate,
  SchoolRegistration,
  StandingRow,
  TopScorer,
} from '../types/club';

export const COMPETITION_BY_MATCH_AGE_GROUP: Record<MatchAgeGroup, string> = {
  'الفريق الأول (الكبار)': 'القسم الثالث',
  'الأمل': 'برنامج بطولة فئة أقل من 21 سنة',
  'الشبان': 'برنامج بطولة فئة أقل من 19 سنة',
  'الفتيان': 'برنامج بطولة فئة أقل من 17 سنة',
  'الصغار': 'برنامج بطولة فئة أقل من 15 سنة',
  'البراعم': 'برنامج بطولة فئة أقل من 13 سنة',
};

export const CLUB_IMAGES = {
  clubCrest: '/assets/aistudio/77121722-c029-4807-8762-6efbc1382295_removalai_preview_c1aa77da.png',
  heroBackground: '/assets/aistudio/Jeunes_champions_en_pleine_course_a1f1b5b8.png',
  heroStadium: '/src/assets/images/hero_assilah_stadium_1796566679628.jpg',
  derbyAction: '/src/assets/images/match_action_derby_1796566680022.jpg',
  academyTraining: '/src/assets/images/academy_youth_training_1796566681199.jpg',
  captainPortrait: '/src/assets/images/player_captain_portrait_1796566680928.jpg',
  coachPortrait: '/src/assets/images/coach_tactical_portrait_1796566681026.jpg',
  matchCelebration: '/src/assets/images/match_celebration_1796606269173.jpg',
  trainingSunset: '/src/assets/images/training_sunset_1796606269030.jpg',
  goalkeeperSave: '/src/assets/images/goalkeeper_save_1796606282424.jpg',
};

export interface HeadCoachInfo {
  name: string;
  role: string;
  tenure: string;
  license: string;
  record: string;
  quote: string;
  portrait: string;
}

export const CLUB_KPIS = [
  { value: '1956', label: 'سنة التأسيس في قلب أصيلة' },
];

export const MATCHES: MatchItem[] = [];

export const STANDINGS: StandingRow[] = [];

export const TOP_SCORERS: TopScorer[] = [];

export const HEAD_COACH: HeadCoachInfo | null = null;

export const SQUAD_PLAYERS: Player[] = [];

export const POLL_CANDIDATES: PollCandidate[] = [];

export const NEWS_ARTICLES: NewsArticle[] = [];

export const AGE_GROUPS: AgeGroupInfo[] = [
  {
    id: 'senior',
    label: 'الفريق الأول (الكبار)',
    shortLabel: 'الكبار (+21)',
    ageRange: 'فوق 21 سنة',
    competition: 'القسم الثالث',
    coach: 'غير محدد بعد',
    coachRole: 'المدرب الأول للفريق',
    schedule: 'سيتم تحديده لاحقاً',
    standingNote: 'لا توجد معطيات مسجلة حالياً',
    nextFixture: 'لا توجد مباراة مبرمجة',
    lastResult: 'لا توجد نتائج مسجلة',
    summary: 'الواجهة التنافسية الأولى لنادي الشباب الأصيلي لكرة القدم ضمن منافسات القسم الثالث.',
    talents: [],
  },
  {
    id: 'u21',
    label: 'فئة الأمل (أقل من 21 سنة)',
    shortLabel: 'الأمل (U21)',
    ageRange: 'مواليد 2005 - 2007',
    competition: 'برنامج بطولة فئة أقل من 21 سنة',
    coach: 'غير محدد بعد',
    coachRole: 'مدرب فئة الأمل',
    schedule: 'سيتم تحديده لاحقاً',
    standingNote: 'لا توجد معطيات مسجلة حالياً',
    nextFixture: 'لا توجد مباراة مبرمجة',
    lastResult: 'لا توجد نتائج مسجلة',
    summary: 'فئة الأمل بالنادي الرافد الأساسي للفريق الأول ضمن برنامج بطولة فئة أقل من 21 سنة.',
    talents: [],
  },
  {
    id: 'u19',
    label: 'فئة الشبان (أقل من 19 سنة)',
    shortLabel: 'الشبان (U19)',
    ageRange: 'أقل من 19 سنة',
    competition: 'برنامج بطولة فئة أقل من 19 سنة',
    coach: 'غير محدد بعد',
    coachRole: 'مدرب فئة الشبان',
    schedule: 'سيتم تحديده لاحقاً',
    standingNote: 'لا توجد معطيات مسجلة حالياً',
    nextFixture: 'لا توجد مباراة مبرمجة',
    lastResult: 'لا توجد نتائج مسجلة',
    summary: 'فئة الشبان لتطوير المهارات التنافسية والانضباط التكتيكي ضمن برنامج بطولة فئة أقل من 19 سنة.',
    talents: [],
  },
  {
    id: 'u17',
    label: 'فئة الفتيان (أقل من 17 سنة)',
    shortLabel: 'الفتيان (U17)',
    ageRange: 'مواليد 2009 - 2010',
    competition: 'برنامج بطولة فئة أقل من 17 سنة',
    coach: 'غير محدد بعد',
    coachRole: 'مدرب فئة الفتيان',
    schedule: 'سيتم تحديده لاحقاً',
    standingNote: 'لا توجد معطيات مسجلة حالياً',
    nextFixture: 'لا توجد مباراة مبرمجة',
    lastResult: 'لا توجد نتائج مسجلة',
    summary: 'فئة الفتيان بمدرسة التكوين التابعة لنادي الشباب الأصيلي ضمن برنامج بطولة فئة أقل من 17 سنة.',
    talents: [],
  },
  {
    id: 'u15',
    label: 'فئة الصغار (أقل من 15 سنة)',
    shortLabel: 'الصغار (U15)',
    ageRange: 'مواليد 2011 - 2012',
    competition: 'برنامج بطولة فئة أقل من 15 سنة',
    coach: 'غير محدد بعد',
    coachRole: 'مدرب فئة الصغار',
    schedule: 'سيتم تحديده لاحقاً',
    standingNote: 'لا توجد معطيات مسجلة حالياً',
    nextFixture: 'لا توجد مباراة مبرمجة',
    lastResult: 'لا توجد نتائج مسجلة',
    summary: 'فئة الصغار بمدرسة التكوين التابعة لنادي الشباب الأصيلي ضمن برنامج بطولة فئة أقل من 15 سنة.',
    talents: [],
  },
  {
    id: 'u13',
    label: 'فئة البراعم (أقل من 13 سنة)',
    shortLabel: 'البراعم (U13)',
    ageRange: 'مواليد 2013 - 2014',
    competition: 'برنامج بطولة فئة أقل من 13 سنة',
    coach: 'غير محدد بعد',
    coachRole: 'مدرب فئة البراعم',
    schedule: 'سيتم تحديده لاحقاً',
    standingNote: 'لا توجد معطيات مسجلة حالياً',
    nextFixture: 'لا توجد مباراة مبرمجة',
    lastResult: 'لا توجد نتائج مسجلة',
    summary: 'فئة البراعم والقاعدة الأساسية لمدرسة النادي ضمن برنامج بطولة فئة أقل من 13 سنة.',
    talents: [],
  },
];

export const INITIAL_REGISTRATIONS: SchoolRegistration[] = [];

export const INITIAL_MESSAGES: ContactMessage[] = [];

export const GALLERY_PHOTOS: GalleryPhoto[] = [];

export const INITIAL_PERSONALITIES: ClubPersonality[] = [];
