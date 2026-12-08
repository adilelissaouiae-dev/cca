import {
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Crown,
  Edit2,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES, COMPETITION_BY_MATCH_AGE_GROUP } from '../data/clubData';
import { isSafeImageUrl, sanitizeImageUrl } from '../utils/security';
import {
  compressWatermarkLogoFile,
  DEFAULT_WATERMARK_LOGO,
  generatePersonalityPortraitImage,
} from '../utils/watermark';
import { compressImageFile } from './ClubGallerySection';
import {
  ClubPersonality,
  GalleryCategory,
  GalleryPhoto,
  MatchAgeGroup,
  MatchItem,
  NewsArticle,
  Player,
  PlayerPosition,
  RegistrationStatus,
  SchoolRegistration,
} from '../types/club';

interface AdminDashboardProps {
  onExitAdmin: () => void;
}

type AdminTab =
  | 'overview'
  | 'matches'
  | 'squad'
  | 'news'
  | 'gallery'
  | 'personalities'
  | 'inbox';

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'نظرة عامة',
  matches: 'إدارة المباريات والترتيب',
  squad: 'إدارة الفئات السنية',
  news: 'إدارة الأخبار والبلاغات',
  gallery: 'إدارة معرض الصور',
  personalities: 'إدارة شخصيات الفريق',
  inbox: 'المدرسة ورسائل التواصل',
};

export function AdminDashboard({ onExitAdmin }: AdminDashboardProps) {
  const {
    user,
    signOutAdmin,
    matches,
    standings,
    squadPlayers,
    ageGroups,
    newsArticles,
    galleryPhotos,
    personalities,
    watermarkLogoUrl,
    registrations,
    messages,
    quotaExceeded,
    isRefreshing,
    refreshClubData,
    lastSyncTimestamp,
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
    updateRegistrationStatus,
    deleteRegistration,
    updateMessageStatus,
    deleteContactMessage,
    resetAllData,
  } = useClubStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Sync notification toast
  const [syncToast, setSyncToast] = useState<string | null>(null);
  const showSyncNotice = (msg: string) => {
    setSyncToast(msg);
    setTimeout(() => setSyncToast(null), 3000);
  };

  // Editing modals state
  const [editingMatch, setEditingMatch] = useState<MatchItem | null>(null);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [editingNews, setEditingNews] = useState<NewsArticle | null>(null);
  const [reviewingReg, setReviewingReg] = useState<SchoolRegistration | null>(null);
  const [reviewStatus, setReviewStatus] = useState<RegistrationStatus>('قيد المراجعة');
  const [reviewTrialDate, setReviewTrialDate] = useState('');
  const [reviewAdminNote, setReviewAdminNote] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);

  // Gallery state
  const [showAddPhoto, setShowAddPhoto] = useState(false);
  const [newPhotoTitle, setNewPhotoTitle] = useState('');
  const [newPhotoCategory, setNewPhotoCategory] = useState<Exclude<GalleryCategory, 'الكل'>>('المباريات الرسمية');
  const [newPhotoLocation, setNewPhotoLocation] = useState('الملعب البلدي لأصيلة');
  const [newPhotoDate, setNewPhotoDate] = useState('2026');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [newPhotoDesc, setNewPhotoDesc] = useState('');
  const [newPhotoTags, setNewPhotoTags] = useState('الشباب الأصيلي, مباريات');
  const [gallerySearch, setGallerySearch] = useState('');
  const [galleryCatFilter, setGalleryCatFilter] = useState<'الكل' | GalleryCategory>('الكل');
  const [watermarkUploading, setWatermarkUploading] = useState(false);

  // Team Personalities state
  const [personalitiesSearch, setPersonalitiesSearch] = useState('');
  const [personalitiesCatFilter, setPersonalitiesCatFilter] = useState<
    'الكل' | ClubPersonality['category']
  >('الكل');
  const [showAddPersonality, setShowAddPersonality] = useState(false);
  const [newPerName, setNewPerName] = useState('');
  const [newPerRole, setNewPerRole] = useState('');
  const [newPerCategory, setNewPerCategory] =
    useState<ClubPersonality['category']>('أساطير العصر الذهبي');
  const [newPerEra, setNewPerEra] = useState('');
  const [newPerBadge, setNewPerBadge] = useState('');
  const [newPerHighlights, setNewPerHighlights] = useState('');
  const [newPerBio, setNewPerBio] = useState('');
  const [newPerPortrait, setNewPerPortrait] = useState('');
  const [newPerPortraitSource, setNewPerPortraitSource] = useState('');
  const [perPhotoUploading, setPerPhotoUploading] = useState(false);
  const [generatingPerCardId, setGeneratingPerCardId] = useState<string | null>(null);

  const handleWatermarkLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setWatermarkUploading(true);
    try {
      const logoDataUrl = await compressWatermarkLogoFile(file);
      await updateWatermarkLogo(logoDataUrl);
      showSyncNotice('تم اعتماد لوغو الحماية الجديد لجميع الصور المحملة والمعروضة');
    } catch (err) {
      showSyncNotice(err instanceof Error ? err.message : 'تعذر حفظ شعار الحماية');
    } finally {
      setWatermarkUploading(false);
    }
  };

  const handleResetWatermarkLogo = async () => {
    setWatermarkUploading(true);
    try {
      await updateWatermarkLogo(null);
      showSyncNotice('تمت استعادة شعار النادي الافتراضي لحماية الصور');
    } catch {
      showSyncNotice('تعذر استعادة الشعار الافتراضي');
    } finally {
      setWatermarkUploading(false);
    }
  };

  const handleNewPersonalityPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPerPhotoUploading(true);
    try {
      const comp = await compressImageFile(file, {
        maxWidth: 480,
        maxHeight: 600,
        maxChars: 110000,
        isPortrait: true,
        watermarkLogoUrl,
      });
      setNewPerPortraitSource(comp);
      setNewPerPortrait(comp);
      showSyncNotice('تمت معالجة الصورة الشخصية ودمج لوغو الحماية');
    } catch {
      showSyncNotice('تعذر معالجة الصورة المختارة');
    } finally {
      setPerPhotoUploading(false);
    }
  };

  const handleGenerateNewPersonalityPortrait = async () => {
    if (newPerName.trim().length < 2) {
      showSyncNotice('يرجى إدخال الاسم الكامل للشخصية قبل توليد البورطري');
      return;
    }
    setPerPhotoUploading(true);
    try {
      const source =
        newPerPortraitSource ||
        (!newPerPortrait.startsWith('data:image/jpeg') ? newPerPortrait : '');
      const generated = await generatePersonalityPortraitImage({
        name: newPerName.trim(),
        role: newPerRole.trim() || newPerCategory,
        category: newPerCategory,
        era: newPerEra.trim() || 'تاريخ النادي',
        badge: newPerBadge.trim() || newPerCategory,
        sourceImage: source || undefined,
        watermarkLogoUrl,
      });
      setNewPerPortrait(generated);
      showSyncNotice('تم توليد البورطري في صورة محمية باللوغو بنجاح');
    } catch {
      showSyncNotice('تعذر توليد البورطري حالياً');
    } finally {
      setPerPhotoUploading(false);
    }
  };

  const handleExistingPersonalityPhotoChange = async (
    personalityId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const comp = await compressImageFile(file, {
        maxWidth: 480,
        maxHeight: 600,
        maxChars: 110000,
        isPortrait: true,
        watermarkLogoUrl,
      });
      await updatePersonality(personalityId, { portrait: comp });
      showSyncNotice('تم تحديث الصورة الشخصية بحماية اللوغو');
    } catch {
      showSyncNotice('تعذر تحديث صورة الشخصية');
    }
  };

  const handleGenerateExistingPersonalityPortrait = async (person: ClubPersonality) => {
    setGeneratingPerCardId(person.id);
    try {
      const generated = await generatePersonalityPortraitImage({
        name: person.name,
        role: person.role,
        category: person.category,
        era: person.era,
        badge: person.badge,
        sourceImage: person.portrait || undefined,
        watermarkLogoUrl,
      });
      await updatePersonality(person.id, { portrait: generated });
      showSyncNotice(`تم توليد ونشر بورطري «${person.name}» بنجاح`);
    } catch (err) {
      showSyncNotice(err instanceof Error ? err.message : 'تعذر توليد البورطري');
    } finally {
      setGeneratingPerCardId(null);
    }
  };

  const handleAddPersonalitySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPerName.trim().length < 2 || newPerRole.trim().length < 2) {
      showSyncNotice('يرجى إدخال اسم الشخصية وصفتها في النادي');
      return;
    }
    const parsedHighlights = newPerHighlights
      .split(/[,،\n]/)
      .map((h) => h.trim())
      .filter(Boolean);
    try {
      await addPersonality({
        name: newPerName.trim(),
        role: newPerRole.trim(),
        category: newPerCategory,
        era: newPerEra.trim() || 'تاريخ النادي',
        badge: newPerBadge.trim() || newPerCategory,
        highlights: parsedHighlights.length > 0 ? parsedHighlights : [newPerRole.trim()],
        bio: newPerBio.trim() || newPerRole.trim(),
        portrait: newPerPortrait.trim() || undefined,
      });
      setNewPerName('');
      setNewPerRole('');
      setNewPerEra('');
      setNewPerBadge('');
      setNewPerHighlights('');
      setNewPerBio('');
      setNewPerPortrait('');
      setNewPerPortraitSource('');
      setShowAddPersonality(false);
      showSyncNotice('تمت إضافة الشخصية إلى بوابة شخصيات الفريق بنجاح');
    } catch (err) {
      showSyncNotice(err instanceof Error ? err.message : 'تعذر إضافة الشخصية');
    }
  };

  const handleAdminPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    if (files.length === 1) {
      try {
        const comp = await compressImageFile(files[0], { watermarkLogoUrl });
        setNewPhotoUrl(comp);
        if (!newPhotoTitle) {
          setNewPhotoTitle(files[0].name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
        }
      } catch {
        showSyncNotice('تعذر معالجة الصورة');
      }
    } else {
      showSyncNotice(`جارٍ معالجة ورفع ${files.length} صور مجموعة...`);
      const baseTitle = newPhotoTitle.trim() || 'لقطة النادي';
      const list: Array<Omit<GalleryPhoto, 'id'>> = [];
      for (let i = 0; i < files.length; i++) {
        try {
          const comp = await compressImageFile(files[i], { watermarkLogoUrl });
          list.push({
            title: `${baseTitle} (${i + 1})`,
            category: newPhotoCategory,
            date: newPhotoDate.trim() || '2026',
            location: newPhotoLocation.trim() || 'الملعب البلدي لأصيلة',
            image: comp,
            description: newPhotoDesc.trim() || baseTitle,
            tags: newPhotoTags.split(',').map((t) => t.trim()).filter(Boolean),
          });
        } catch {
          // ignore individual error
        }
      }
      if (list.length > 0) {
        try {
          await addGalleryPhotosBatch(list);
          setNewPhotoUrl('');
          setNewPhotoTitle('');
          setShowAddPhoto(false);
          showSyncNotice(`تم رفع ونشر ${list.length} صور بنجاح في المعرض دفعة واحدة!`);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'تعذر رفع الصور إلى الخادم';
          showSyncNotice(msg);
        }
      }
    }
  };

  // Matches state
  const [matchSearch, setMatchSearch] = useState('');
  const [matchStatusFilter, setMatchStatusFilter] = useState<'all' | 'upcoming' | 'finished'>('all');
  const [showAddMatch, setShowAddMatch] = useState(false);
  const [newOpponent, setNewOpponent] = useState('');
  const [newMatchDate, setNewMatchDate] = useState('الأحد 27 ديسمبر 2026');
  const [newMatchTime, setNewMatchTime] = useState('15:30');
  const [newMatchRound, setNewMatchRound] = useState('الجولة 19');
  const [newIsHome, setNewIsHome] = useState(true);
  const [newMatchAgeGroup, setNewMatchAgeGroup] = useState<'الفريق الأول (الكبار)' | 'الأمل' | 'الشبان' | 'الفتيان' | 'الصغار' | 'البراعم'>('الفريق الأول (الكبار)');
  const [newMatchType, setNewMatchType] = useState<'رسمية' | 'ودية'>('رسمية');
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, { home: string; away: string }>>({});
  const [managingMatchScorersId, setManagingMatchScorersId] = useState<string | null>(null);
  const managingMatchScorers = managingMatchScorersId
    ? matches.find((m) => m.id === managingMatchScorersId) || null
    : null;
  const [newGoalPlayer, setNewGoalPlayer] = useState('');
  const [newGoalMinute, setNewGoalMinute] = useState('45');
  const [newGoalTeam, setNewGoalTeam] = useState<'home' | 'away'>('home');

  const handleAddGoalEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingMatchScorers || !newGoalPlayer.trim()) return;
    const newEvent = {
      minute: Number(newGoalMinute) || 45,
      player: newGoalPlayer.trim(),
      team: newGoalTeam,
      type: 'goal' as const,
    };
    const updatedEvents = [...(managingMatchScorers.events || []), newEvent];
    try {
      await updateMatch(managingMatchScorers.id, { events: updatedEvents });
      setNewGoalPlayer('');
      setNewGoalMinute('45');
      showSyncNotice('تمت إضافة مسجل الهدف ومزامنة الأحداث');
    } catch {
      showSyncNotice('تعذر حفظ الهدف في قاعدة البيانات');
    }
  };

  const handleDeleteGoalEvent = async (index: number) => {
    if (!managingMatchScorers) return;
    const updatedEvents = (managingMatchScorers.events || []).filter((_, i) => i !== index);
    try {
      await updateMatch(managingMatchScorers.id, { events: updatedEvents });
      showSyncNotice('تم حذف الهدف ومزامنة الأحداث');
    } catch {
      showSyncNotice('تعذر حذف الهدف من قاعدة البيانات');
    }
  };


  // Squad / Age Groups state
  const [adminGroupId, setAdminGroupId] = useState('senior');
  const [playerSearch, setPlayerSearch] = useState('');
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerNum, setNewPlayerNum] = useState('18');
  const [newPlayerPos, setNewPlayerPos] = useState<PlayerPosition>('وسط ميدان');
  const [newPlayerMeta, setNewPlayerMeta] = useState('2006');
  const [newPlayerGoals, setNewPlayerGoals] = useState('0');
  const [newPlayerPortrait, setNewPlayerPortrait] = useState('');
  const [playerPhotoUploading, setPlayerPhotoUploading] = useState(false);
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});

  // News state
  const [newsSearch, setNewsSearch] = useState('');
  const [showAddNews, setShowAddNews] = useState(false);
  const [newNewsTitle, setNewNewsTitle] = useState('');
  const [newNewsExcerpt, setNewNewsExcerpt] = useState('');
  const [newNewsImage, setNewNewsImage] = useState('');
  const [newNewsImages, setNewNewsImages] = useState<string[]>([]);
  const [newsImageUploading, setNewsImageUploading] = useState(false);

  const [newsSubmitting, setNewsSubmitting] = useState(false);
  const [confirmClearGallery, setConfirmClearGallery] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const handleNewsImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 8 - newNewsImages.length);
    if (remainingSlots === 0) {
      showSyncNotice('الحد الأقصى لصور الخبر الواحد هو 8 صور');
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    setNewsImageUploading(true);
    try {
      const added: string[] = [];
      for (const f of filesToProcess) {
        try {
          const comp = await compressImageFile(f, {
            maxWidth: 640,
            maxHeight: 480,
            maxChars: 70000,
            watermarkLogoUrl,
          });
          added.push(comp);
        } catch {
          // ignore
        }
      }
      if (added.length > 0) {
        setNewNewsImages((prev) => [...prev, ...added].slice(0, 8));
        if (!newNewsImage) {
          setNewNewsImage(added[0]);
        }
        showSyncNotice(`تمت معالجة وإرفاق ${added.length} صور للخبر`);
      }
    } catch {
      showSyncNotice('تعذر معالجة بعض الصور');
    } finally {
      setNewsImageUploading(false);
    }
  };

  // Inbox state
  const [inboxSubTab, setInboxSubTab] = useState<'registrations' | 'messages'>('registrations');
  const [inboxSearch, setInboxSearch] = useState('');
  const [regStatusFilter, setRegStatusFilter] = useState<'الكل' | RegistrationStatus>('الكل');

  const pendingRegCount = registrations.filter((r) => r.status === 'قيد المراجعة').length;
  const unreadMsgCount = messages.filter((m) => m.status === 'جديد').length;
  const totalAlerts = pendingRegCount + unreadMsgCount;
  const ourStanding = standings.find((s) => s.isOurClub) || standings[0];

  const filteredMatches = matches.filter((m) => {
    const matchesStatus = matchStatusFilter === 'all' || m.status === matchStatusFilter;
    const q = matchSearch.trim();
    const matchesQuery =
      !q ||
      m.homeTeam.includes(q) ||
      m.awayTeam.includes(q) ||
      m.round.includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleAddMatchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newOpponent.trim().length < 2) return;
    const baseCompetition = COMPETITION_BY_MATCH_AGE_GROUP[newMatchAgeGroup];
    const competition =
      newMatchType === 'ودية' ? `مباراة ودية · ${baseCompetition}` : baseCompetition;
    try {
      await addMatch({
        competition,
        round: newMatchRound.trim() || 'مباراة مبرمجة',
        date: newMatchDate.trim() || 'الأحد القادم',
        time: newMatchTime.trim() || '15:30',
        stadium: newIsHome ? 'الملعب البلدي لأصيلة' : `ملعب ${newOpponent.trim()}`,
        homeTeam: newIsHome ? 'الشباب الأصيلي' : newOpponent.trim(),
        awayTeam: newIsHome ? newOpponent.trim() : 'الشباب الأصيلي',
        status: 'upcoming',
        isHomeGame: newIsHome,
        referee: 'يعين لاحقاً',
        ageGroup: newMatchAgeGroup,
        matchType: newMatchType,
      });
      setNewOpponent('');
      setShowAddMatch(false);
      showSyncNotice('تمت إضافة المباراة ومزامنتها مع قاعدة البيانات');
    } catch (err) {
      showSyncNotice(err instanceof Error ? err.message : 'تعذر إضافة المباراة في قاعدة البيانات');
    }
  };

  const handleSaveScore = async (id: string, defaultHome = 0, defaultAway = 0) => {
    const draft = scoreDrafts[id];
    const h = draft ? Number(draft.home) : defaultHome;
    const a = draft ? Number(draft.away) : defaultAway;
    if (Number.isNaN(h) || Number.isNaN(a) || h < 0 || a < 0) return;
    try {
      await updateMatchScore(id, h, a);
      showSyncNotice('تم تحديث نتيجة المباراة ومزامنتها بنجاح');
    } catch (err) {
      showSyncNotice(err instanceof Error ? err.message : 'تعذر حفظ نتيجة المباراة في قاعدة البيانات');
    }
  };

  const handleNewPlayerPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPlayerPhotoUploading(true);
    try {
      const comp = await compressImageFile(
        file,
        adminGroupId === 'senior'
          ? { maxWidth: 320, maxHeight: 320, maxChars: 75000, isPortrait: true, watermarkLogoUrl }
          : { maxWidth: 200, maxHeight: 200, maxChars: 22000, isPortrait: true, watermarkLogoUrl }
      );
      setNewPlayerPortrait(comp);
      showSyncNotice('تمت معالجة صورة اللاعب');
    } catch {
      showSyncNotice('تعذر معالجة صورة اللاعب');
    } finally {
      setPlayerPhotoUploading(false);
    }
  };

  const handleExistingSeniorPhotoChange = async (
    playerId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const comp = await compressImageFile(file, {
        maxWidth: 320,
        maxHeight: 320,
        maxChars: 75000,
        isPortrait: true,
        watermarkLogoUrl,
      });
      await updateSeniorPlayer(playerId, { portrait: comp });
      showSyncNotice('تم تحديث صورة اللاعب ومزامنتها');
    } catch {
      showSyncNotice('تعذر حفظ صورة اللاعب');
    }
  };

  const handleExistingYouthPhotoChange = async (
    groupId: string,
    talent: {
      number?: number;
      name: string;
      position: PlayerPosition;
      birthYear?: number;
      portrait?: string;
      appearances: number;
      goals: number;
      note: string;
    },
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const comp = await compressImageFile(file, {
        maxWidth: 200,
        maxHeight: 200,
        maxChars: 22000,
        isPortrait: true,
        watermarkLogoUrl,
      });
      await updateYouthTalent(groupId, talent.name, { ...talent, portrait: comp });
      showSyncNotice('تم تحديث صورة اللاعب ومزامنتها');
    } catch {
      showSyncNotice('تعذر حفظ صورة اللاعب');
    }
  };

  const parseGoalsInput = (raw: string | undefined, fallback = 0): number => {
    const parsed = Math.floor(Number(raw));
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(0, Math.min(500, parsed));
  };

  const handleSaveSeniorGoals = async (player: Player, overrideValue?: number) => {
    const draftKey = `senior:${player.id}`;
    const targetGoals =
      overrideValue !== undefined
        ? Math.max(0, Math.min(500, Math.floor(overrideValue)))
        : parseGoalsInput(goalDrafts[draftKey], player.goals);

    setGoalDrafts((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });

    if (targetGoals === player.goals) return;
    try {
      await updateSeniorPlayer(player.id, { goals: targetGoals });
      showSyncNotice(`تم تحديث أهداف ${player.name} (${targetGoals})`);
    } catch {
      showSyncNotice('تعذر حفظ عدد الأهداف في قاعدة البيانات');
    }
  };

  const handleSaveYouthGoals = async (
    groupId: string,
    talent: {
      number?: number;
      name: string;
      position: PlayerPosition;
      birthYear?: number;
      portrait?: string;
      appearances: number;
      goals: number;
      note: string;
    },
    draftKey: string,
    overrideValue?: number
  ) => {
    const targetGoals =
      overrideValue !== undefined
        ? Math.max(0, Math.min(500, Math.floor(overrideValue)))
        : parseGoalsInput(goalDrafts[draftKey], talent.goals);

    setGoalDrafts((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });

    if (targetGoals === talent.goals) return;
    try {
      await updateYouthTalent(groupId, talent.name, { ...talent, goals: targetGoals });
      showSyncNotice(`تم تحديث أهداف ${talent.name} (${targetGoals})`);
    } catch {
      showSyncNotice('تعذر حفظ عدد الأهداف في قاعدة البيانات');
    }
  };

  const handleAddPlayerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPlayerName.trim().length < 3) return;
    const num = Number(newPlayerNum) || 99;
    const initialGoals = parseGoalsInput(newPlayerGoals, 0);
    try {
      if (adminGroupId === 'senior') {
        await addSeniorPlayer({
          name: newPlayerName.trim(),
          position: newPlayerPos,
          roleLabel: newPlayerPos,
          preferredFoot: 'اليمنى',
          appearances: 0,
          goals: initialGoals,
          assists: 0,
          ...(newPlayerPortrait ? { portrait: newPlayerPortrait } : {}),
          bio: 'لاعب مضاف حديثاً عبر لوحة تحكم الإدارة.',
        });
      } else {
        await addYouthTalent(adminGroupId, {
          ...(adminGroupId !== 'u19' ? { number: num } : {}),
          name: newPlayerName.trim(),
          position: newPlayerPos,
          ...(adminGroupId !== 'u19'
            ? { birthYear: Number(newPlayerMeta) > 1990 ? Number(newPlayerMeta) : 2008 }
            : {}),
          ...(newPlayerPortrait ? { portrait: newPlayerPortrait } : {}),
          appearances: 0,
          goals: initialGoals,
          note: 'مضاف عبر الإدارة التقنية',
        });
      }
      setNewPlayerName('');
      setNewPlayerGoals('0');
      setNewPlayerPortrait('');
      setShowAddPlayer(false);
      showSyncNotice('تمت إضافة اللاعب ومزامنته بنجاح');
    } catch {
      showSyncNotice('تعذر حفظ اللاعب في قاعدة البيانات');
    }
  };

  const handleAddNewsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newsSubmitting) return;

    const cleanTitle = newNewsTitle.trim();
    const cleanText = newNewsExcerpt.trim();
    if (cleanTitle.length < 3 || cleanText.length < 5) {
      showSyncNotice('يرجى إدخال عنوان (3 أحرف على الأقل) ونص واضح للخبر');
      return;
    }

    const rawUrl = newNewsImage.trim();
    if (rawUrl && !isSafeImageUrl(rawUrl)) {
      showSyncNotice('يرجى إدخال رابط صورة آمن وصالح (https://).');
      return;
    }
    if (rawUrl && rawUrl.length > 480000) {
      showSyncNotice('حجم الصورة المرفقة كبير جداً، يرجى رفعها من الجهاز ليتم ضغطها تلقائياً');
      return;
    }

    const combinedImages = Array.from(
      new Set([
        ...newNewsImages.filter((u) => isSafeImageUrl(u) && u.length <= 480000),
        ...(rawUrl ? [rawUrl] : []),
      ])
    ).slice(0, 8);
    const primaryImg = rawUrl || combinedImages[0] || undefined;

    const paragraphs = cleanText
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const shortExcerpt =
      cleanText.length > 450 ? `${cleanText.slice(0, 447)}...` : cleanText;

    setNewsSubmitting(true);
    try {
      await addNewsArticle({
        category: 'أخبار النادي',
        date: '07 ديسمبر 2026',
        readTime: 'دقيقتان قراءة',
        title: cleanTitle.slice(0, 200),
        excerpt: shortExcerpt,
        body: paragraphs.length > 0 ? paragraphs : [cleanText],
        image: primaryImg,
        images: combinedImages.length > 0 ? combinedImages : undefined,
        featured: false,
      });
      setNewNewsTitle('');
      setNewNewsExcerpt('');
      setNewNewsImage('');
      setNewNewsImages([]);
      setShowAddNews(false);
      showSyncNotice('تم نشر الخبر وصوره بنجاح في بوابة الأخبار');
    } catch {
      showSyncNotice('تعذر حفظ الخبر في قاعدة البيانات. تحقق من الصلاحيات أو الاتصال');
    } finally {
      setNewsSubmitting(false);
    }
  };

  const handleAddPhotoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newPhotoTitle.trim() || !newPhotoUrl.trim()) return;
    if (!isSafeImageUrl(newPhotoUrl.trim())) {
      showSyncNotice('يرجى إدخال رابط صورة آمن وصالح (https://).');
      return;
    }
    if (newPhotoUrl.trim().length > 480000) {
      showSyncNotice('حجم الصورة كبير جداً، يرجى استخدام أداة الرفع ليتم ضغطها تلقائياً');
      return;
    }
    try {
      await addGalleryPhoto({
        title: newPhotoTitle.trim().slice(0, 200),
        category: newPhotoCategory,
        date: (newPhotoDate.trim() || '2026').slice(0, 60),
        location: (newPhotoLocation.trim() || 'الملعب البلدي لأصيلة').slice(0, 120),
        image: newPhotoUrl.trim(),
        description: (newPhotoDesc.trim() || newPhotoTitle.trim()).slice(0, 1000),
        tags: newPhotoTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 20),
      });
      setNewPhotoTitle('');
      setNewPhotoUrl('');
      setNewPhotoDesc('');
      setShowAddPhoto(false);
      showSyncNotice('تمت إضافة الصورة ومزامنتها مع المعرض فورياً');
    } catch (err) {
      showSyncNotice(
        err instanceof Error && err.message ? err.message : 'تعذر حفظ الصورة في قاعدة البيانات'
      );
    }
  };

  const activeGroup = ageGroups.find((g) => g.id === adminGroupId) || ageGroups[0];

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'matches', label: 'المباريات والترتيب', icon: Calendar },
    { id: 'squad', label: 'الفئات السنية', icon: Users },
    { id: 'news', label: 'إدارة الأخبار', icon: FileText },
    { id: 'gallery', label: 'معرض الصور', icon: Camera, count: galleryPhotos.length },
    { id: 'personalities', label: 'شخصيات الفريق', icon: Crown, count: personalities.length },
    { id: 'inbox', label: 'المدرسة والرسائل', icon: Inbox, count: totalAlerts },
  ];

  const filteredRegistrations = registrations.filter((r) => {
    const okStatus = regStatusFilter === 'الكل' || r.status === regStatusFilter;
    const q = inboxSearch.trim();
    const okQuery =
      !q || r.playerName.includes(q) || r.guardianName.includes(q) || r.referenceCode.includes(q);
    return okStatus && okQuery;
  });

  const filteredMessages = messages.filter((m) => {
    const q = inboxSearch.trim();
    return (
      !q || m.fullName.includes(q) || m.subject.includes(q) || m.referenceCode.includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#171717] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#140407]/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar (260px fixed width on desktop) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-[260px] bg-[#1A0509] text-white flex flex-col justify-between transition-transform duration-150 lg:static lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between gap-3 pb-5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-10 rounded-md bg-white p-1 shrink-0">
                <img
                  src={CLUB_IMAGES.clubCrest}
                  alt="شعار النادي"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="font-display text-sm font-bold text-white leading-tight">
                  إدارة الشباب الأصيلي
                </div>
                <div className="text-[11px] text-red-200">لوحة التحكم الرسمية</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="إغلاق القائمة"
              className="lg:hidden p-1.5 rounded-md text-neutral-300 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav aria-label="أقسام لوحة التحكم" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#C8102E] text-white'
                      : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="font-mono tabular-nums text-xs font-bold text-red-200">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/10 space-y-2.5">
          {user?.email && (
            <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10">
              <div className="text-[11px] text-red-200">حساب الإدارة</div>
              <div className="text-xs font-mono text-white truncate" dir="ltr">
                {user.email}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة للموقع العام</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void signOutAdmin();
              onExitAdmin();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-red-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تسجيل الخروج</span>
          </button>
          {confirmResetAll ? (
            <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-400/30 space-y-2">
              <p className="text-[11px] text-red-100 text-center">
                تأكيد إفراغ جميع معطيات النادي؟
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmResetAll(false);
                    try {
                      await resetAllData();
                      showSyncNotice('تمت إعادة ضبط جميع المعطيات بنجاح');
                    } catch {
                      showSyncNotice('تعذر إعادة ضبط المعطيات');
                    }
                  }}
                  className="flex-1 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                >
                  تأكيد الإفراغ
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(false)}
                  className="flex-1 py-1.5 text-xs font-semibold text-neutral-200 bg-white/10 hover:bg-white/20 rounded cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetAll(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-neutral-300 hover:text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إفراغ جميع البيانات</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-neutral-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح قائمة لوحة التحكم"
              className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-neutral-500">لوحة التحكم</span>
              <span className="text-neutral-300">/</span>
              <h1 className="font-display font-bold text-[#171717]">
                {TAB_LABELS[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const ok = await refreshClubData(true);
                showSyncNotice(
                  ok
                    ? 'تم تحديث جميع معطيات النادي وإعادة مزامنة الاتصال المباشر'
                    : 'تعذر التحديث السحابي حالياً، تم الإبقاء على أحدث نسخة محفوظة'
                );
              }}
              disabled={isRefreshing}
              title="تحديث المعطيات"
              aria-label="تحديث المعطيات"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-neutral-200 text-neutral-700 hover:border-[#C8102E] hover:text-[#C8102E] hover:bg-red-50/50 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#C8102E]' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-[#C8102E] border border-[#C8102E]/30 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              معاينة الموقع العام
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-8">
          {quotaExceeded && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3">
              <p className="leading-relaxed">
                تم بلوغ الحد اليومي المجاني لقراءات Firestore. يعمل التطبيق حالياً عبر الذاكرة المحلية دون انقطاع، وستُعاد المزامنة السحابية تلقائياً عند تجديد الحصة اليومية (منتصف الليل بتوقيت المحيط الهادئ) أو عند الترقية.
              </p>
              <a
                href="https://console.firebase.google.com/project/organic-harbor-65gvv/firestore/databases/ai-studio-9fbce8c9-cf15-4c1f-988e-ebb59c9cf23b/data?openUpgradeDialog=true"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg bg-amber-800 hover:bg-amber-900 text-white font-semibold text-xs whitespace-nowrap"
              >
                إدارة خطة قاعدة البيانات
              </a>
            </div>
          )}
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <dt className="text-xs text-neutral-500">الترتيب والنقاط</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold text-[#C8102E] mt-1">
                    {ourStanding ? `#${ourStanding.rank} · ${ourStanding.points} ن` : '—'}
                  </dd>
                </div>
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <dt className="text-xs text-neutral-500">المباريات المسجلة</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold text-[#171717] mt-1">
                    {matches.length}
                  </dd>
                </div>
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <dt className="text-xs text-neutral-500">طلبات مدرسة النادي قيد المراجعة</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold text-[#D97706] mt-1">
                    {pendingRegCount}
                  </dd>
                </div>
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <dt className="text-xs text-neutral-500">رسائل تواصل جديدة</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold text-[#171717] mt-1">
                    {unreadMsgCount}
                  </dd>
                </div>
              </dl>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#171717]">
                      آخر طلبات التسجيل في مدرسة النادي
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setInboxSubTab('registrations');
                        setActiveTab('inbox');
                      }}
                      className="text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                          <th className="py-2.5 font-medium">اللاعب</th>
                          <th className="py-2.5 font-medium">الفئة</th>
                          <th className="py-2.5 font-medium">الحالة</th>
                          <th className="py-2.5 font-medium text-left">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {registrations.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-xs text-neutral-500">
                              لا توجد طلبات مسجلة حالياً.
                            </td>
                          </tr>
                        ) : (
                        registrations.slice(0, 4).map((reg) => (
                          <tr key={reg.id} className="hover:bg-neutral-50">
                            <td className="py-3 font-semibold text-[#171717]">
                              {reg.playerName}
                            </td>
                            <td className="py-3 text-xs text-neutral-600">
                              {reg.category.split('(')[0].trim()}
                            </td>
                            <td className="py-3 text-xs font-semibold">
                              <span
                                className={
                                  reg.status === 'مقبول'
                                    ? 'text-[#16A34A]'
                                    : reg.status === 'مؤجل'
                                      ? 'text-[#C8102E]'
                                      : 'text-[#D97706]'
                                }
                              >
                                {reg.status}
                              </span>
                            </td>
                            <td className="py-3 text-left">
                              {reg.status !== 'مقبول' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await updateRegistrationStatus(reg.id, 'مقبول');
                                      showSyncNotice('تمت مزامنة حالة طلب التسجيل');
                                    } catch (err) {
                                      showSyncNotice(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب في قاعدة البيانات');
                                    }
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold text-[#16A34A] border border-emerald-200 hover:bg-emerald-50 rounded-md cursor-pointer"
                                >
                                  قبول
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#171717]">
                      رسائل التواصل الواردة
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setInboxSubTab('messages');
                        setActiveTab('inbox');
                      }}
                      className="text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
                    >
                      فتح البريد
                    </button>
                  </div>
                  <div className="divide-y divide-neutral-100">
                    {messages.length === 0 ? (
                      <p className="py-6 text-center text-xs text-neutral-500">
                        لا توجد رسائل واردة حالياً.
                      </p>
                    ) : (
                    messages.slice(0, 3).map((msg) => (
                      <div key={msg.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#171717]">{msg.fullName}</span>
                          <span
                            className={`font-semibold ${
                              msg.status === 'جديد' ? 'text-[#C8102E]' : 'text-[#16A34A]'
                            }`}
                          >
                            {msg.status}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-600 line-clamp-2">{msg.message}</p>
                      </div>
                    ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MATCHES & STANDINGS */}
          {activeTab === 'matches' && (
            <div className="space-y-8">
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="relative min-w-[220px] flex-1 max-w-xs">
                      <Search
                        className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={matchSearch}
                        onChange={(e) => setMatchSearch(e.target.value)}
                        placeholder="بحث عن فريق أو جولة..."
                        className="w-full pr-9 pl-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      />
                    </div>

                    <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                      {[
                        { id: 'all', label: 'الكل' },
                        { id: 'upcoming', label: 'القادمة' },
                        { id: 'finished', label: 'المنتهية' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            setMatchStatusFilter(f.id as 'all' | 'upcoming' | 'finished')
                          }
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            matchStatusFilter === f.id
                              ? 'bg-white text-[#C8102E] shadow-xs'
                              : 'text-neutral-600'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAddMatch((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>إضافة مباراة</span>
                  </button>
                </div>

                {showAddMatch && (
                  <form
                    onSubmit={handleAddMatchSubmit}
                    className="p-4 rounded-lg bg-[#FAFAFA] border border-neutral-200 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
                  >
                    <div className="sm:col-span-2 space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الفريق المنافس
                      </label>
                      <input
                        type="text"
                        required
                        value={newOpponent}
                        onChange={(e) => setNewOpponent(e.target.value)}
                        placeholder="مثال: وداد طنجة"
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الفئة السنية
                      </label>
                      <select
                        value={newMatchAgeGroup}
                        onChange={(e) => setNewMatchAgeGroup(e.target.value as MatchAgeGroup)}
                        className="w-full px-3 py-2 text-xs bg-white border border-neutral-300 rounded-lg"
                      >
                        <option value="الفريق الأول (الكبار)">الفريق الأول (الكبار)</option>
                        <option value="الأمل">الأمل</option>
                        <option value="الشبان">الشبان</option>
                        <option value="الفتيان">الفتيان</option>
                        <option value="الصغار">الصغار</option>
                        <option value="البراعم">البراعم</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        نوع المباراة
                      </label>
                      <select
                        value={newMatchType}
                        onChange={(e) =>
                          setNewMatchType(e.target.value as 'رسمية' | 'ودية')
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-neutral-300 rounded-lg"
                      >
                        <option value="رسمية">رسمية</option>
                        <option value="ودية">ودية</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الجولة / المناسبة
                      </label>
                      <input
                        type="text"
                        value={newMatchRound}
                        onChange={(e) => setNewMatchRound(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        التوقيت
                      </label>
                      <input
                        type="text"
                        value={newMatchTime}
                        onChange={(e) => setNewMatchTime(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg font-mono focus:outline-none focus:border-[#C8102E]"
                      />
                    </div>
                    <div className="flex items-center gap-2 sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => setNewIsHome((p) => !p)}
                        className="px-3 py-2 text-xs font-semibold border border-neutral-300 bg-white rounded-lg cursor-pointer"
                      >
                        {newIsHome ? 'بأصيلة' : 'خارج الميدان'}
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
                      >
                        حفظ المباراة
                      </button>
                    </div>
                    <div className="sm:col-span-4 flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={newMatchDate}
                        onChange={(e) => setNewMatchDate(e.target.value)}
                        aria-label="تاريخ المباراة"
                        className="w-full sm:w-64 px-3 py-1.5 text-xs bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      />
                      <span className="text-xs text-neutral-600">
                        المنافسة:{' '}
                        <strong className="text-[#171717]">
                          {newMatchType === 'ودية'
                            ? `مباراة ودية · ${COMPETITION_BY_MATCH_AGE_GROUP[newMatchAgeGroup]}`
                            : COMPETITION_BY_MATCH_AGE_GROUP[newMatchAgeGroup]}
                        </strong>
                      </span>
                    </div>
                  </form>
                )}

                {filteredMatches.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-neutral-300 rounded-lg space-y-3">
                    <p className="text-sm text-neutral-600">لا توجد مباريات مطابقة لنتائج البحث.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setMatchSearch('');
                        setMatchStatusFilter('all');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-[#C8102E] border border-[#C8102E]/30 rounded-lg cursor-pointer"
                    >
                      إظهار جميع المباريات
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                          <th className="py-2.5 font-medium">الجولة والتاريخ</th>
                          <th className="py-2.5 font-medium">المواجهة</th>
                          <th className="py-2.5 font-medium">الحالة</th>
                          <th className="py-2.5 font-medium">النتيجة</th>
                          <th className="py-2.5 font-medium text-left">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredMatches.map((m) => {
                          const draft = scoreDrafts[m.id] || {
                            home: String(m.homeScore ?? 0),
                            away: String(m.awayScore ?? 0),
                          };
                          return (
                            <tr key={m.id} className="hover:bg-neutral-50">
                              <td className="py-3">
                                <div className="font-semibold text-[#171717] text-xs">{m.round}</div>
                                <div className="text-xs text-neutral-500">{m.date}</div>
                              </td>
                              <td className="py-3 font-medium text-[#171717]">
                                {m.homeTeam} ضد {m.awayTeam}
                              </td>
                              <td className="py-3 text-xs font-semibold">
                                <span
                                  className={
                                    m.status === 'finished' ? 'text-[#16A34A]' : 'text-[#D97706]'
                                  }
                                >
                                  {m.status === 'finished' ? 'منتهية' : 'مبرمجة'}
                                </span>
                              </td>
                              <td className="py-3">
                                <div className="inline-flex items-center gap-1.5" dir="ltr">
                                  <input
                                    type="number"
                                    min={0}
                                    value={draft.home}
                                    onChange={(e) =>
                                      setScoreDrafts((prev) => ({
                                        ...prev,
                                        [m.id]: { ...draft, home: e.target.value },
                                      }))
                                    }
                                    className="w-12 px-1.5 py-1 text-center text-xs font-mono tabular-nums border border-neutral-300 rounded"
                                    aria-label="أهداف المستضيف"
                                  />
                                  <span className="text-neutral-400">-</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={draft.away}
                                    onChange={(e) =>
                                      setScoreDrafts((prev) => ({
                                        ...prev,
                                        [m.id]: { ...draft, away: e.target.value },
                                      }))
                                    }
                                    className="w-12 px-1.5 py-1 text-center text-xs font-mono tabular-nums border border-neutral-300 rounded"
                                    aria-label="أهداف الضيف"
                                  />
                                </div>
                              </td>
                              <td className="py-3 text-left">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setManagingMatchScorersId(m.id)}
                                    className="px-2.5 py-1 text-xs font-semibold text-[#C8102E] border border-red-200 hover:bg-red-50 rounded-md cursor-pointer whitespace-nowrap"
                                  >
                                    الأهداف ({m.events?.filter(e => e.type === 'goal').length || 0})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveScore(m.id, m.homeScore ?? 0, m.awayScore ?? 0)}
                                    className="px-2.5 py-1 text-xs font-semibold text-[#171717] border border-neutral-300 hover:bg-neutral-100 rounded-md cursor-pointer"
                                  >
                                    تحديث
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await deleteMatch(m.id);
                                        showSyncNotice('تم حذف المباراة ومزامنة القائمة');
                                      } catch (err) {
                                        showSyncNotice(err instanceof Error ? err.message : 'تعذر حذف المباراة من قاعدة البيانات');
                                      }
                                    }}
                                    aria-label="حذف المباراة"
                                    className="p-1.5 text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Standings Quick Editor */}
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#171717]">
                  تحديث نقاط جدول الترتيب
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                        <th className="py-2 font-medium w-8">#</th>
                        <th className="py-2 font-medium">الفريق</th>
                        <th className="py-2 font-medium text-center">النقاط</th>
                        <th className="py-2 font-medium text-left">تعديل النقاط</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {standings.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-xs text-neutral-500">
                            جدول الترتيب فارغ حالياً.
                          </td>
                        </tr>
                      ) : (
                      standings.map((row) => (
                        <tr
                          key={row.team}
                          className={row.isOurClub ? 'bg-red-50/60 font-semibold' : ''}
                        >
                          <td className="py-2.5 font-mono tabular-nums text-xs">{row.rank}</td>
                          <td className="py-2.5">{row.team}</td>
                          <td className="py-2.5 text-center font-mono tabular-nums font-bold text-[#C8102E]">
                            {row.points}
                          </td>
                          <td className="py-2.5 text-left">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await updateStandingPoints(row.team, 3);
                                    showSyncNotice(`تمت مزامنة نقاط ${row.team}`);
                                  } catch (err) {
                                    showSyncNotice(err instanceof Error ? err.message : 'تعذر تحديث النقاط في قاعدة البيانات');
                                  }
                                }}
                                className="px-2 py-1 text-xs font-mono tabular-nums border border-neutral-300 hover:bg-neutral-100 rounded cursor-pointer"
                              >
                                +3
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await updateStandingPoints(row.team, 1);
                                    showSyncNotice(`تمت مزامنة نقاط ${row.team}`);
                                  } catch (err) {
                                    showSyncNotice(err instanceof Error ? err.message : 'تعذر تحديث النقاط في قاعدة البيانات');
                                  }
                                }}
                                className="px-2 py-1 text-xs font-mono tabular-nums border border-neutral-300 hover:bg-neutral-100 rounded cursor-pointer"
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await updateStandingPoints(row.team, -1);
                                    showSyncNotice(`تمت مزامنة نقاط ${row.team}`);
                                  } catch (err) {
                                    showSyncNotice(err instanceof Error ? err.message : 'تعذر تحديث النقاط في قاعدة البيانات');
                                  }
                                }}
                                className="px-2 py-1 text-xs font-mono tabular-nums border border-neutral-300 hover:bg-neutral-100 rounded cursor-pointer"
                              >
                                -1
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SQUAD & AGE GROUPS */}
          {activeTab === 'squad' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100 rounded-lg">
                  {ageGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setAdminGroupId(g.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        adminGroupId === g.id
                          ? 'bg-[#C8102E] text-white'
                          : 'text-neutral-600 hover:text-[#171717]'
                      }`}
                    >
                      {g.shortLabel}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={playerSearch}
                      onChange={(e) => setPlayerSearch(e.target.value)}
                      placeholder="بحث عن لاعب..."
                      className="pr-9 pl-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddPlayer((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>إضافة لاعب</span>
                  </button>
                </div>
              </div>

              {activeGroup && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#FAFAFA] border border-neutral-200 text-xs">
                  <span className="font-semibold text-[#171717]">{activeGroup.label}</span>
                  <span className="font-semibold text-[#C8102E]">{activeGroup.competition}</span>
                </div>
              )}

              {showAddPlayer && (
                <form
                  onSubmit={handleAddPlayerSubmit}
                  className="p-4 rounded-lg bg-[#FAFAFA] border border-neutral-200 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
                >
                  <div className="space-y-1">
                    <span className="block text-xs font-semibold text-neutral-700">الصورة</span>
                    <div className="flex items-center gap-2">
                      <label className="relative w-12 h-12 rounded-lg border-2 border-dashed border-neutral-300 hover:border-[#C8102E] bg-white overflow-hidden flex items-center justify-center cursor-pointer shrink-0">
                        {sanitizeImageUrl(newPlayerPortrait) ? (
                          <img
                            src={sanitizeImageUrl(newPlayerPortrait)}
                            alt="معاينة صورة اللاعب"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <Camera className="w-4 h-4 text-neutral-400" aria-hidden="true" />
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={playerPhotoUploading}
                          onChange={handleNewPlayerPhotoChange}
                          className="sr-only"
                          aria-label="اختيار صورة اللاعب"
                        />
                      </label>
                      {newPlayerPortrait && (
                        <button
                          type="button"
                          onClick={() => setNewPlayerPortrait('')}
                          aria-label="إزالة الصورة المختارة"
                          className="p-1 text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-xs font-semibold text-neutral-700">
                      اسم اللاعب
                    </label>
                    <input
                      type="text"
                      required
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      placeholder="الاسم الكامل"
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-neutral-700">
                      المركز
                    </label>
                    <select
                      value={newPlayerPos}
                      onChange={(e) => setNewPlayerPos(e.target.value as PlayerPosition)}
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                    >
                      <option value="حارس مرمى">حارس مرمى</option>
                      <option value="مدافع">مدافع</option>
                      <option value="وسط ميدان">وسط ميدان</option>
                      <option value="مهاجم">مهاجم</option>
                    </select>
                  </div>
                  {adminGroupId !== 'u19' && adminGroupId !== 'senior' && (
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الرقم / الميلاد
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          value={newPlayerNum}
                          onChange={(e) => setNewPlayerNum(e.target.value)}
                          className="w-16 px-2 py-2 text-sm bg-white border border-neutral-300 rounded-lg font-mono"
                          aria-label="رقم القميص"
                        />
                        <input
                          type="number"
                          value={newPlayerMeta}
                          onChange={(e) => setNewPlayerMeta(e.target.value)}
                          className="w-20 px-2 py-2 text-sm bg-white border border-neutral-300 rounded-lg font-mono"
                          aria-label="سنة الميلاد"
                        />
                      </div>
                    </div>
                  )}
                  <div className="space-y-1">
                    <label
                      htmlFor="new-player-goals"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      الأهداف المسجلة
                    </label>
                    <input
                      id="new-player-goals"
                      type="number"
                      min={0}
                      max={500}
                      value={newPlayerGoals}
                      onChange={(e) => setNewPlayerGoals(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg font-mono"
                      aria-label="الأهداف المسجلة"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={playerPhotoUploading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    إضافة للفئة
                  </button>
                </form>
              )}

              {adminGroupId === 'senior' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                        <th className="py-2.5 font-medium">الصورة واللاعب</th>
                        <th className="py-2.5 font-medium">المركز</th>
                        <th className="py-2.5 font-medium text-center">مباريات</th>
                        <th className="py-2.5 font-medium text-center">الأهداف المسجلة</th>
                        <th className="py-2.5 font-medium text-left">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {squadPlayers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-xs text-neutral-500">
                            لا يوجد لاعبون مسجلون في الفريق الأول حالياً.
                          </td>
                        </tr>
                      ) : (
                      squadPlayers
                        .filter((p) => !playerSearch.trim() || p.name.includes(playerSearch.trim()))
                        .map((player) => {
                          const draftKey = `senior:${player.id}`;
                          const draftVal = goalDrafts[draftKey] ?? String(player.goals);
                          const isDirty =
                            draftKey in goalDrafts &&
                            parseGoalsInput(draftVal, player.goals) !== player.goals;
                          return (
                          <tr key={player.id} className="hover:bg-neutral-50">
                            <td className="py-2.5">
                              <div className="flex items-center gap-3">
                                <label
                                  title="اضغط لإضافة أو تغيير صورة اللاعب"
                                  className="relative group w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-neutral-200 bg-neutral-100 flex items-center justify-center cursor-pointer"
                                >
                                  {sanitizeImageUrl(player.portrait) ? (
                                    <img
                                      src={sanitizeImageUrl(player.portrait)}
                                      alt={player.name}
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <User className="w-5 h-5 text-neutral-400" aria-hidden="true" />
                                  )}
                                  <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Camera className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => handleExistingSeniorPhotoChange(player.id, e)}
                                    className="sr-only"
                                    aria-label={`تغيير صورة ${player.name}`}
                                  />
                                </label>
                                <span className="font-semibold text-[#171717]">{player.name}</span>
                              </div>
                            </td>
                            <td className="py-3 text-xs text-neutral-600">{player.position}</td>
                            <td className="py-3 text-center font-mono tabular-nums text-xs">
                              {player.appearances}
                            </td>
                            <td className="py-3 text-center">
                              <div className="inline-flex items-center justify-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setGoalDrafts((prev) => ({
                                      ...prev,
                                      [draftKey]: e.target.value,
                                    }))
                                  }
                                  onBlur={() => void handleSaveSeniorGoals(player)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveSeniorGoals(player);
                                    }
                                  }}
                                  aria-label={`عدد الأهداف المسجلة للاعب ${player.name}`}
                                  className="w-16 px-2 py-1 text-center font-mono tabular-nums font-bold text-xs bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-[#C8102E]"
                                />
                                {isDirty && (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => void handleSaveSeniorGoals(player)}
                                    title="حفظ الأهداف"
                                    aria-label={`حفظ أهداف ${player.name}`}
                                    className="p-1 rounded bg-[#C8102E] text-white hover:bg-[#A00D24] cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-left">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await incrementSeniorPlayerGoal(player.id);
                                      showSyncNotice(`تم تحديث أهداف ${player.name}`);
                                    } catch (err) {
                                      showSyncNotice(err instanceof Error ? err.message : 'تعذر حفظ عدد الأهداف في قاعدة البيانات');
                                    }
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded cursor-pointer"
                                >
                                  +1 هدف
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await deleteSeniorPlayer(player.id);
                                      showSyncNotice('تم حذف اللاعب ومزامنة القائمة');
                                    } catch (err) {
                                      showSyncNotice(err instanceof Error ? err.message : 'تعذر حذف اللاعب من قاعدة البيانات');
                                    }
                                  }}
                                  aria-label="حذف اللاعب"
                                  className="p-1.5 text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                        {activeGroup?.id !== 'u19' && (
                          <th className="py-2.5 font-medium w-12">الرقم</th>
                        )}
                        <th className="py-2.5 font-medium">الصورة واللاعب</th>
                        <th className="py-2.5 font-medium">المركز</th>
                        {activeGroup?.id !== 'u19' && (
                          <th className="py-2.5 font-medium text-center">الميلاد</th>
                        )}
                        <th className="py-2.5 font-medium text-center">الأهداف المسجلة</th>
                        <th className="py-2.5 font-medium text-left">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {!activeGroup || activeGroup.talents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={activeGroup?.id !== 'u19' ? 6 : 4}
                            className="py-8 text-center text-xs text-neutral-500"
                          >
                            لا يوجد لاعبون مسجلون في هذه الفئة حالياً.
                          </td>
                        </tr>
                      ) : (
                      activeGroup.talents
                        .filter((t) => !playerSearch.trim() || t.name.includes(playerSearch.trim()))
                        .map((t, idx) => {
                          const draftKey = `youth:${activeGroup.id}:${t.name}:${t.number ?? idx}`;
                          const draftVal = goalDrafts[draftKey] ?? String(t.goals);
                          const isDirty =
                            draftKey in goalDrafts &&
                            parseGoalsInput(draftVal, t.goals) !== t.goals;
                          return (
                          <tr key={`${t.number ?? 'x'}-${t.name}-${idx}`} className="hover:bg-neutral-50">
                            {activeGroup.id !== 'u19' && (
                              <td className="py-3 font-mono tabular-nums font-bold text-[#C8102E]">
                                {typeof t.number === 'number' ? `#${t.number}` : '—'}
                              </td>
                            )}
                            <td className="py-2.5">
                              <div className="flex items-center gap-3">
                                <label
                                  title="اضغط لإضافة أو تغيير صورة اللاعب"
                                  className="relative group w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-neutral-200 bg-neutral-100 flex items-center justify-center cursor-pointer"
                                >
                                  {sanitizeImageUrl(t.portrait) ? (
                                    <img
                                      src={sanitizeImageUrl(t.portrait)}
                                      alt={t.name}
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <User className="w-5 h-5 text-neutral-400" aria-hidden="true" />
                                  )}
                                  <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Camera className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => handleExistingYouthPhotoChange(activeGroup.id, t, e)}
                                    className="sr-only"
                                    aria-label={`تغيير صورة ${t.name}`}
                                  />
                                </label>
                                <span className="font-semibold text-[#171717]">{t.name}</span>
                              </div>
                            </td>
                            <td className="py-3 text-xs text-neutral-600">{t.position}</td>
                            {activeGroup.id !== 'u19' && (
                              <td className="py-3 text-center font-mono tabular-nums text-xs">
                                {t.birthYear ?? '—'}
                              </td>
                            )}
                            <td className="py-3 text-center">
                              <div className="inline-flex items-center justify-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={draftVal}
                                  onChange={(e) =>
                                    setGoalDrafts((prev) => ({
                                      ...prev,
                                      [draftKey]: e.target.value,
                                    }))
                                  }
                                  onBlur={() => void handleSaveYouthGoals(activeGroup.id, t, draftKey)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleSaveYouthGoals(activeGroup.id, t, draftKey);
                                    }
                                  }}
                                  aria-label={`عدد الأهداف المسجلة للاعب ${t.name}`}
                                  className="w-16 px-2 py-1 text-center font-mono tabular-nums font-bold text-xs bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-[#C8102E]"
                                />
                                {isDirty && (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() =>
                                      void handleSaveYouthGoals(activeGroup.id, t, draftKey)
                                    }
                                    title="حفظ الأهداف"
                                    aria-label={`حفظ أهداف ${t.name}`}
                                    className="p-1 rounded bg-[#C8102E] text-white hover:bg-[#A00D24] cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-left">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleSaveYouthGoals(
                                      activeGroup.id,
                                      t,
                                      draftKey,
                                      (t.goals || 0) + 1
                                    )
                                  }
                                  className="px-2.5 py-1 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded cursor-pointer"
                                >
                                  +1 هدف
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await deleteYouthTalent(activeGroup.id, t.name, t.number);
                                      showSyncNotice('تم حذف اللاعب ومزامنة القائمة');
                                    } catch {
                                      showSyncNotice('تعذر حذف اللاعب من قاعدة البيانات');
                                    }
                                  }}
                                  aria-label="حذف اللاعب"
                                  className="p-1.5 text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: NEWS MANAGER */}
          {activeTab === 'news' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="relative min-w-[220px] flex-1 max-w-xs">
                  <Search
                    className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={newsSearch}
                    onChange={(e) => setNewsSearch(e.target.value)}
                    placeholder="بحث في الأخبار والبلاغات..."
                    className="w-full pr-9 pl-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddNews((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>نشر خبر جديد</span>
                </button>
              </div>

              {showAddNews && (
                <form
                  onSubmit={handleAddNewsSubmit}
                  className="p-5 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-4"
                >
                  <h3 className="font-display text-sm font-bold text-[#171717]">
                    إضافة ونشر خبر رسمي جديد مع صور
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        عنوان الخبر <span className="text-[#C8102E]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={200}
                        value={newNewsTitle}
                        onChange={(e) => setNewNewsTitle(e.target.value)}
                        placeholder="أدخل عنوان الخبر أو البلاغ..."
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        رابط صورة مباشر (اختياري)
                      </label>
                      <input
                        type="text"
                        value={newNewsImage}
                        onChange={(e) => setNewNewsImage(e.target.value)}
                        placeholder="أدخل رابط صورة..."
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  {/* News Images Upload & Gallery Attachment Box */}
                  <div className="space-y-2 p-3 bg-white rounded-xl border border-neutral-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-neutral-700">
                        الصور المرفقة بالخبر (رفع صور فردية أو ألبوم صور متعدد)
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#C8102E] bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer border border-red-200 transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>رفع صور من جهازك للخبر</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          onChange={handleNewsImageFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {newsImageUploading && (
                      <p className="text-xs text-[#C8102E] font-medium animate-pulse">
                        جارٍ معالجة وضغط صور الخبر...
                      </p>
                    )}

                    {/* Quick Club Presets */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] text-neutral-500">أو أضف من صور النادي:</span>
                      {[
                        { label: 'لقطة الديربي', url: CLUB_IMAGES.derbyAction },
                        { label: 'غروب الساحل', url: CLUB_IMAGES.trainingSunset },
                        { label: 'الاحتفال بالهدف', url: CLUB_IMAGES.matchCelebration },
                        { label: 'مدرسة التكوين', url: CLUB_IMAGES.academyTraining },
                        { label: 'تصدي الحارس', url: CLUB_IMAGES.goalkeeperSave },
                      ].map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (!newNewsImages.includes(preset.url)) {
                              setNewNewsImages((prev) => [...prev, preset.url]);
                            }
                            if (!newNewsImage) setNewNewsImage(preset.url);
                          }}
                          className="px-2.5 py-1 text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 rounded-md text-neutral-700 cursor-pointer"
                        >
                          + {preset.label}
                        </button>
                      ))}
                    </div>

                    {/* Previews of Attached News Images */}
                    {newNewsImages.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-2">
                        {newNewsImages.map((imgUrl, idx) => (
                          <div
                            key={idx}
                            className={`relative aspect-[16/10] rounded-lg overflow-hidden border-2 bg-neutral-900 group ${
                              newNewsImage === imgUrl ? 'border-[#C8102E] ring-2 ring-red-200' : 'border-neutral-200'
                            }`}
                          >
                            <img src={sanitizeImageUrl(imgUrl) || ''} alt="صورة الخبر" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => {
                                setNewNewsImages((prev) => prev.filter((_, i) => i !== idx));
                                if (newNewsImage === imgUrl) {
                                  setNewNewsImage(newNewsImages.filter((_, i) => i !== idx)[0] || '');
                                }
                              }}
                              className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/70 hover:bg-red-600 text-white inline-flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setNewNewsImage(imgUrl)}
                              className="absolute bottom-1 right-1 text-[10px] px-1.5 py-0.2 rounded bg-black/60 text-white font-medium hover:bg-[#C8102E] cursor-pointer"
                            >
                              {newNewsImage === imgUrl ? 'الرئيسية' : 'تعيين رئيسية'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-neutral-700">
                      نص الخبر أو البلاغ <span className="text-[#C8102E]">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={newNewsExcerpt}
                      onChange={(e) => setNewNewsExcerpt(e.target.value)}
                      placeholder="اكتب نص الخبر أو البلاغ..."
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg resize-y"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={newsSubmitting || newsImageUploading}
                      className="px-5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      {newsSubmitting ? 'جارٍ النشر...' : 'نشر في الموقع'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddNews(false)}
                      className="px-4 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-neutral-100">
                {newsArticles.length === 0 ? (
                  <p className="py-8 text-center text-sm text-neutral-500">
                    لا توجد أخبار منشورة حالياً. يمكنك إضافة خبر جديد من الزر أعلاه.
                  </p>
                ) : (
                newsArticles
                  .filter((a) => !newsSearch.trim() || a.title.includes(newsSearch.trim()))
                  .map((article) => (
                    <div
                      key={article.id}
                      className="py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 max-w-2xl">
                        {sanitizeImageUrl(article.image) && (
                          <div className="w-16 h-12 rounded-lg overflow-hidden bg-neutral-900 shrink-0 border border-neutral-200">
                            <img src={sanitizeImageUrl(article.image)} alt="" className="w-full h-full object-cover" />
                          </div>
                        )}
                        <div className="space-y-1">
                          <div className="text-xs text-neutral-500 flex items-center gap-2">
                            <span>{article.category} · {article.date}</span>
                            {article.images && article.images.length > 1 && (
                              <span className="font-semibold text-neutral-600 bg-neutral-100 px-1.5 py-0.2 rounded text-[10px]">
                                {article.images.length} صور
                              </span>
                            )}
                            {article.featured && (
                              <span className="font-semibold text-[#C8102E]">· خبر رئيسي</span>
                            )}
                          </div>
                          <h3 className="font-display font-bold text-sm sm:text-base text-[#171717]">
                            {article.title}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await toggleNewsFeatured(article.id);
                              showSyncNotice(
                                article.featured ? 'تم إلغاء تمييز الخبر' : 'تم تمييز الخبر كخبر رئيسي'
                              );
                            } catch {
                              showSyncNotice('تعذر تحديث حالة الخبر في قاعدة البيانات');
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-md cursor-pointer"
                        >
                          {article.featured ? 'إلغاء التمييز' : 'تمييز كخبر رئيسي'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteNewsArticle(article.id);
                              showSyncNotice('تم حذف الخبر بنجاح');
                            } catch {
                              showSyncNotice('تعذر حذف الخبر من قاعدة البيانات');
                            }
                          }}
                          aria-label="حذف الخبر"
                          className="p-1.5 text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5: GALLERY MANAGEMENT */}
          {activeTab === 'gallery' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
              {/* Protection Watermark Logo Settings Bar */}
              <div className="p-4 rounded-xl bg-[#FAFAFA] border border-neutral-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-lg bg-[#1A0509] border border-neutral-200 p-1.5 flex items-center justify-center shrink-0">
                    <img
                      src={watermarkLogoUrl}
                      alt="شعار حماية الصور المعتمد"
                      draggable={false}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                      <Shield className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                      <span>لوغو حماية جميع الصور المحملة</span>
                    </div>
                    <p className="text-[11px] text-neutral-500">
                      يُدمج هذا اللوغو تلقائياً على كل الصور المرفوعة في المعرض، الأخبار، التشكيلة، وبوابة شخصيات الفريق.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{watermarkUploading ? 'جارٍ التحديث...' : 'رفع لوغو مخصص (PNG)'}</span>
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      disabled={watermarkUploading}
                      onChange={handleWatermarkLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {watermarkLogoUrl !== DEFAULT_WATERMARK_LOGO && (
                    <button
                      type="button"
                      disabled={watermarkUploading}
                      onClick={handleResetWatermarkLogo}
                      className="px-3 py-2 text-xs font-semibold border border-neutral-300 bg-white hover:bg-neutral-100 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      استعادة شعار النادي
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={gallerySearch}
                      onChange={(e) => setGallerySearch(e.target.value)}
                      placeholder="بحث في صور المعرض..."
                      className="pr-9 pl-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>

                  <select
                    value={galleryCatFilter}
                    onChange={(e) => setGalleryCatFilter(e.target.value as 'الكل' | GalleryCategory)}
                    aria-label="تصفية حسب الفئة"
                    className="px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                  >
                    <option value="الكل">جميع الأقسام ({galleryPhotos.length})</option>
                    <option value="المباريات الرسمية">المباريات الرسمية</option>
                    <option value="الحصص التدريبية">الحصص التدريبية</option>
                    <option value="مدرسة النادي والناشئين">مدرسة النادي والناشئين</option>
                    <option value="أجواء الملعب والجماهير">أجواء الملعب والجماهير</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddPhoto((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>إضافة صورة للمعرض</span>
                  </button>
                  {galleryPhotos.length > 0 && (
                    confirmClearGallery ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            setConfirmClearGallery(false);
                            try {
                              await clearGalleryPhotos();
                              showSyncNotice('تم إفراغ معرض الصور بنجاح');
                            } catch {
                              showSyncNotice('تعذر إفراغ المعرض حالياً');
                            }
                          }}
                          className="px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          تأكيد الإفراغ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearGallery(false)}
                          className="px-3 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearGallery(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إفراغ المعرض</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              {showAddPhoto && (
                <form
                  onSubmit={handleAddPhotoSubmit}
                  className="p-5 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-4"
                >
                  <h3 className="font-display text-sm font-bold text-[#171717]">
                    خانة إضافة صورة جديدة لمعرض النادي
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-semibold text-neutral-700">
                        عنوان الصورة
                      </label>
                      <input
                        type="text"
                        required
                        value={newPhotoTitle}
                        onChange={(e) => setNewPhotoTitle(e.target.value)}
                        placeholder="أدخل عنوان الصورة..."
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        القسم / التصنيف
                      </label>
                      <select
                        value={newPhotoCategory}
                        onChange={(e) =>
                          setNewPhotoCategory(
                            e.target.value as Exclude<GalleryCategory, 'الكل'>
                          )
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      >
                        <option value="المباريات الرسمية">المباريات الرسمية</option>
                        <option value="الحصص التدريبية">الحصص التدريبية</option>
                        <option value="مدرسة النادي والناشئين">مدرسة النادي والناشئين</option>
                        <option value="أجواء الملعب والجماهير">أجواء الملعب والجماهير</option>
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-semibold text-neutral-700">
                        رابط الصورة المباشر أو تحميل ملف
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          required
                          value={newPhotoUrl}
                          onChange={(e) => setNewPhotoUrl(e.target.value)}
                          placeholder="https://... أو اختر ملفاً من جهازك"
                          className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                          dir="ltr"
                        />
                        <label className="px-3 py-2 text-xs font-semibold border border-neutral-300 bg-white hover:bg-neutral-100 rounded-lg cursor-pointer shrink-0">
                          <span>رفع صورة / مجموعة صور</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            onChange={handleAdminPhotoFileChange}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        المكان
                      </label>
                      <input
                        type="text"
                        value={newPhotoLocation}
                        onChange={(e) => setNewPhotoLocation(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        التاريخ
                      </label>
                      <input
                        type="text"
                        value={newPhotoDate}
                        onChange={(e) => setNewPhotoDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg font-mono"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الوسوم (مفصولة بفاصلة)
                      </label>
                      <input
                        type="text"
                        value={newPhotoTags}
                        onChange={(e) => setNewPhotoTags(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-neutral-700">
                      وصف الصورة
                    </label>
                    <textarea
                      rows={2}
                      value={newPhotoDesc}
                      onChange={(e) => setNewPhotoDesc(e.target.value)}
                      placeholder="وصف مختصر للقطة..."
                      className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg resize-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
                    >
                      حفظ ونشر الصورة
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddPhoto(false)}
                      className="px-4 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              )}

              {/* Gallery Photos Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {galleryPhotos.length === 0 ? (
                  <div className="col-span-full py-12 text-center border border-dashed border-neutral-300 rounded-xl space-y-3">
                    <Camera className="w-8 h-8 text-neutral-400 mx-auto" />
                    <p className="text-sm text-neutral-500">معرض الصور فارغ حالياً.</p>
                    <button
                      type="button"
                      onClick={() => setShowAddPhoto(true)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
                    >
                      إضافة أول صورة الآن
                    </button>
                  </div>
                ) : (
                  galleryPhotos
                    .filter((p) => {
                      const matchCat = galleryCatFilter === 'الكل' || p.category === galleryCatFilter;
                      const q = gallerySearch.trim();
                      const matchQ = !q || p.title.includes(q) || p.location.includes(q);
                      return matchCat && matchQ;
                    })
                    .map((photo) => (
                      <div
                        key={photo.id}
                        className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-xs space-y-2 flex flex-col justify-between"
                      >
                          <div className="relative aspect-[16/10] bg-neutral-900 flex items-center justify-center">
                          {sanitizeImageUrl(photo.image) ? (
                            <img
                              src={sanitizeImageUrl(photo.image)}
                              alt={photo.title}
                              draggable={false}
                              onContextMenu={(e) => e.preventDefault()}
                              className="w-full h-full object-cover select-none"
                            />
                          ) : (
                            <ImageIcon className="w-8 h-8 text-neutral-500" aria-hidden="true" />
                          )}
                          <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full text-[10px] font-bold text-white bg-[#C8102E]">
                            {photo.category}
                          </span>
                        </div>
                        <div className="p-3 space-y-1">
                          <h4 className="font-display text-sm font-bold text-[#171717] line-clamp-1">
                            {photo.title}
                          </h4>
                          <p className="text-xs text-neutral-500">{photo.location} · {photo.date}</p>
                        </div>
                        <div className="p-3 pt-0 flex justify-end border-t border-neutral-100">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteGalleryPhoto(photo.id);
                                showSyncNotice('تمت إزالة الصورة ومزامنة المعرض');
                              } catch (err) {
                                showSyncNotice(err instanceof Error ? err.message : 'تعذر حذف الصورة من قاعدة البيانات');
                              }
                            }}
                            className="p-1.5 text-neutral-400 hover:text-[#C8102E] cursor-pointer inline-flex items-center gap-1 text-xs"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5B: TEAM PERSONALITIES PORTAL */}
          {activeTab === 'personalities' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
              {/* Protection Watermark Logo Banner */}
              <div className="p-4 rounded-xl bg-[#FAFAFA] border border-neutral-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-lg bg-[#1A0509] border border-neutral-200 p-1.5 flex items-center justify-center shrink-0">
                    <img
                      src={watermarkLogoUrl}
                      alt="شعار حماية صور شخصيات الفريق"
                      draggable={false}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                      <Shield className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                      <span>شعار حماية صور بوابة شخصيات الفريق وجميع صور الموقع</span>
                    </div>
                    <p className="text-[11px] text-neutral-500">
                      كل صورة تُضاف ضمن بوابة شخصيات الفريق تُدمج وتُحمى تلقائياً باللوغو النشط أعلاه.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{watermarkUploading ? 'جارٍ التحديث...' : 'رفع لوغو مخصص (PNG)'}</span>
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      disabled={watermarkUploading}
                      onChange={handleWatermarkLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {watermarkLogoUrl !== DEFAULT_WATERMARK_LOGO && (
                    <button
                      type="button"
                      disabled={watermarkUploading}
                      onClick={handleResetWatermarkLogo}
                      className="px-3 py-2 text-xs font-semibold border border-neutral-300 bg-white hover:bg-neutral-100 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      استعادة شعار النادي
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={personalitiesSearch}
                      onChange={(e) => setPersonalitiesSearch(e.target.value)}
                      placeholder="بحث في شخصيات الفريق..."
                      className="pr-9 pl-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>
                  <select
                    value={personalitiesCatFilter}
                    onChange={(e) =>
                      setPersonalitiesCatFilter(
                        e.target.value as 'الكل' | ClubPersonality['category']
                      )
                    }
                    aria-label="تصفية حسب الفئة"
                    className="px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                  >
                    <option value="الكل">جميع الفئات ({personalities.length})</option>
                    <option value="الرؤساء التاريخيون">الرؤساء التاريخيون</option>
                    <option value="أساطير العصر الذهبي">أساطير العصر الذهبي</option>
                    <option value="النجوم القدامى">النجوم القدامى</option>
                    <option value="المدربون التاريخيون">المدربون التاريخيون</option>
                    <option value="أطر المدرسة الرياضية">أطر المدرسة الرياضية</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddPersonality((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>إضافة شخصية جديدة</span>
                </button>
              </div>

              {showAddPersonality && (
                <form
                  onSubmit={handleAddPersonalitySubmit}
                  className="p-5 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-4"
                >
                  <h3 className="font-display text-sm font-bold text-[#171717]">
                    إدراج شخصية جديدة ضمن بوابة شخصيات الفريق
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الاسم الكامل *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={newPerName}
                        onChange={(e) => setNewPerName(e.target.value)}
                        placeholder="الاسم الكامل..."
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الصفة أو الدور *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={newPerRole}
                        onChange={(e) => setNewPerRole(e.target.value)}
                        placeholder="مثال: قائد الفريق السابق"
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">الفئة *</label>
                      <select
                        value={newPerCategory}
                        onChange={(e) =>
                          setNewPerCategory(e.target.value as ClubPersonality['category'])
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      >
                        <option value="الرؤساء التاريخيون">الرؤساء التاريخيون</option>
                        <option value="أساطير العصر الذهبي">أساطير العصر الذهبي</option>
                        <option value="النجوم القدامى">النجوم القدامى</option>
                        <option value="المدربون التاريخيون">المدربون التاريخيون</option>
                        <option value="أطر المدرسة الرياضية">أطر المدرسة الرياضية</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">الحقبة</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={newPerEra}
                        onChange={(e) => setNewPerEra(e.target.value)}
                        placeholder="مثال: 1980 - 1990"
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">الوسام</label>
                      <input
                        type="text"
                        maxLength={60}
                        value={newPerBadge}
                        onChange={(e) => setNewPerBadge(e.target.value)}
                        placeholder="مثال: أسطورة النادي"
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        أبرز المحطات
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={newPerHighlights}
                        onChange={(e) => setNewPerHighlights(e.target.value)}
                        placeholder="ملخص الإنجازات..."
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        السيرة والمسار
                      </label>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={newPerBio}
                        onChange={(e) => setNewPerBio(e.target.value)}
                        placeholder="نبذة مختصرة..."
                        className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg resize-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-neutral-700">
                        الصورة الشخصية (محمية باللوغو)
                      </label>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="w-12 h-14 rounded-lg border border-neutral-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
                          {sanitizeImageUrl(newPerPortrait) ? (
                            <img
                              src={sanitizeImageUrl(newPerPortrait)}
                              alt="معاينة الصورة"
                              draggable={false}
                              onContextMenu={(e) => e.preventDefault()}
                              className="w-full h-full object-cover object-top select-none"
                            />
                          ) : (
                            <User className="w-5 h-5 text-neutral-400" aria-hidden="true" />
                          )}
                        </div>
                        <label className="px-3 py-2 text-xs font-semibold border border-neutral-300 bg-white hover:bg-neutral-100 rounded-lg cursor-pointer whitespace-nowrap">
                          <span>{perPhotoUploading ? 'جارٍ التجهيز...' : 'رفع صورة محمية'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={perPhotoUploading}
                            onChange={handleNewPersonalityPhotoChange}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={perPhotoUploading}
                          onClick={handleGenerateNewPersonalityPortrait}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#C8102E] bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>توليد بورطري في صورة</span>
                        </button>
                        {newPerPortrait && (
                          <button
                            type="button"
                            onClick={() => {
                              setNewPerPortrait('');
                              setNewPerPortraitSource('');
                            }}
                            className="text-xs text-neutral-500 hover:text-red-600 cursor-pointer"
                          >
                            إزالة
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={perPhotoUploading}
                      className="px-5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      حفظ ونشر الشخصية
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddPersonality(false)}
                      className="px-4 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              )}

              {/* Personalities List */}
              {personalities.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-neutral-300 rounded-xl space-y-3">
                  <Crown className="w-8 h-8 text-neutral-400 mx-auto" aria-hidden="true" />
                  <p className="text-sm text-neutral-500">لا توجد شخصيات مسجلة حالياً.</p>
                  <button
                    type="button"
                    onClick={() => setShowAddPersonality(true)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
                  >
                    إضافة أول شخصية الآن
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {personalities
                    .filter((p) => {
                      const okCat =
                        personalitiesCatFilter === 'الكل' || p.category === personalitiesCatFilter;
                      const q = personalitiesSearch.trim();
                      const okQ = !q || p.name.includes(q) || p.role.includes(q);
                      return okCat && okQ;
                    })
                    .map((person) => (
                      <div
                        key={person.id}
                        className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3 flex flex-col justify-between"
                      >
                        <div className="flex items-start gap-3">
                          <label
                            title="تغيير الصورة الشخصية (تُحمى تلقائياً باللوغو)"
                            className="relative group w-14 h-16 rounded-lg overflow-hidden shrink-0 border border-neutral-200 bg-neutral-100 flex items-center justify-center cursor-pointer"
                          >
                            {sanitizeImageUrl(person.portrait) ? (
                              <img
                                src={sanitizeImageUrl(person.portrait)}
                                alt={person.name}
                                draggable={false}
                                onContextMenu={(e) => e.preventDefault()}
                                className="w-full h-full object-cover object-top select-none"
                              />
                            ) : (
                              <User className="w-5 h-5 text-neutral-400" aria-hidden="true" />
                            )}
                            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Camera className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleExistingPersonalityPhotoChange(person.id, e)}
                              className="sr-only"
                            />
                          </label>
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-[11px] font-medium text-[#C8102E]">
                              {person.category} · {person.era}
                            </p>
                            <h4 className="font-display text-sm font-bold text-[#171717] truncate">
                              {person.name}
                            </h4>
                            <p className="text-xs text-neutral-500 truncate">{person.role}</p>
                          </div>
                        </div>
                        <p className="text-xs text-neutral-600 line-clamp-2">{person.bio}</p>
                        <div className="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-neutral-500 truncate">
                            {Array.isArray(person.highlights) ? person.highlights.join(' · ') : person.highlights}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={generatingPerCardId === person.id}
                              onClick={() => handleGenerateExistingPersonalityPortrait(person)}
                              title="توليد بورطري احترافي في صورة محمية باللوغو"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#C8102E] bg-red-50 hover:bg-red-100 border border-red-200 rounded-md cursor-pointer disabled:opacity-50"
                            >
                              <ImagePlus className="w-3 h-3" aria-hidden="true" />
                              <span>
                                {generatingPerCardId === person.id ? 'جارٍ التوليد...' : 'توليد بورطري'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await deletePersonality(person.id);
                                  showSyncNotice('تمت إزالة الشخصية ومزامنة البوابة');
                                } catch (err) {
                                  showSyncNotice(err instanceof Error ? err.message : 'تعذر حذف الشخصية من قاعدة البيانات');
                                }
                              }}
                              className="p-1 text-neutral-400 hover:text-[#C8102E] cursor-pointer shrink-0"
                              aria-label={`حذف ${person.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: SCHOOL REGISTRATIONS & CONTACT INBOX */}
          {activeTab === 'inbox' && (
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setInboxSubTab('registrations')}
                    className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      inboxSubTab === 'registrations'
                        ? 'bg-white text-[#C8102E] shadow-xs'
                        : 'text-neutral-600'
                    }`}
                  >
                    طلبات مدرسة النادي ({registrations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInboxSubTab('messages')}
                    className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      inboxSubTab === 'messages'
                        ? 'bg-white text-[#C8102E] shadow-xs'
                        : 'text-neutral-600'
                    }`}
                  >
                    رسائل تواصل معنا ({messages.length})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={inboxSearch}
                      onChange={(e) => setInboxSearch(e.target.value)}
                      placeholder="بحث بالاسم أو الرمز..."
                      className="pr-9 pl-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>

                  {inboxSubTab === 'registrations' && (
                    <select
                      value={regStatusFilter}
                      onChange={(e) =>
                        setRegStatusFilter(e.target.value as 'الكل' | RegistrationStatus)
                      }
                      aria-label="تصفية حسب الحالة"
                      className="px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                    >
                      <option value="الكل">جميع الحالات</option>
                      <option value="قيد المراجعة">قيد المراجعة</option>
                      <option value="مقبول">مقبول</option>
                      <option value="مؤجل">مؤجل</option>
                    </select>
                  )}
                </div>
              </div>

              {inboxSubTab === 'registrations' ? (
                filteredRegistrations.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-neutral-300 rounded-lg space-y-2">
                    <p className="text-sm text-neutral-600">لا توجد طلبات مطابقة حالياً.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                          <th className="py-2.5 font-medium">المرجع</th>
                          <th className="py-2.5 font-medium">اللاعب وولي الأمر</th>
                          <th className="py-2.5 font-medium">الهاتف</th>
                          <th className="py-2.5 font-medium">الفئة والمركز</th>
                          <th className="py-2.5 font-medium">الحالة</th>
                          <th className="py-2.5 font-medium text-left">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredRegistrations.map((reg) => (
                          <tr key={reg.id} className="hover:bg-neutral-50">
                            <td className="py-3 font-mono tabular-nums text-xs font-bold text-[#C8102E]" dir="ltr">
                              {reg.referenceCode}
                            </td>
                            <td className="py-3">
                              <div className="font-semibold text-[#171717]">{reg.playerName}</div>
                              <div className="text-xs text-neutral-500">
                                ولي الأمر: {reg.guardianName}
                                {reg.birthYear ? ` · مواليد ${reg.birthYear}` : ''}
                              </div>
                              {reg.notes && (
                                <div className="text-[11px] text-neutral-500 mt-0.5 line-clamp-1">
                                  ملاحظة: {reg.notes}
                                </div>
                              )}
                              {reg.trialDate && (
                                <div className="text-[11px] font-medium text-[#16A34A] mt-0.5">
                                  الحصة التجريبية: {reg.trialDate}
                                </div>
                              )}
                            </td>
                            <td className="py-3 font-mono tabular-nums text-xs" dir="ltr">
                              {reg.phone}
                            </td>
                            <td className="py-3 text-xs text-neutral-600">
                              <div>{reg.category.split('(')[0].trim()}</div>
                              <div className="text-neutral-500">{reg.preferredPosition}</div>
                            </td>
                            <td className="py-3 text-xs font-semibold">
                              <span
                                className={
                                  reg.status === 'مقبول'
                                    ? 'text-[#16A34A]'
                                    : reg.status === 'مؤجل'
                                      ? 'text-[#C8102E]'
                                      : 'text-[#D97706]'
                                }
                              >
                                {reg.status}
                              </span>
                            </td>
                            <td className="py-3 text-left">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewingReg(reg);
                                    setReviewStatus(reg.status);
                                    setReviewTrialDate(reg.trialDate || '');
                                    setReviewAdminNote(reg.adminNote || '');
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold text-[#C8102E] bg-red-50 border border-red-200 hover:bg-red-100 rounded cursor-pointer"
                                >
                                  الموعد والملاحظة
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await updateRegistrationStatus(reg.id, 'مقبول');
                                      showSyncNotice('تمت مزامنة حالة طلب التسجيل');
                                    } catch (err) {
                                      showSyncNotice(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب');
                                    }
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold text-[#16A34A] border border-emerald-200 hover:bg-emerald-50 rounded cursor-pointer"
                                >
                                  قبول
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await updateRegistrationStatus(reg.id, 'مؤجل');
                                      showSyncNotice('تمت مزامنة حالة طلب التسجيل');
                                    } catch (err) {
                                      showSyncNotice(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب');
                                    }
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold text-neutral-700 border border-neutral-300 hover:bg-neutral-100 rounded cursor-pointer"
                                >
                                  تأجيل
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await deleteRegistration(reg.id);
                                      showSyncNotice('تم حذف طلب التسجيل ومزامنته');
                                    } catch (err) {
                                      showSyncNotice(err instanceof Error ? err.message : 'تعذر حذف طلب التسجيل');
                                    }
                                  }}
                                  aria-label="حذف الطلب"
                                  className="p-1.5 text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : filteredMessages.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-neutral-300 rounded-lg">
                  <p className="text-sm text-neutral-600">لا توجد رسائل مطابقة حالياً.</p>
                </div>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {filteredMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="py-4 flex flex-wrap items-start justify-between gap-4"
                    >
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                          <span className="font-mono tabular-nums font-bold text-[#C8102E]" dir="ltr">
                            {msg.referenceCode}
                          </span>
                          <span>·</span>
                          <span className="font-semibold text-[#171717]">{msg.fullName}</span>
                          <span>·</span>
                          <span>{msg.contactInfo}</span>
                          <span>·</span>
                          <span
                            className={`font-semibold ${
                              msg.status === 'جديد' ? 'text-[#C8102E]' : 'text-[#16A34A]'
                            }`}
                          >
                            {msg.status}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-[#171717]">{msg.subject}</div>
                        <p className="text-sm text-neutral-600 leading-relaxed">{msg.message}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateMessageStatus(
                                msg.id,
                                msg.status === 'جديد' ? 'تمت المعالجة' : 'جديد'
                              );
                              showSyncNotice('تم تحديث حالة الرسالة ومزامنتها');
                            } catch (err) {
                              showSyncNotice(err instanceof Error ? err.message : 'تعذر تحديث حالة الرسالة');
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-md cursor-pointer"
                        >
                          {msg.status === 'جديد' ? 'تمت المعالجة' : 'إعادة فتح'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteContactMessage(msg.id);
                              showSyncNotice('تم حذف الرسالة ومزامنة السجل');
                            } catch (err) {
                              showSyncNotice(err instanceof Error ? err.message : 'تعذر حذف الرسالة');
                            }
                          }}
                          aria-label="حذف الرسالة"
                          className="p-1.5 text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {managingMatchScorers && (
        <div className="fixed inset-0 z-50 bg-[#140407]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-6 shadow-xl border border-neutral-200">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <h3 className="font-display text-lg font-bold text-[#171717]">
                  إدارة مسجلي الأهداف والأحداث
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {managingMatchScorers.homeTeam} ضد {managingMatchScorers.awayTeam} ({managingMatchScorers.round})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingMatchScorersId(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-semibold text-neutral-700 mb-2">الأهداف المسجلة حالياً</h4>
                {(!managingMatchScorers.events || managingMatchScorers.events.filter(e => e.type === 'goal').length === 0) ? (
                  <p className="text-xs text-neutral-500 py-3 text-center bg-neutral-50 rounded-lg border border-neutral-200">
                    لا توجد أهداف مسجلة لهذه المباراة بعد.
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-48 overflow-y-auto">
                    {managingMatchScorers.events.map((ev, idx) => (
                      <li key={idx} className="flex items-center justify-between p-2.5 bg-neutral-50 rounded-lg border border-neutral-200 text-xs">
                        <div className="flex items-center gap-3">
                          <span className="font-mono tabular-nums font-bold text-[#C8102E]">{ev.minute}&apos;</span>
                          <span className="font-semibold text-[#171717]">{ev.player}</span>
                          <span className="text-neutral-500">
                            ({ev.team === 'home' ? managingMatchScorers.homeTeam : managingMatchScorers.awayTeam})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteGoalEvent(idx)}
                          className="text-neutral-400 hover:text-[#C8102E] cursor-pointer"
                          aria-label="حذف الهدف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <form onSubmit={handleAddGoalEvent} className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-3">
                <h4 className="text-xs font-semibold text-[#171717]">إضافة مسجل هدف جديد</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-neutral-600">اسم اللاعب</label>
                    <input
                      type="text"
                      required
                      value={newGoalPlayer}
                      onChange={(e) => setNewGoalPlayer(e.target.value)}
                      placeholder="مثال: يونس العلوي"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-neutral-600">الدقيقة</label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      required
                      value={newGoalMinute}
                      onChange={(e) => setNewGoalMinute(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-neutral-600">الفريق</label>
                    <select
                      value={newGoalTeam}
                      onChange={(e) => setNewGoalTeam(e.target.value as 'home' | 'away')}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-300 rounded-lg"
                    >
                      <option value="home">{managingMatchScorers.homeTeam}</option>
                      <option value="away">{managingMatchScorers.awayTeam}</option>
                    </select>
                  </div>
                </div>
                <div className="pt-1 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
                  >
                    إضافة الهدف وتسجيله
                  </button>
                </div>
              </form>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setManagingMatchScorersId(null)}
                className="px-4 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {reviewingReg && (
        <div className="fixed inset-0 z-50 bg-[#140407]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-xl border border-neutral-200">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <h3 className="font-display text-lg font-bold text-[#171717]">
                  تحديث قرار التسجيل وموعد الحصة التجريبية
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {reviewingReg.playerName} ·{' '}
                  <span className="font-mono" dir="ltr">
                    {reviewingReg.referenceCode}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingReg(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (reviewSaving) return;
                setReviewSaving(true);
                try {
                  await updateRegistrationStatus(reviewingReg.id, reviewStatus, {
                    trialDate: reviewTrialDate.trim(),
                    adminNote: reviewAdminNote.trim(),
                  });
                  setReviewingReg(null);
                  showSyncNotice('تم تحديث قرار الملف ومزامنته مع فضاء المتقدم');
                } catch (err) {
                  showSyncNotice(err instanceof Error ? err.message : 'تعذر حفظ التحديث');
                } finally {
                  setReviewSaving(false);
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">حالة الطلب</label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as RegistrationStatus)}
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                >
                  <option value="قيد المراجعة">قيد المراجعة</option>
                  <option value="مقبول">مقبول</option>
                  <option value="مؤجل">مؤجل</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">
                  موعد الحصة التجريبية (يظهر للمتقدم في فضاء التسجيل)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={reviewTrialDate}
                  onChange={(e) => setReviewTrialDate(e.target.value)}
                  placeholder="مثال: السبت 12 ديسمبر على الساعة 10:00 صباحاً — ملحق الملعب البلدي"
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">
                  توجيه أو ملاحظة الإدارة التقنية
                </label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={reviewAdminNote}
                  onChange={(e) => setReviewAdminNote(e.target.value)}
                  placeholder="مثال: يرجى إحضار الحذاء الرياضي ووصل التسجيل المرجعي..."
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewingReg(null)}
                  className="px-4 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={reviewSaving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {reviewSaving ? 'جاري الحفظ...' : 'حفظ ومزامنة مع المتقدم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

