import { Check, Crown, ImagePlus, Plus, Star, Trash2, Upload, User, X } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { ClubPersonality } from '../types/club';
import { sanitizeImageUrl } from '../utils/security';
import {
  compressAndWatermarkImageFile,
  generatePersonalityPortraitImage,
} from '../utils/watermark';
import { ResilientImage } from './ResilientImage';

const CATEGORIES: Array<'الكل' | ClubPersonality['category']> = [
  'الكل',
  'الرؤساء التاريخيون',
  'أساطير العصر الذهبي',
  'النجوم القدامى',
  'المدربون التاريخيون',
  'أطر المدرسة الرياضية',
];

const PERSONALITY_CATEGORIES: Array<ClubPersonality['category']> = [
  'الرؤساء التاريخيون',
  'أساطير العصر الذهبي',
  'النجوم القدامى',
  'المدربون التاريخيون',
  'أطر المدرسة الرياضية',
];

export function TeamPersonalitiesSection() {
  const {
    personalities,
    isAdmin,
    watermarkLogoUrl,
    addPersonality,
    updatePersonality,
    deletePersonality,
  } = useClubStore();

  const [selectedCategory, setSelectedCategory] = useState<'الكل' | ClubPersonality['category']>('الكل');
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [category, setCategory] = useState<ClubPersonality['category']>('أساطير العصر الذهبي');
  const [era, setEra] = useState('');
  const [highlights, setHighlights] = useState('');
  const [badge, setBadge] = useState('');
  const [bio, setBio] = useState('');
  const [portrait, setPortrait] = useState('');
  const [rawPortraitSource, setRawPortraitSource] = useState('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [generatingCardId, setGeneratingCardId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const portraitInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const handlePortraitUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (portraitInputRef.current) portraitInputRef.current.value = '';
    if (!file) return;

    setIsProcessingImage(true);
    try {
      const protectedDataUrl = await compressAndWatermarkImageFile(file, {
        maxWidth: 480,
        maxHeight: 600,
        maxChars: 110000,
        isPortrait: true,
        watermarkLogoUrl,
      });
      setRawPortraitSource(protectedDataUrl);
      setPortrait(protectedDataUrl);
      showNotice('تمت معالجة الصورة وحمايتها باللوغو بنجاح');
    } catch {
      showNotice('تعذر معالجة الصورة المختارة');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleGenerateFormPortrait = async () => {
    if (name.trim().length < 2) {
      showNotice('يرجى كتابة الاسم الكامل للشخصية قبل توليد البورطري');
      return;
    }
    setIsProcessingImage(true);
    try {
      const source = rawPortraitSource || (!portrait.startsWith('data:image/jpeg') ? portrait : '');
      const generated = await generatePersonalityPortraitImage({
        name: name.trim(),
        role: role.trim() || category,
        category,
        era: era.trim() || 'تاريخ النادي',
        badge: badge.trim() || category,
        sourceImage: source || undefined,
        watermarkLogoUrl,
      });
      setPortrait(generated);
      showNotice('تم توليد البورطري في صورة محمية باللوغو بنجاح');
    } catch {
      showNotice('تعذر توليد البورطري حالياً');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleGenerateCardPortrait = async (person: ClubPersonality) => {
    setGeneratingCardId(person.id);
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
      showNotice(`تم توليد ونشر بورطري «${person.name}» بنجاح`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'تعذر توليد البورطري');
    } finally {
      setGeneratingCardId(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || role.trim().length < 2) {
      showNotice('يرجى إدخال الاسم والصفة في النادي');
      return;
    }

    const parsedHighlights = highlights
      .split(/[,،\n]/)
      .map((h) => h.trim())
      .filter(Boolean);

    setIsSubmitting(true);
    try {
      await addPersonality({
        name: name.trim(),
        role: role.trim(),
        category,
        era: era.trim() || 'تاريخ النادي',
        highlights: parsedHighlights.length > 0 ? parsedHighlights : [role.trim()],
        bio: bio.trim() || role.trim(),
        badge: badge.trim() || category,
        portrait: portrait.trim() || undefined,
      });
      setName('');
      setRole('');
      setEra('');
      setHighlights('');
      setBadge('');
      setBio('');
      setPortrait('');
      setRawPortraitSource('');
      setShowAddForm(false);
      showNotice('تم إدراج الشخصية ضمن بوابة شخصيات الفريق بنجاح');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'تعذر حفظ الشخصية');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredPersonalities = personalities.filter((p) =>
    selectedCategory === 'الكل' ? true : p.category === selectedCategory
  );

  return (
    <section id="personalities" className="py-16 lg:py-20 bg-[#FAFAFA] border-b border-neutral-200 relative">
      {notice && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#171717] text-white px-5 py-3 rounded-xl shadow-xl border border-white/10 flex items-center gap-2.5 text-xs sm:text-sm">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-4 max-w-3xl">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-[#C8102E]" aria-hidden="true" />
              <p className="text-xs font-semibold text-[#C8102E]">
                03. بوابـة شخصيات وفريق الأساطير
              </p>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#171717] text-balance">
              أساطير وشخصيات تاريخية صنعت مجد نادي الشباب الأصيلي
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
              منذ التأسيس سنة 1956، تعاقب على حمل قميص النادي وقيادة مسيرته رجال أبطال ومواهب استثنائية خلّدت اسم مدينة أصيلة في سجلات كرة القدم الوطنية.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{showAddForm ? 'إخفاء نموذج الإضافة' : 'إضافة شخصية للفريق'}</span>
            </button>
          )}
        </div>

        {/* Admin Inline Creation Portal */}
        {isAdmin && showAddForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6 shadow-xs"
          >
            <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#171717]">
                  إضافة شخصية جديدة إلى بوابة شخصيات الفريق
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  يتم دمغ وحماية كل صورة محمّلة تلقائياً بشعار الحماية المعتمد للنادي.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                aria-label="إغلاق النموذج"
                className="p-2 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">
                  الاسم الكامل <span className="text-[#C8102E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم الكامل للشخصية"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">
                  الصفة أو الدور في النادي <span className="text-[#C8102E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="مثال: قائد الفريق السابق / رئيس سابق"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">
                  الفئة <span className="text-[#C8102E]">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ClubPersonality['category'])}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                >
                  {PERSONALITY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">الحقبة / الفترة</label>
                <input
                  type="text"
                  maxLength={80}
                  value={era}
                  onChange={(e) => setEra(e.target.value)}
                  placeholder="مثال: 1978 - 1986"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">الوسام / التوصيف</label>
                <input
                  type="text"
                  maxLength={60}
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="مثال: عميد اللاعبين"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">أبرز المحطات</label>
                <input
                  type="text"
                  maxLength={200}
                  value={highlights}
                  onChange={(e) => setHighlights(e.target.value)}
                  placeholder="أبرز الإنجازات والمساهمات"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7 space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700">السيرة والمسار</label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="نبذة تاريخية عن مسيرة الشخصية وعطائها داخل النادي..."
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] resize-none"
                />
              </div>

              <div className="lg:col-span-5 space-y-2">
                <label className="block text-xs font-semibold text-neutral-700">
                  الصورة الشخصية (محمية باللوغو تلقائياً)
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-20 rounded-lg border border-neutral-200 bg-neutral-100 overflow-hidden shrink-0 flex items-center justify-center">
                    {sanitizeImageUrl(portrait) ? (
                      <img
                        src={sanitizeImageUrl(portrait)}
                        alt=""
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                        className="w-full h-full object-cover object-top select-none"
                      />
                    ) : (
                      <User className="w-6 h-6 text-neutral-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      ref={portraitInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePortraitUpload}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => portraitInputRef.current?.click()}
                        disabled={isProcessingImage}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-neutral-300 bg-white hover:bg-neutral-50 rounded-lg cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                        <span>{isProcessingImage ? 'جارٍ التجهيز...' : 'رفع صورة محمية'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleGenerateFormPortrait()}
                        disabled={isProcessingImage}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#171717] hover:bg-[#C8102E] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>توليد بورطري في صورة</span>
                      </button>
                      {portrait && (
                        <button
                          type="button"
                          onClick={() => {
                            setPortrait('');
                            setRawPortraitSource('');
                          }}
                          className="text-xs text-neutral-500 hover:text-red-600 cursor-pointer"
                        >
                          إزالة
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      value={portrait.startsWith('data:') ? '' : portrait}
                      onChange={(e) => {
                        setRawPortraitSource(e.target.value);
                        setPortrait(e.target.value);
                      }}
                      placeholder="أو ضع رابط صورة مباشر https://..."
                      dir="ltr"
                      className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isProcessingImage}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {isSubmitting ? 'جارٍ الحفظ...' : 'حفظ ونشر الشخصية'}
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="تصفية شخصيات النادي"
          className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-4"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#C8102E] text-white shadow-xs'
                    : 'bg-white text-neutral-700 hover:bg-neutral-100 border border-neutral-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Empty State or Cards Grid */}
        {filteredPersonalities.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-red-50 text-[#C8102E] flex items-center justify-center mx-auto">
              <Star className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="font-display text-lg font-bold text-[#171717]">
                {personalities.length === 0
                  ? 'بوابة شخصيات الفريق فارغة حالياً'
                  : 'لا توجد شخصيات مسجلة ضمن هذا التصنيف حالياً'}
              </h3>
              <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed">
                {personalities.length === 0
                  ? 'سيتم إدراج سير الأساطير، الرؤساء التاريخيين، أطر المدرسة الرياضية والنجوم القدامى لنادي الشباب الأصيلي تدريجياً من طرف إدارة النادي.'
                  : 'يمكنك اختيار تصنيف آخر أو إضافة شخصية جديدة من خلال بوابة الإدارة.'}
              </p>
            </div>
            {isAdmin && personalities.length === 0 && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>إضافة أول شخصية الآن</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPersonalities.map((person) => (
              <article
                key={person.id}
                className="group bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#1A0509]">
                    {person.portrait ? (
                      <ResilientImage
                        src={person.portrait}
                        alt={`${person.name} - ${person.role}`}
                        className="w-full h-full object-cover object-top"
                        fallbackTitle={person.name}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#2B0A10] to-[#140407] text-neutral-200 p-6 text-center select-none">
                        <img
                          src={watermarkLogoUrl}
                          alt=""
                          draggable={false}
                          className="w-16 h-16 object-contain opacity-85 mb-3"
                        />
                        <span className="font-display text-sm font-bold text-white">
                          {person.name}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-6 space-y-3">
                    <p className="text-xs font-medium text-[#C8102E]">
                      {person.category} · {person.era}
                      {person.badge && person.badge !== person.category ? ` · ${person.badge}` : ''}
                    </p>
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#171717]">
                        {person.name}
                      </h3>
                      <p className="text-xs font-medium text-neutral-500 mt-0.5">{person.role}</p>
                    </div>
                    <p className="text-sm text-neutral-700 leading-relaxed line-clamp-3">
                      {person.bio}
                    </p>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-neutral-100 bg-[#FAFAFA] flex items-center justify-between gap-3">
                  <span className="text-xs text-neutral-600 line-clamp-1">
                    {Array.isArray(person.highlights) ? person.highlights.join(' · ') : person.highlights}
                  </span>
                  {isAdmin && (
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={generatingCardId === person.id}
                        onClick={() => void handleGenerateCardPortrait(person)}
                        title="توليد بورطري في صورة محمية"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 bg-white border border-neutral-200 hover:border-[#C8102E] hover:text-[#C8102E] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{generatingCardId === person.id ? 'جارٍ التوليد...' : 'توليد بورطري'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void deletePersonality(person.id)
                            .then(() => showNotice('تمت إزالة الشخصية من البوابة'))
                            .catch((err) =>
                              showNotice(err instanceof Error ? err.message : 'تعذر الحذف')
                            );
                        }}
                        aria-label={`حذف ${person.name}`}
                        className="text-neutral-400 hover:text-red-600 p-1 rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
