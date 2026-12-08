import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Link as LinkIcon,
  MapPin,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES } from '../data/clubData';
import { GalleryCategory, GalleryPhoto } from '../types/club';
import { isSafeImageUrl, sanitizeImageUrl } from '../utils/security';
import { compressAndWatermarkImageFile } from '../utils/watermark';
import { ResilientImage } from './ResilientImage';

const CATEGORIES: GalleryCategory[] = [
  'الكل',
  'المباريات الرسمية',
  'الحصص التدريبية',
  'مدرسة النادي والناشئين',
  'أجواء الملعب والجماهير',
];

const PRESET_SAMPLES = [
  {
    title: 'لقطة حماسية من مواجهة الديربي',
    category: 'المباريات الرسمية' as const,
    url: CLUB_IMAGES.derbyAction,
    location: 'الملعب البلدي لأصيلة',
    description: 'ضغط هجومي وتدخل دفاعي قوي في شوط المباراة الثاني أمام أنظار جماهير أصيلة.',
    tags: ['الشباب_الأصيلي', 'ديربي', 'مباريات'],
  },
  {
    title: 'حصة تدريبية عند غروب شمس ساحل أصيلة',
    category: 'الحصص التدريبية' as const,
    url: CLUB_IMAGES.trainingSunset,
    location: 'ساحل أصيلة الرياضي',
    description: 'تركيز بدني وفني وتناغم عالي بين عناصر الفريق تحضيراً للجولة القادمة.',
    tags: ['تدريبات', 'الساحل', 'اللياقة_البدنية'],
  },
  {
    title: 'فرحة لاعبي النادي بعد تسجيل هدف الانتصار',
    category: 'المباريات الرسمية' as const,
    url: CLUB_IMAGES.matchCelebration,
    location: 'الملعب البلدي لأصيلة',
    description: 'لحظة الفرح العارمة بهدف الحسم والاحتفال الجماعي مع المشجعين في المدرجات.',
    tags: ['أهداف', 'انتصار', 'أصيلة'],
  },
  {
    title: 'تألق مواهب مدرسة نادي الشباب الأصيلي',
    category: 'مدرسة النادي والناشئين' as const,
    url: CLUB_IMAGES.academyTraining,
    location: 'ملعب التكوين والناشئين',
    description: 'تطبيق التمارين التكتيكية وصقل المهارات الفردية للفئات الصغرى والبراعم.',
    tags: ['أكاديمية_النادي', 'ناشئون', 'مستقبل_الشباب'],
  },
  {
    title: 'تدخل حاسم وتصدي مذهل لحارس المرمى',
    category: 'المباريات الرسمية' as const,
    url: CLUB_IMAGES.goalkeeperSave,
    location: 'الملعب البلدي لأصيلة',
    description: 'براعة حارس مرمى الشباب الأصيلي في الذود عن شباك النادي في الدقائق الحرجة.',
    tags: ['حراسة_المرمى', 'تصدي', 'الشباك'],
  },
];

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxChars?: number;
  watermarkLogoUrl?: string | null;
  watermarkEnabled?: boolean;
  isPortrait?: boolean;
}

export function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<string> {
  return compressAndWatermarkImageFile(file, options);
}

interface StagedPhoto {
  id: string;
  base64: string;
  name: string;
  title: string;
}

export function ClubGallerySection() {
  const {
    galleryPhotos,
    addGalleryPhoto,
    addGalleryPhotosBatch,
    deleteGalleryPhoto,
    watermarkLogoUrl,
    isAdmin,
  } = useClubStore();
  const photos = galleryPhotos || [];
  const [selectedCategory, setSelectedCategory] = useState<GalleryCategory>('الكل');
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);

  // Add Photo Box State
  const [showAddBox, setShowAddBox] = useState(false);
  const [photoSourceType, setPhotoSourceType] = useState<'upload' | 'url' | 'presets'>('upload');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Exclude<GalleryCategory, 'الكل'>>('المباريات الرسمية');
  const [location, setLocation] = useState('الملعب البلدي لأصيلة');
  const [date, setDate] = useState('2026');
  const [imageUrl, setImageUrl] = useState('');
  const [stagedFiles, setStagedFiles] = useState<StagedPhoto[]>([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('الشباب الأصيلي, مباريات');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredPhotos = photos.filter((photo) =>
    selectedCategory === 'الكل' ? true : photo.category === selectedCategory
  );

  const activePhoto =
    activePhotoIndex !== null ? filteredPhotos[activePhotoIndex] : null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleNext = useCallback(() => {
    if (activePhotoIndex === null) return;
    setActivePhotoIndex((prev) => (prev! + 1) % filteredPhotos.length);
  }, [activePhotoIndex, filteredPhotos.length]);

  const handlePrev = useCallback(() => {
    if (activePhotoIndex === null) return;
    setActivePhotoIndex((prev) =>
      prev! === 0 ? filteredPhotos.length - 1 : prev! - 1
    );
  }, [activePhotoIndex, filteredPhotos.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activePhotoIndex === null) return;
      if (e.key === 'Escape') setActivePhotoIndex(null);
      if (e.key === 'ArrowRight') handlePrev();
      if (e.key === 'ArrowLeft') handleNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePhotoIndex, handleNext, handlePrev]);

  // Multiple file selection handler
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setIsProcessingFiles(true);
    try {
      const results: StagedPhoto[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        try {
          const comp = await compressImageFile(f, { watermarkLogoUrl });
          results.push({
            id: `staged-${Date.now()}-${i}`,
            base64: comp,
            name: f.name,
            title: f.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
          });
        } catch {
          // Ignore individual file error
        }
      }
      setStagedFiles((prev) => [...prev, ...results]);
      if (!title && results.length > 0) {
        setTitle(results[0].title);
      }
      showToast(
        results.length > 1
          ? `تم تجهيز ${results.length} صور للرفع الجماعي!`
          : `تم تجهيز الصورة بنجاح`
      );
    } catch {
      showToast('تعذر معالجة بعض الصور المختارة.');
    } finally {
      setIsProcessingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveStagedPhoto = (id: string) => {
    setStagedFiles((prev) => prev.filter((p) => p.id !== id));
  };

  const handleUpdateStagedTitle = (id: string, newTitle: string) => {
    setStagedFiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, title: newTitle } : p))
    );
  };

  const handleSelectPreset = (preset: (typeof PRESET_SAMPLES)[0]) => {
    setTitle(preset.title);
    setCategory(preset.category);
    setImageUrl(preset.url);
    setLocation(preset.location);
    setDescription(preset.description);
    setTagsInput(preset.tags.join(', '));
    showToast(`تم اختيار نموذج "${preset.title}"`);
  };

  const handleAddPhotoSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (photoSourceType === 'upload') {
      if (stagedFiles.length === 0) {
        showToast('يرجى اختيار صورة واحدة أو مجموعة صور من جهازك أولاً.');
        return;
      }
    } else {
      if (!imageUrl.trim()) {
        showToast('يرجى وضع رابط الصورة أو اختيار نموذج.');
        return;
      }
      if (!isSafeImageUrl(imageUrl.trim())) {
        showToast('يرجى إدخال رابط صورة آمن وصالح (https://).');
        return;
      }
      if (!title.trim()) {
        showToast('يرجى كتابة عنوان للصورة.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);

      if (photoSourceType === 'upload') {
        if (stagedFiles.length > 1) {
          // BATCH UPLOAD FOR MULTIPLE PHOTOS
          const baseTitle = title.trim() || 'لقطة من نادي الشباب الأصيلي';
          const batchToInsert = stagedFiles.map((sf, idx) => ({
            title: sf.title.trim() || `${baseTitle} (${idx + 1})`,
            category,
            date: date.trim() || '2026',
            location: location.trim() || 'الملعب البلدي لأصيلة',
            image: sf.base64,
            description: description.trim() || baseTitle,
            tags: parsedTags.length > 0 ? parsedTags : ['الشباب الأصيلي'],
          }));

          await addGalleryPhotosBatch(batchToInsert);
          setStagedFiles([]);
          setTitle('');
          setDescription('');
          setShowAddBox(false);
          showToast(`تم رفع ونشر ${batchToInsert.length} صور بنجاح في المعرض دفعة واحدة!`);
        } else {
          // SINGLE PHOTO FROM UPLOAD
          const sf = stagedFiles[0];
          await addGalleryPhoto({
            title: title.trim() || sf.title || 'لقطة النادي',
            category,
            date: date.trim() || '2026',
            location: location.trim() || 'الملعب البلدي لأصيلة',
            image: sf.base64,
            description: description.trim() || title.trim(),
            tags: parsedTags.length > 0 ? parsedTags : ['الشباب الأصيلي'],
          });
          setStagedFiles([]);
          setTitle('');
          setDescription('');
          setShowAddBox(false);
          showToast('تمت إضافة الصورة بنجاح وتحديث المعرض!');
        }
      } else {
        // DIRECT URL OR PRESET
        await addGalleryPhoto({
          title: title.trim(),
          category,
          date: date.trim() || '2026',
          location: location.trim() || 'الملعب البلدي لأصيلة',
          image: imageUrl.trim(),
          description: description.trim() || title.trim(),
          tags: parsedTags.length > 0 ? parsedTags : ['الشباب الأصيلي'],
        });
        setTitle('');
        setImageUrl('');
        setDescription('');
        setShowAddBox(false);
        showToast('تمت إضافة الصورة بنجاح وتحديث المعرض!');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر حفظ الصور';
      showToast(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="gallery" className="py-16 lg:py-20 bg-white border-b border-neutral-200 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#171717] text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-3 text-sm animate-bounce">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 border border-red-200/60 text-[#C8102E] text-xs font-semibold">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>معرض صور نادي الشباب الأصيلي</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#171717] text-balance">
              لقطات حية من التدريبات والمباريات الرسمية
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
              توثيق بصري عالي الجودة يجسد حماس المنافسات، روح الفريق في الحصص التدريبية على ساحل أصيلة، وتألق مواهب مدرسة النادي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs text-neutral-500 font-mono tabular-nums bg-neutral-100 border border-neutral-200 px-3.5 py-2.5 rounded-xl">
              إجمالي الصور: <span className="font-bold text-[#C8102E]">{photos.length}</span> صورة
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAddBox((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-xl transition-all shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{showAddBox ? 'إخفاء خانة الإضافة' : 'إضافة صور للمعرض'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ======================================================== */}
        {/* خانة إضافة الصور مجموعة ضمن معرض الصور (MULTI-UPLOAD BOX) */}
        {/* ======================================================== */}
        {isAdmin && showAddBox && (
          <div className="bg-[#FAF9F9] border-2 border-red-200/80 rounded-3xl p-6 sm:p-8 shadow-md space-y-6 transition-all duration-200 animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#C8102E]">
                  <Layers className="w-3.5 h-3.5" />
                  <span>خاصية رفع الصور مجموعة (رفع فردي أو جماعي متعدد)</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#171717]">
                  إدراج صور جديدة لمباريات أو تدريبات النادي دفعة واحدة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBox(false)}
                className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/60 cursor-pointer"
                aria-label="إغلاق خانة الإضافة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPhotoSubmit} className="space-y-6">
              {/* Image Source Selection Tabs */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-neutral-700">
                  طريقة الرفع والمصدر
                </label>
                <div className="inline-flex items-center gap-1.5 p-1 bg-white border border-neutral-300 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPhotoSourceType('upload')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      photoSourceType === 'upload'
                        ? 'bg-[#C8102E] text-white shadow-xs'
                        : 'text-neutral-600 hover:text-[#171717]'
                    }`}
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>رفع مجموعة صور من الجهاز</span>
                    {stagedFiles.length > 0 && (
                      <span className="bg-white/25 text-white px-1.5 py-0.2 rounded-full text-[11px] font-mono">
                        {stagedFiles.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoSourceType('url')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      photoSourceType === 'url'
                        ? 'bg-[#C8102E] text-white shadow-xs'
                        : 'text-neutral-600 hover:text-[#171717]'
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>رابط مباشر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoSourceType('presets')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      photoSourceType === 'presets'
                        ? 'bg-[#C8102E] text-white shadow-xs'
                        : 'text-neutral-600 hover:text-[#171717]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>لقطات نموذجية</span>
                  </button>
                </div>
              </div>

              {/* Multi-File Upload Drop Area */}
              {photoSourceType === 'upload' && (
                <div className="space-y-4">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-neutral-300 hover:border-[#C8102E] bg-white rounded-2xl p-6 text-center cursor-pointer transition-colors space-y-3"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div className="w-12 h-12 mx-auto rounded-full bg-red-50 text-[#C8102E] inline-flex items-center justify-center">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#171717]">
                        اضغط هنا لتحديد صورة أو مجموعة صور دفعة واحدة
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        يمكنك تحديد صور متعددة معاً (Multiple Selection) · يتم ضغطها وتحسينها تلقائياً
                      </p>
                    </div>
                    {isProcessingFiles && (
                      <p className="text-xs text-[#C8102E] font-medium animate-pulse">
                        جارٍ معالجة وضغط الصور المختارة...
                      </p>
                    )}
                  </div>

                  {/* Staged photos preview grid */}
                  {stagedFiles.length > 0 && (
                    <div className="space-y-3 bg-white p-4 rounded-2xl border border-neutral-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#171717]">الصور الجاهزة للرفع الجماعي:</span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold text-[#C8102E] bg-red-50 font-mono">
                            {stagedFiles.length} صور
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStagedFiles([])}
                          className="text-xs text-neutral-400 hover:text-red-600 cursor-pointer"
                        >
                          إلغاء الكل
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                        {stagedFiles.map((sf, idx) => (
                          <div
                            key={sf.id}
                            className="relative group bg-neutral-50 rounded-xl border border-neutral-200 overflow-hidden flex flex-col justify-between"
                          >
                            <div className="relative aspect-[16/10] bg-neutral-900">
                              <img
                                src={sanitizeImageUrl(sf.base64) || ''}
                                alt={sf.name}
                                draggable={false}
                                onContextMenu={(e) => e.preventDefault()}
                                className="w-full h-full object-cover select-none"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveStagedPhoto(sf.id);
                                }}
                                aria-label="إزالة الصورة"
                                className="absolute top-1 left-1 w-6 h-6 rounded-full bg-black/70 hover:bg-red-600 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <span className="absolute bottom-1 right-1 bg-black/60 text-white font-mono text-[10px] px-1.5 py-0.2 rounded">
                                #{idx + 1}
                              </span>
                            </div>
                            <div className="p-1.5">
                              <input
                                type="text"
                                value={sf.title}
                                onChange={(e) => handleUpdateStagedTitle(sf.id, e.target.value)}
                                placeholder="عنوان الصورة..."
                                className="w-full text-[11px] px-1.5 py-1 bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#C8102E]"
                              />
                            </div>
                          </div>
                        ))}

                        {/* Add more to batch tile */}
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="aspect-[16/10] rounded-xl border-2 border-dashed border-neutral-300 hover:border-[#C8102E] flex flex-col items-center justify-center gap-1 text-neutral-500 hover:text-[#C8102E] transition-colors cursor-pointer"
                        >
                          <Plus className="w-5 h-5" />
                          <span className="text-[11px] font-semibold">إضافة المزيد</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {photoSourceType === 'url' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-700">
                    رابط الصورة المباشر (URL)
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#C8102E]"
                    dir="ltr"
                  />
                </div>
              )}

              {photoSourceType === 'presets' && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-neutral-700">
                    اختر لقطة نموذجية من رصيد نادي الشباب الأصيلي
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {PRESET_SAMPLES.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`text-right p-2 rounded-xl border bg-white transition-all text-xs cursor-pointer group ${
                          imageUrl === preset.url
                            ? 'border-[#C8102E] ring-2 ring-[#C8102E]/20'
                            : 'border-neutral-200 hover:border-neutral-300'
                        }`}
                      >
                        <div className="aspect-[16/10] rounded-lg overflow-hidden bg-neutral-100 mb-1.5">
                          <img
                            src={preset.url}
                            alt={preset.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <div className="font-semibold text-neutral-800 line-clamp-1">{preset.title}</div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">{preset.category}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Shared Metadata for Uploads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs font-bold text-neutral-700">
                    {stagedFiles.length > 1
                      ? 'العنوان الرئيسي / موضوع المجموعة'
                      : 'عنوان اللقطة / الصورة'}
                    <span className="text-[#C8102E]"> *</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      stagedFiles.length > 1
                        ? 'مثال: لقطات من الحصة التدريبية الصباحية (سيتم ترقيمها تلقائياً)'
                        : 'مثال: لقطة من مباراة الشباب الأصيلي ونجم الشمال'
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#C8102E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-neutral-700">
                    التصنيف في المعرض <span className="text-[#C8102E]">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as Exclude<GalleryCategory, 'الكل'>)
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#C8102E]"
                  >
                    <option value="المباريات الرسمية">المباريات الرسمية</option>
                    <option value="الحصص التدريبية">الحصص التدريبية</option>
                    <option value="مدرسة النادي والناشئين">مدرسة النادي والناشئين</option>
                    <option value="أجواء الملعب والجماهير">أجواء الملعب والجماهير</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-neutral-700">المكان</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="الملعب البلدي لأصيلة"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#C8102E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-neutral-700">التاريخ / الموسم</label>
                  <input
                    type="text"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    placeholder="2026"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-xl font-mono focus:outline-none focus:border-[#C8102E]"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                  <label className="block text-xs font-bold text-neutral-700">الوسوم (مفصولة بفاصلة)</label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="الشباب الأصيلي, تدريب, ساحل أصيلة"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-neutral-700">
                  وصف مختصر عن المجموعة أو الصورة
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اكتب نبذة مختصرة عن مناسبة الصور وأجواء الحدث..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-[#C8102E] resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-neutral-200">
                <div className="text-xs text-neutral-500">
                  {stagedFiles.length > 1
                    ? `سيتم إدراج ونشر ${stagedFiles.length} صور في المعرض دفعة واحدة.`
                    : 'سيتم إدراج وتوثيق الصورة فورياً في المعرض.'}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddBox(false)}
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold border border-neutral-300 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || isProcessingFiles}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-50 rounded-xl transition-all shadow-sm cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? 'جارٍ النشر والمزامنة...'
                        : stagedFiles.length > 1
                          ? `رفع ونشر ${stagedFiles.length} صور دفعة واحدة`
                          : 'نشر الصورة في المعرض'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="تصفية معرض الصور"
          className="flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-4"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const count =
              cat === 'الكل'
                ? photos.length
                : photos.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(cat);
                  setActivePhotoIndex(null);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#C8102E] text-white shadow-sm'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200/80 hover:text-[#171717]'
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`font-mono text-xs px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-neutral-200 text-neutral-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Gallery Grid or Empty State */}
        {filteredPhotos.length === 0 ? (
          <div className="py-20 px-6 text-center bg-neutral-50/80 border border-dashed border-neutral-300 rounded-3xl max-w-2xl mx-auto space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-white border border-neutral-200 inline-flex items-center justify-center text-neutral-400 mx-auto shadow-xs">
              <Camera className="w-8 h-8 text-neutral-400" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-xl font-bold text-[#171717]">
                معرض الصور فارغ حالياً
              </h3>
              <p className="text-sm text-neutral-600 max-w-md mx-auto leading-relaxed">
                {photos.length === 0
                  ? 'تم إفراغ محتوى معرض الصور. يمكنك الآن البدء في رفع مجموعة من الصور لتوثيق مباريات وتدريبات نادي الشباب الأصيلي دفعة واحدة.'
                  : 'لا توجد صور متوفرة ضمن هذا التصنيف حالياً. يمكنك إضافة صور جديدة ضمن هذا التصنيف أو تصفح باقي الأقسام.'}
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setShowAddBox(true);
                  if (selectedCategory !== 'الكل') {
                    setCategory(selectedCategory as Exclude<GalleryCategory, 'الكل'>);
                  }
                }}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-2xl transition-all shadow-md cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>رفع مجموعة صور للمعرض الآن</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPhotos.map((photo, index) => (
              <article
                key={photo.id}
                onClick={() => setActivePhotoIndex(index)}
                className="group relative bg-[#1A0509] rounded-2xl overflow-hidden shadow-xs hover:shadow-2xl transition-all duration-300 flex flex-col justify-between cursor-pointer border border-neutral-200 hover:border-[#C8102E]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <ResilientImage
                    src={photo.image}
                    alt={photo.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    fallbackTitle={photo.title}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#1A0509]/95 via-[#1A0509]/40 to-transparent opacity-85 group-hover:opacity-95 transition-opacity"
                  />

                  {/* Top Badge */}
                  <div className="absolute top-3 right-3 flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold text-white bg-[#C8102E] shadow-md">
                      {photo.category}
                    </span>
                  </div>

                  {/* Admin Delete or Quick inspect button */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await deleteGalleryPhoto(photo.id);
                            showToast('تمت إزالة الصورة من المعرض');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'تعذر حذف الصورة');
                          }
                        }}
                        aria-label="حذف الصورة"
                        className="w-8 h-8 rounded-full bg-red-600 hover:bg-red-700 text-white inline-flex items-center justify-center shadow-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="w-8 h-8 rounded-full bg-white/90 text-neutral-900 inline-flex items-center justify-center shadow-lg">
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>

                  {/* Bottom Overlay Info */}
                  <div className="absolute bottom-3 right-4 left-4 space-y-1.5 text-white">
                    <div className="flex items-center gap-2 text-[11px] text-red-200 font-mono tabular-nums">
                      <MapPin className="w-3 h-3 text-red-300" aria-hidden="true" />
                      <span>{photo.location}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-white group-hover:text-red-200 transition-colors line-clamp-1">
                      {photo.title}
                    </h3>
                  </div>
                </div>

                {/* Card Footer Detail */}
                <div className="p-4 bg-white border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                  <span className="truncate max-w-[200px] text-neutral-600 font-medium">
                    {photo.tags[1] || photo.tags[0]}
                  </span>
                  <span className="font-semibold text-[#C8102E] group-hover:underline">
                    عرض بدقة كاملة &larr;
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Interactive Fullscreen Lightbox Modal */}
        {activePhoto && activePhotoIndex !== null && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gallery-modal-title"
            className="fixed inset-0 z-50 bg-[#140407]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
            onClick={() => setActivePhotoIndex(null)}
          >
            <div
              className="relative w-full max-w-4xl bg-white border border-neutral-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-6 py-4 bg-[#FAFAFA] border-b border-neutral-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full text-xs font-bold text-white bg-[#C8102E]">
                    {activePhoto.category}
                  </span>
                  <span className="text-xs font-mono text-neutral-500 tabular-nums">
                    {activePhotoIndex + 1} / {filteredPhotos.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="الصورة السابقة"
                    className="w-9 h-9 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 inline-flex items-center justify-center text-neutral-700 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="الصورة التالية"
                    className="w-9 h-9 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 inline-flex items-center justify-center text-neutral-700 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePhotoIndex(null)}
                    aria-label="إغلاق المعرض"
                    className="w-9 h-9 rounded-xl border border-neutral-200 bg-white hover:bg-red-50 hover:text-[#C8102E] inline-flex items-center justify-center text-neutral-700 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Image Preview Box */}
              <div className="relative aspect-[16/9] w-full bg-[#1A0509] overflow-hidden flex items-center justify-center">
                <ResilientImage
                  src={activePhoto.image}
                  alt={activePhoto.title}
                  className="w-full h-full object-contain"
                  fallbackTitle={activePhoto.title}
                />

                {/* Floating Navigation Controls on Image */}
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="السابق"
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 text-white inline-flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="التالي"
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 text-white inline-flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              </div>

              {/* Modal Body & Description */}
              <div className="p-6 space-y-4 overflow-y-auto">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                    <span className="inline-flex items-center gap-1 text-[#C8102E] font-medium">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{activePhoto.location}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activePhoto.date}</span>
                  </div>
                  <h3
                    id="gallery-modal-title"
                    className="font-display text-xl sm:text-2xl font-bold text-[#171717]"
                  >
                    {activePhoto.title}
                  </h3>
                  <p className="text-sm text-neutral-700 leading-relaxed">
                    {activePhoto.description}
                  </p>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100">
                  <Tag className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
                  {activePhoto.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-neutral-100 text-neutral-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
