import { CheckCircle2, ArrowLeft, ClipboardList, Images, Search } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { NewsArticle, PlayerPosition } from '../types/club';
import { AcademyPortalTab } from './AcademyRegistrationPortal';
import { ResilientImage } from './ResilientImage';

interface AcademyNewsSectionProps {
  onSelectArticle: (article: NewsArticle) => void;
  onOpenAcademyPortal?: (tab?: AcademyPortalTab) => void;
}

const AGE_CATEGORIES = [
  'فئة الكتاكيت (مواليد 2015 - 2018)',
  'فئة البراعم (مواليد 2013 - 2014)',
  'فئة الصغار (مواليد 2011 - 2012)',
  'فئة الفتيان (مواليد 2009 - 2010)',
];

export function AcademyNewsSection({ onSelectArticle, onOpenAcademyPortal }: AcademyNewsSectionProps) {
  const { newsArticles, myRegistrations, addRegistration } = useClubStore();
  const [playerName, setPlayerName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState(AGE_CATEGORIES[0]);
  const [preferredPosition, setPreferredPosition] = useState('وسط ميدان');
  const [website, setWebsite] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptCode, setReceiptCode] = useState<string | null>(null);

  const featuredNews = newsArticles.filter((a) => a.featured);
  const secondaryNews = newsArticles.filter((a) => !a.featured);

  const handleAcademySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    // Silent honeypot protection against automated form bots
    if (website.trim().length > 0) {
      return;
    }

    const cleanName = playerName.trim();
    const cleanGuardian = guardianName.trim();
    const cleanPhone = phone.replace(/\s+/g, '');

    if (cleanName.length < 3) {
      setFormError('يرجى إدخال الاسم الكامل للاعب (3 أحرف على الأقل).');
      return;
    }
    if (cleanGuardian.length < 3) {
      setFormError('يرجى إدخال اسم ولي الأمر.');
      return;
    }
    if (!/^(0|\+212)[5-7][0-9]{8}$/.test(cleanPhone) && cleanPhone.length < 9) {
      setFormError('يرجى إدخال رقم هاتف صحيح للتواصل وتأكيد موعد الاختبار.');
      return;
    }

    setIsSubmitting(true);
    try {
      const code = await addRegistration({
        playerName: cleanName,
        guardianName: cleanGuardian,
        phone: cleanPhone,
        category,
        preferredPosition: preferredPosition as PlayerPosition,
      });
      setReceiptCode(code);
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'تعذر إرسال الطلب حالياً. يرجى المحاولة مجدداً.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setPlayerName('');
    setGuardianName('');
    setPhone('');
    setWebsite('');
    setFormError('');
    setReceiptCode(null);
  };

  return (
    <section id="news" className="py-16 lg:py-20 bg-[#FAFAFA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Asymmetric Bento News Grid */}
        <div className="space-y-8">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#C8102E]">
              03. أخبار النادي والبلاغات الرسمية
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
              مستجدات الفئات السنية ومدرسة النادي
            </h2>
          </div>

          {newsArticles.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center space-y-2">
              <p className="font-display text-base font-bold text-[#171717]">
                لا توجد أخبار أو بلاغات منشورة حالياً
              </p>
              <p className="text-xs sm:text-sm text-neutral-500">
                ستظهر هنا أخبار النادي وبلاغات الفئات السنية ومدرسة النادي فور نشرها من طرف الإدارة.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {featuredNews.map((article, idx) => (
                <article
                  key={article.id}
                  className={`${
                    idx === 0 ? 'lg:col-span-7' : 'lg:col-span-5'
                  } bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between`}
                >
                  <div>
                    {article.image && (
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-900">
                        <ResilientImage
                          src={article.image}
                          alt={article.title}
                          className="w-full h-full object-cover"
                          fallbackTitle={article.title}
                        />
                        {article.images && article.images.length > 1 && (
                          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-bold text-white bg-black/60 backdrop-blur-xs flex items-center gap-1.5 font-mono">
                            <Images className="w-3.5 h-3.5" />
                            <span>{article.images.length} صور</span>
                          </span>
                        )}
                      </div>
                    )}
                    <div className="p-6 space-y-3">
                      <p className="text-xs text-neutral-500">
                        {article.category} · {article.date} · {article.readTime}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#171717] leading-snug">
                        {article.title}
                      </h3>
                      <p className="text-sm text-neutral-600 leading-relaxed">
                        {article.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectArticle(article)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C8102E] hover:text-[#A00D24] cursor-pointer"
                    >
                      <span>قراءة الخبر وعرض الصور</span>
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}

              {secondaryNews.map((article) => (
                <article
                  key={article.id}
                  className="lg:col-span-6 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col sm:flex-row justify-between"
                >
                  {article.image && (
                    <div className="relative sm:w-44 aspect-[16/10] sm:aspect-auto shrink-0 overflow-hidden bg-neutral-900">
                      <ResilientImage
                        src={article.image}
                        alt={article.title}
                        className="w-full h-full object-cover"
                        fallbackTitle={article.title}
                      />
                      {article.images && article.images.length > 1 && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white bg-black/60 font-mono">
                          {article.images.length} صور
                        </span>
                      )}
                    </div>
                  )}
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <p className="text-xs text-neutral-500">
                        {article.category} · {article.date} · {article.readTime}
                      </p>
                      <h3 className="font-display text-base sm:text-lg font-bold text-[#171717] leading-snug">
                        {article.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed line-clamp-2">
                        {article.excerpt}
                      </p>
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectArticle(article)}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#C8102E] hover:text-[#A00D24] cursor-pointer"
                      >
                        <span>عرض التفاصيل والصور</span>
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* School Registration Section */}
        <div
          id="academy"
          className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
        >
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-[#C8102E]">
              04. مدرسة النادي
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] text-balance">
              سجّل ابنك في مدرسة النادي الرسمية
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
              تستقبل مدرسة النادي المواهب الشابة من أبناء أصيلة والنواحي ضمن برنامج يجمع بين التأطير التقني المعتمد والانضباط التربوي.
            </p>
            <dl className="pt-4 border-t border-neutral-200 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-neutral-500">أيام التدريب</dt>
                <dd className="font-medium text-[#171717]">الثلاثاء · الخميس · السبت</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-neutral-500">الملعب المخصص</dt>
                <dd className="font-medium text-[#171717]">ملحق الملعب البلدي لأصيلة</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-neutral-500">التأطير التقني</dt>
                <dd className="font-medium text-[#171717]">مدربون حاصلون على رخص جامعية</dd>
              </div>
            </dl>

            {onOpenAcademyPortal && (
              <div className="pt-4 border-t border-neutral-200 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenAcademyPortal('apply')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#171717] hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4" aria-hidden="true" />
                  <span>فتح فضاء التسجيل المتكامل</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAcademyPortal('track')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#C8102E] bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>
                    تتبع طلبي{myRegistrations.length > 0 ? ` (${myRegistrations.length})` : ''}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            {receiptCode ? (
              <div className="p-6 sm:p-8 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-5">
                <div className="flex items-center gap-3 text-emerald-700">
                  <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-xl font-bold text-[#171717]">
                    تم تسجيل طلب الانخراط بنجاح
                  </h3>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  سيتواصل معكم المنسق التقني لمدرسة النادي لتأكيد موعد الحصة التجريبية للاعب{' '}
                  <span className="font-semibold text-[#171717]">{playerName}</span> ضمن{' '}
                  <span className="font-semibold text-[#171717]">{category}</span>.
                </p>
                <div className="p-4 bg-white border border-neutral-200 rounded-lg flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs text-neutral-500">رقم ملف التسجيل</span>
                  <span className="font-mono tabular-nums font-bold text-[#C8102E]" dir="ltr">
                    {receiptCode}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {onOpenAcademyPortal && (
                    <button
                      type="button"
                      onClick={() => onOpenAcademyPortal('requests')}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors cursor-pointer"
                    >
                      تحميل الوصل وتتبع الطلب في فضاء التسجيل
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2.5 text-sm font-semibold text-[#171717] border border-neutral-300 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                  >
                    تقديم طلب جديد
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAcademySubmit} noValidate className="space-y-4">
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="academy-website">الموقع الإلكتروني</label>
                  <input
                    id="academy-website"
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
                    <label
                      htmlFor="academy-player-name"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      الاسم الكامل للاعب
                    </label>
                    <input
                      id="academy-player-name"
                      type="text"
                      maxLength={100}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="مثال: آدم العمراني"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="academy-guardian-name"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      اسم ولي الأمر
                    </label>
                    <input
                      id="academy-guardian-name"
                      type="text"
                      maxLength={100}
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="مثال: رشيد العمراني"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="academy-phone"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      رقم هاتف ولي الأمر
                    </label>
                    <input
                      id="academy-phone"
                      type="tel"
                      dir="ltr"
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0612345678"
                      className="w-full px-3.5 py-2.5 text-sm text-right bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="academy-position"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      المركز المفضل
                    </label>
                    <select
                      id="academy-position"
                      value={preferredPosition}
                      onChange={(e) => setPreferredPosition(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    >
                      <option value="حارس مرمى">حارس مرمى</option>
                      <option value="مدافع">مدافع</option>
                      <option value="وسط ميدان">وسط ميدان</option>
                      <option value="مهاجم">مهاجم</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="academy-category"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    الفئة العمرية
                  </label>
                  <select
                    id="academy-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                  >
                    {AGE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                    {formError}
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                  >
                    {isSubmitting ? 'جاري إرسال الطلب...' : 'إرسال طلب التسجيل في مدرسة النادي'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
