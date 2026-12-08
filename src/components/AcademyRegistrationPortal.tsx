import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  FileCheck2,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES } from '../data/clubData';
import { PlayerPosition, RegistrationStatus, RegistrationTracker, SchoolRegistration } from '../types/club';
import { generateRegistrationReceiptImage } from '../utils/watermark';

export type AcademyPortalTab = 'apply' | 'track' | 'requests';

interface AcademyRegistrationPortalProps {
  initialTab?: AcademyPortalTab;
  onExitPortal: () => void;
}

const ACADEMY_AGE_CATEGORIES = [
  'فئة الكتاكيت (مواليد 2015 - 2018)',
  'فئة البراعم (مواليد 2013 - 2014)',
  'فئة الصغار (مواليد 2011 - 2012)',
  'فئة الفتيان (مواليد 2009 - 2010)',
];

const BIRTH_YEARS = ['2018', '2017', '2016', '2015', '2014', '2013', '2012', '2011', '2010', '2009'];

function suggestCategoryByBirthYear(year: string): string {
  const y = Number(year);
  if (!Number.isFinite(y)) return ACADEMY_AGE_CATEGORIES[0];
  if (y >= 2015) return ACADEMY_AGE_CATEGORIES[0];
  if (y >= 2013) return ACADEMY_AGE_CATEGORIES[1];
  if (y >= 2011) return ACADEMY_AGE_CATEGORIES[2];
  return ACADEMY_AGE_CATEGORIES[3];
}

function mapCategoryToGroupId(cat: string): string {
  if (cat.includes('الفتيان')) return 'u17';
  if (cat.includes('الصغار')) return 'u15';
  return 'u13';
}

function StatusBadge({ status }: { status: RegistrationStatus }) {
  if (status === 'مقبول') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D]">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>مقبول للاختبار / التسجيل</span>
      </span>
    );
  }
  if (status === 'مؤجل') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8102E]">
        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>مؤجل حالياً</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
      <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>قيد المراجعة التقنية</span>
    </span>
  );
}

export function AcademyRegistrationPortal({
  initialTab = 'apply',
  onExitPortal,
}: AcademyRegistrationPortalProps) {
  const {
    user,
    ageGroups,
    personalities,
    watermarkLogoUrl,
    myRegistrations,
    signInApplicant,
    signOutApplicant,
    addRegistration,
    lookupRegistrationTracker,
    refreshMyRegistrationStatuses,
  } = useClubStore();

  const [activeTab, setActiveTab] = useState<AcademyPortalTab>(initialTab);
  const [authBusy, setAuthBusy] = useState(false);
  const [portalNotice, setPortalNotice] = useState<string | null>(null);

  // New Registration Form State
  const [playerName, setPlayerName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthYear, setBirthYear] = useState('2014');
  const [category, setCategory] = useState(ACADEMY_AGE_CATEGORIES[1]);
  const [preferredPosition, setPreferredPosition] = useState<PlayerPosition>('وسط ميدان');
  const [notes, setNotes] = useState('');
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<SchoolRegistration | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [downloadingCode, setDownloadingCode] = useState<string | null>(null);

  // Tracker Lookup State
  const [trackCode, setTrackCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedResult, setTrackedResult] = useState<RegistrationTracker | null>(null);
  const [trackSearched, setTrackSearched] = useState(false);

  // Refresh requests list state
  const [refreshingStatuses, setRefreshingStatuses] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (activeTab === 'requests' && myRegistrations.length > 0) {
      void refreshMyRegistrationStatuses();
    }
  }, [activeTab]);

  const showNotice = (msg: string) => {
    setPortalNotice(msg);
    window.setTimeout(() => setPortalNotice(null), 3500);
  };

  const selectedGroupId = mapCategoryToGroupId(category);
  const selectedGroup = ageGroups.find((g) => g.id === selectedGroupId) || ageGroups[ageGroups.length - 1];
  const academyStaff = personalities.filter((p) => p.category === 'أطر المدرسة الرياضية').slice(0, 3);

  const handleBirthYearChange = (nextYear: string) => {
    setBirthYear(nextYear);
    setCategory(suggestCategoryByBirthYear(nextYear));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    // Silent honeypot protection against bots
    if (website.trim().length > 0) return;

    const cleanName = playerName.trim();
    const cleanGuardian = guardianName.trim();
    const cleanPhone = phone.replace(/\s+/g, '');

    if (cleanName.length < 3) {
      setFormError('يرجى إدخال الاسم الكامل للاعب (3 أحرف على الأقل).');
      return;
    }
    if (cleanGuardian.length < 3) {
      setFormError('يرجى إدخال الاسم الكامل لولي الأمر.');
      return;
    }
    if (!/^(0|\+212)[5-7][0-9]{8}$/.test(cleanPhone) && cleanPhone.length < 9) {
      setFormError('يرجى إدخال رقم هاتف مغربي صحيح لتأكيد موعد الحصة التجريبية.');
      return;
    }
    if (!guardianConsent) {
      setFormError('يرجى تأكيد موافقة ولي الأمر على إجراء الحصة التجريبية والانضباط التربوي.');
      return;
    }

    setIsSubmitting(true);
    try {
      const code = await addRegistration({
        playerName: cleanName,
        guardianName: cleanGuardian,
        phone: cleanPhone,
        category,
        preferredPosition,
        birthYear,
        notes: notes.trim() || undefined,
      });

      const created: SchoolRegistration = {
        id: `local_${Date.now()}`,
        referenceCode: code,
        playerName: cleanName,
        guardianName: cleanGuardian,
        phone: cleanPhone,
        category,
        preferredPosition,
        birthYear,
        notes: notes.trim() || undefined,
        submittedAt: new Date().toLocaleDateString('ar-MA', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }),
        status: 'قيد المراجعة',
      };
      setSubmittedRecord(created);
      setTrackCode(code);
      setTrackPhone(cleanPhone);
      showNotice('تم تسجيل طلبك وإصدار وصل الانخراط بنجاح');
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'تعذر إرسال طلب التسجيل حالياً. يرجى المحاولة لاحقاً.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setPlayerName('');
    setGuardianName('');
    setPhone('');
    setNotes('');
    setGuardianConsent(false);
    setWebsite('');
    setFormError('');
    setSubmittedRecord(null);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      showNotice(`رمز الملف: ${code}`);
    }
  };

  const handleDownloadReceipt = async (reg: SchoolRegistration) => {
    setDownloadingCode(reg.referenceCode);
    try {
      const dataUrl = await generateRegistrationReceiptImage({
        referenceCode: reg.referenceCode,
        playerName: reg.playerName,
        guardianName: reg.guardianName,
        phone: reg.phone,
        category: reg.category,
        preferredPosition: reg.preferredPosition,
        birthYear: reg.birthYear,
        submittedAt: reg.submittedAt,
        status: reg.status,
        trialDate: reg.trialDate,
        adminNote: reg.adminNote,
        watermarkLogoUrl,
      });
      if (!dataUrl) {
        showNotice('تعذر إنشاء صورة الوصل');
        return;
      }
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `وصل-التسجيل-${reg.referenceCode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showNotice('تم تحميل وصل التسجيل بنجاح');
    } catch {
      showNotice('تعذر تحميل صورة الوصل حالياً');
    } finally {
      setDownloadingCode(null);
    }
  };

  const handleTrackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (trackLoading) return;
    setTrackError('');
    setTrackedResult(null);
    setTrackSearched(false);
    setTrackLoading(true);
    try {
      const res = await lookupRegistrationTracker(trackCode, trackPhone);
      setTrackedResult(res);
      setTrackSearched(true);
    } catch (err) {
      setTrackError(
        err instanceof Error && err.message
          ? err.message
          : 'تعذر البحث عن الملف، يرجى التأكد من البيانات.'
      );
    } finally {
      setTrackLoading(false);
    }
  };

  const handleManualRefreshRequests = async () => {
    setRefreshingStatuses(true);
    try {
      await refreshMyRegistrationStatuses();
      showNotice('تم تحديث حالة طلباتك المرسلة');
    } finally {
      setRefreshingStatuses(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      await signInApplicant();
      showNotice('تم ربط فضاء التسجيل بحسابك لمزامنة الطلبات');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'تعذر تسجيل الدخول');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#171717] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={CLUB_IMAGES.clubCrest}
              alt="شعار نادي الشباب الأصيلي"
              className="w-11 h-13 object-contain shrink-0 mix-blend-multiply"
            />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-extrabold text-[#171717] truncate">
                فضاء التسجيل في المدرسة الرياضية
              </h1>
              <p className="text-xs text-neutral-500 truncate">
                نادي الشباب الأصيلي لكرة القدم · تأسس 1956
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitPortal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة إلى الموقع الرئيسي</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {portalNotice && (
          <div
            role="status"
            className="bg-[#1A0509] text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl flex items-center justify-between gap-3"
          >
            <span>{portalNotice}</span>
            <button
              type="button"
              onClick={() => setPortalNotice(null)}
              className="text-neutral-300 hover:text-white cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Workspace Toolbar: Tabs + Optional Cross-Device Google Sync */}
        <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="أقسام فضاء التسجيل"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'apply'}
              onClick={() => setActiveTab('apply')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'apply'
                  ? 'bg-white text-[#C8102E] shadow-xs'
                  : 'text-neutral-600 hover:text-[#171717]'
              }`}
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>تقديم طلب تسجيل جديد</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'track'}
              onClick={() => setActiveTab('track')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'track'
                  ? 'bg-white text-[#C8102E] shadow-xs'
                  : 'text-neutral-600 hover:text-[#171717]'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>تتبع حالة الطلب</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'requests'}
              onClick={() => setActiveTab('requests')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-white text-[#C8102E] shadow-xs'
                  : 'text-neutral-600 hover:text-[#171717]'
              }`}
            >
              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
              <span>طلباتي المرسلة ({myRegistrations.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-neutral-600 truncate max-w-[220px]" dir="ltr">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOutApplicant()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 font-semibold text-neutral-700 border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-neutral-800 bg-white border border-neutral-300 hover:border-[#C8102E] hover:text-[#C8102E] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {authBusy ? 'جاري تسجيل الدخول...' : 'حفظ ومزامنة طلباتي بحساب Google'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: NEW REGISTRATION FORM */}
        {activeTab === 'apply' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6">
              {submittedRecord ? (
                <div className="space-y-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-7 h-7 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171717]">
                        تم استقبال ملف التسجيل في المدرسة الرياضية
                      </h2>
                      <p className="text-sm text-neutral-600 leading-relaxed">
                        تم تسجيل طلب اللاعب{' '}
                        <span className="font-semibold text-[#171717]">{submittedRecord.playerName}</span>{' '}
                        وإدراجه في سجل المراجعة التقنية لدى أطر المدرسة الرياضية.
                      </p>
                    </div>
                  </div>

                  {/* Official Receipt Summary Card */}
                  <div className="bg-[#FAFAFA] border border-neutral-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200">
                      <div className="space-y-1">
                        <span className="block text-xs text-neutral-500">رقم ملف التسجيل المرجعي</span>
                        <span
                          className="font-mono tabular-nums text-xl font-bold text-[#C8102E]"
                          dir="ltr"
                        >
                          {submittedRecord.referenceCode}
                        </span>
                      </div>
                      <StatusBadge status={submittedRecord.status} />
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <dt className="text-xs text-neutral-500">اسم اللاعب</dt>
                        <dd className="font-semibold text-[#171717]">{submittedRecord.playerName}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-neutral-500">ولي الأمر</dt>
                        <dd className="font-semibold text-[#171717]">{submittedRecord.guardianName}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-neutral-500">الفئة العمرية</dt>
                        <dd className="font-medium text-[#171717]">{submittedRecord.category}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-neutral-500">المركز · سنة الميلاد</dt>
                        <dd className="font-medium text-[#171717]">
                          {submittedRecord.preferredPosition} · {submittedRecord.birthYear || 'غير محدد'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={downloadingCode === submittedRecord.referenceCode}
                      onClick={() => void handleDownloadReceipt(submittedRecord)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {downloadingCode === submittedRecord.referenceCode
                          ? 'جاري تجهيز الوصل...'
                          : 'تحميل وصل التسجيل (PNG)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyCode(submittedRecord.referenceCode)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-neutral-800 border border-neutral-300 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                    >
                      {copiedCode === submittedRecord.referenceCode ? (
                        <Check className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {copiedCode === submittedRecord.referenceCode ? 'تم النسخ' : 'نسخ رقم الملف'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('requests')}
                      className="px-4 py-2.5 text-sm font-semibold text-[#C8102E] hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      عرض في طلباتي المرسلة
                    </button>

                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-2.5 text-sm font-medium text-neutral-600 hover:text-[#171717] cursor-pointer"
                    >
                      تقديم طلب جديد
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div className="space-y-1 border-b border-neutral-200 pb-4">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171717]">
                      استمارة الانخراط في المدرسة الرياضية
                    </h2>
                    <p className="text-xs sm:text-sm text-neutral-600">
                      أدخل بيانات اللاعب وولي الأمر بدقة للحصول على رقم ملف مرجعي وتتبع موعد الحصة التجريبية.
                    </p>
                  </div>

                  {/* Honeypot field */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="portal-website">الموقع</label>
                    <input
                      id="portal-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="portal-player-name" className="block text-xs font-semibold text-neutral-700">
                        الاسم الكامل للاعب *
                      </label>
                      <input
                        id="portal-player-name"
                        type="text"
                        required
                        maxLength={100}
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder="مثال: آدم العمراني"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="portal-birth-year" className="block text-xs font-semibold text-neutral-700">
                        سنة ازدياد اللاعب *
                      </label>
                      <select
                        id="portal-birth-year"
                        value={birthYear}
                        onChange={(e) => handleBirthYearChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] font-mono tabular-nums"
                      >
                        {BIRTH_YEARS.map((y) => (
                          <option key={y} value={y}>
                            مواليد {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="portal-category" className="block text-xs font-semibold text-neutral-700">
                        الفئة العمرية المناسبة *
                      </label>
                      <select
                        id="portal-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      >
                        {ACADEMY_AGE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="portal-position" className="block text-xs font-semibold text-neutral-700">
                        المركز المفضل *
                      </label>
                      <select
                        id="portal-position"
                        value={preferredPosition}
                        onChange={(e) => setPreferredPosition(e.target.value as PlayerPosition)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      >
                        <option value="حارس مرمى">حارس مرمى</option>
                        <option value="مدافع">مدافع</option>
                        <option value="وسط ميدان">وسط ميدان</option>
                        <option value="مهاجم">مهاجم</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="portal-guardian-name" className="block text-xs font-semibold text-neutral-700">
                        الاسم الكامل لولي الأمر *
                      </label>
                      <input
                        id="portal-guardian-name"
                        type="text"
                        required
                        maxLength={100}
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="مثال: رشيد العمراني"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="portal-phone" className="block text-xs font-semibold text-neutral-700">
                        رقم هاتف ولي الأمر *
                      </label>
                      <input
                        id="portal-phone"
                        type="tel"
                        dir="ltr"
                        required
                        maxLength={30}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0612345678"
                        className="w-full px-3.5 py-2.5 text-sm text-right bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="portal-notes" className="block text-xs font-semibold text-neutral-700">
                      ملاحظات رياضية أو صحية (اختياري)
                    </label>
                    <textarea
                      id="portal-notes"
                      rows={3}
                      maxLength={400}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="مثال: سبق له اللعب في دوري الأحياء، أو أية ملاحظات صحية تهم المؤطر..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] resize-none"
                    />
                  </div>

                  <label className="flex items-start gap-3 p-3.5 rounded-lg bg-[#FAFAFA] border border-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={guardianConsent}
                      onChange={(e) => setGuardianConsent(e.target.checked)}
                      className="mt-1 accent-[#C8102E] w-4 h-4 shrink-0"
                    />
                    <span className="text-xs text-neutral-700 leading-relaxed">
                      بصفتي ولي أمر اللاعب، أؤكد صحة المعلومات المعبأة وأوافق على مشاركة ابني في الحصة التجريبية التقييمية والالتزام بالنظام الداخلي لمدرسة نادي الشباب الأصيلي.
                    </span>
                  </label>

                  {formError && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                    >
                      {isSubmitting ? 'جاري تسجيل الملف وإصدار الوصل...' : 'إرسال طلب التسجيل وإصدار الوصل'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Right Sidebar: Live Academy Info & Required Documents */}
            <aside className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#C8102E]">معطيات الفئة المختارة</p>
                  <h3 className="font-display text-lg font-bold text-[#171717]">
                    {selectedGroup?.label || category}
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                    {selectedGroup?.summary ||
                      'تأطير تقني وتربوي متكامل تحت إشراف أطر المدرسة الرياضية التابعة لنادي الشباب الأصيلي.'}
                  </p>
                </div>

                <dl className="pt-3 border-t border-neutral-200 space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-neutral-500 inline-flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                      <span>المشرف التقني</span>
                    </dt>
                    <dd className="font-medium text-[#171717]">
                      {selectedGroup?.coach && selectedGroup.coach !== 'غير محدد بعد'
                        ? selectedGroup.coach
                        : 'إطار تقني معتمد'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-neutral-500 inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                      <span>أيام التداريب</span>
                    </dt>
                    <dd className="font-medium text-[#171717]">
                      {selectedGroup?.schedule && selectedGroup.schedule !== 'سيتم تحديده لاحقاً'
                        ? selectedGroup.schedule
                        : 'الثلاثاء · الخميس · السبت'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-neutral-500 inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                      <span>مقر التداريب</span>
                    </dt>
                    <dd className="font-medium text-[#171717]">ملحق الملعب البلدي لأصيلة</dd>
                  </div>
                </dl>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#171717]">
                  <ShieldCheck className="w-5 h-5 text-[#C8102E] shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-base font-bold">
                    ملف الوثائق المطلوب بعد القبول المبدئي
                  </h3>
                </div>
                <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-700">
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#C8102E]">01.</span>
                    <span>نسخة من عقد الازدياد أو الحالة المدنية للاعب.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#C8102E]">02.</span>
                    <span>شهادة طبية تثبت القدرة على ممارسة كرة القدم.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#C8102E]">03.</span>
                    <span>صورتان شمسيتان حديثتان للاعب + نسخة من بطاقة ولي الأمر.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#C8102E]">04.</span>
                    <span>إحضار وصل التسجيل المرجعي عند الحضور للحصة التجريبية.</span>
                  </li>
                </ul>
              </div>

              {academyStaff.length > 0 && (
                <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#171717]">
                    من أطر المدرسة الرياضية
                  </h3>
                  <div className="divide-y divide-neutral-100">
                    {academyStaff.map((staff) => (
                      <div key={staff.id} className="py-2.5 first:pt-0 last:pb-0">
                        <p className="text-sm font-bold text-[#171717]">{staff.name}</p>
                        <p className="text-xs text-neutral-500">
                          {staff.role} · {staff.era}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}

        {/* TAB 2: TRACK APPLICATION STATUS */}
        {activeTab === 'track' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <form
              onSubmit={handleTrackSubmit}
              className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-5"
            >
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171717]">
                  تتبع حالة طلب التسجيل
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600">
                  أدخل رقم ملف التسجيل المرجعي ورقم هاتف ولي الأمر المسجل للتحقق من قرار اللجنة التقنية وموعد الحصة التجريبية.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="track-code" className="block text-xs font-semibold text-neutral-700">
                    رقم ملف التسجيل
                  </label>
                  <input
                    id="track-code"
                    type="text"
                    dir="ltr"
                    required
                    maxLength={40}
                    value={trackCode}
                    onChange={(e) => setTrackCode(e.target.value)}
                    placeholder="ACA-2026-123456"
                    className="w-full px-3.5 py-2.5 text-sm text-left bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] font-mono uppercase"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="track-phone" className="block text-xs font-semibold text-neutral-700">
                    رقم هاتف ولي الأمر
                  </label>
                  <input
                    id="track-phone"
                    type="tel"
                    dir="ltr"
                    required
                    maxLength={30}
                    value={trackPhone}
                    onChange={(e) => setTrackPhone(e.target.value)}
                    placeholder="0612345678"
                    className="w-full px-3.5 py-2.5 text-sm text-right bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] font-mono"
                  />
                </div>
              </div>

              {trackError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                >
                  {trackError}
                </p>
              )}

              <button
                type="submit"
                disabled={trackLoading}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{trackLoading ? 'جاري البحث والتحقق...' : 'التحقق من حالة الطلب'}</span>
              </button>
            </form>

            {trackSearched && !trackedResult && (
              <div className="bg-white border border-neutral-200 rounded-xl p-6 text-center space-y-2">
                <p className="font-display text-base font-bold text-[#171717]">
                  لم يتم العثور على طلب بهذا الرمز
                </p>
                <p className="text-xs sm:text-sm text-neutral-500">
                  يرجى التأكد من كتابة رقم الملف بشكل صحيح مثل ACA-2026-123456.
                </p>
              </div>
            )}

            {trackedResult && (
              <div className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                  <div>
                    <span className="block text-xs text-neutral-500">ملف التسجيل رقم</span>
                    <span className="font-mono tabular-nums text-lg font-bold text-[#C8102E]" dir="ltr">
                      {trackedResult.referenceCode}
                    </span>
                  </div>
                  <StatusBadge status={trackedResult.status} />
                </div>

                {/* Progress Timeline */}
                <div className="grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="p-3 rounded-lg bg-[#FAFAFA] border border-neutral-200 space-y-1">
                    <span className="block font-bold text-[#15803D]">1. استلام الملف</span>
                    <span className="block text-neutral-500">{trackedResult.submittedAt}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAFAFA] border border-neutral-200 space-y-1">
                    <span className="block font-bold text-[#171717]">2. الفرز التقني</span>
                    <span className="block text-neutral-500">
                      {trackedResult.status === 'قيد المراجعة' ? 'قيد الدراسة' : 'تمت المراجعة'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAFAFA] border border-neutral-200 space-y-1">
                    <span className="block font-bold text-[#171717]">3. القرار النهائي</span>
                    <span className="block text-neutral-600">{trackedResult.status}</span>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm pt-2">
                  <div>
                    <dt className="text-xs text-neutral-500">الفئة العمرية</dt>
                    <dd className="font-medium text-[#171717]">{trackedResult.category}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-neutral-500">المركز المفضل</dt>
                    <dd className="font-medium text-[#171717]">{trackedResult.preferredPosition}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-neutral-500">سنة الميلاد</dt>
                    <dd className="font-medium text-[#171717]">
                      {trackedResult.birthYear || 'غير محددة'}
                    </dd>
                  </div>
                </dl>

                {(trackedResult.trialDate || trackedResult.adminNote) && (
                  <div className="p-4 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-2 text-sm">
                    {trackedResult.trialDate && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-neutral-500">موعد الحصة التجريبية المحدد</span>
                        <span className="font-bold text-[#15803D]">{trackedResult.trialDate}</span>
                      </div>
                    )}
                    {trackedResult.adminNote && (
                      <div className="space-y-1 pt-1">
                        <span className="block text-xs text-neutral-500">توجيه الإدارة التقنية</span>
                        <p className="text-neutral-700 leading-relaxed">{trackedResult.adminNote}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MY SUBMITTED REQUESTS */}
        {activeTab === 'requests' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-[#171717]">
                  سجل طلبات التسجيل المرسلة
                </h2>
                <p className="text-xs sm:text-sm text-neutral-500">
                  {user
                    ? 'يتم حفظ ومزامنة جميع طلباتك المرتبطة بحسابك تلقائياً مع تحديثات الإدارة.'
                    : 'الطلبات المرسلة من هذا الجهاز محفوظة هنا، ويمكنك تحميل وصل التسجيل أو تتبع التحديثات.'}
                </p>
              </div>

              {myRegistrations.length > 0 && (
                <button
                  type="button"
                  disabled={refreshingStatuses}
                  onClick={() => void handleManualRefreshRequests()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 hover:border-[#C8102E] hover:text-[#C8102E] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshingStatuses ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>تحديث حالة الطلبات</span>
                </button>
              )}
            </div>

            {myRegistrations.length === 0 ? (
              <div className="bg-white border border-dashed border-neutral-300 rounded-xl p-10 text-center space-y-4">
                <ClipboardList className="w-9 h-9 text-neutral-400 mx-auto" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-display text-base font-bold text-[#171717]">
                    لم ترسل أي طلبات تسجيل بعد
                  </p>
                  <p className="text-xs sm:text-sm text-neutral-500">
                    يمكنك تقديم طلب تسجيل جديد الآن أو تتبع طلب أرسلته سابقاً عبر رقمه المرجعي.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('apply')}
                    className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
                  >
                    تقديم طلب تسجيل جديد
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('track')}
                    className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-neutral-700 border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
                  >
                    تتبع برقم الملف
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {myRegistrations.map((reg) => (
                  <article
                    key={reg.id}
                    className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
                        <span
                          className="font-mono tabular-nums text-sm font-bold text-[#C8102E]"
                          dir="ltr"
                        >
                          {reg.referenceCode}
                        </span>
                        <StatusBadge status={reg.status} />
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-display text-lg font-bold text-[#171717]">
                          {reg.playerName}
                        </h3>
                        <p className="text-xs text-neutral-500">
                          {reg.category} · {reg.preferredPosition} · أُرسل في {reg.submittedAt}
                        </p>
                      </div>

                      <p className="text-xs text-neutral-600">
                        ولي الأمر: <span className="font-medium text-[#171717]">{reg.guardianName}</span> · الهاتف:{' '}
                        <span className="font-mono" dir="ltr">
                          {reg.phone}
                        </span>
                      </p>

                      {(reg.trialDate || reg.adminNote) && (
                        <div className="p-3 rounded-lg bg-[#FAFAFA] border border-neutral-200 text-xs space-y-1">
                          {reg.trialDate && (
                            <p className="font-semibold text-[#15803D]">
                              موعد الحصة التجريبية: {reg.trialDate}
                            </p>
                          )}
                          {reg.adminNote && <p className="text-neutral-600">{reg.adminNote}</p>}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={downloadingCode === reg.referenceCode}
                        onClick={() => void handleDownloadReceipt(reg)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {downloadingCode === reg.referenceCode ? 'جاري التجهيز...' : 'تحميل الوصل'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyCode(reg.referenceCode)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-700 border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
                      >
                        {copiedCode === reg.referenceCode ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedCode === reg.referenceCode ? 'تم النسخ' : 'نسخ المرجع'}</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
