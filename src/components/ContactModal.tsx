import { CheckCircle2, Mail, MapPin, Phone, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES } from '../data/clubData';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSubject?: string;
}

const SUBJECT_OPTIONS = [
  'استفسار عام لإدارة النادي',
  'مدرسة النادي والفئات السنية',
  'المباريات والتنظيم',
  'الشراكات والرعاية الرياضية',
  'الصحافة والإعلام',
];

export function ContactModal({
  isOpen,
  onClose,
  defaultSubject = SUBJECT_OPTIONS[0],
}: ContactModalProps) {
  const { addContactMessage } = useClubStore();
  const [fullName, setFullName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentRef, setSentRef] = useState<string | null>(null);

  useEffect(() => {
    setSubject(defaultSubject);
  }, [defaultSubject]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    // Silent honeypot protection against automated form bots
    if (website.trim().length > 0) {
      return;
    }

    if (fullName.trim().length < 3) {
      setError('يرجى إدخال الاسم الكامل.');
      return;
    }
    if (contactInfo.trim().length < 6) {
      setError('يرجى إدخال رقم هاتف أو بريد إلكتروني صحيح للتواصل.');
      return;
    }
    if (message.trim().length < 10) {
      setError('يرجى كتابة تفاصيل الرسالة (10 أحرف على الأقل).');
      return;
    }

    setIsSubmitting(true);
    try {
      const code = await addContactMessage({
        fullName: fullName.trim(),
        contactInfo: contactInfo.trim(),
        subject,
        message: message.trim(),
      });
      setSentRef(code);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'تعذر إرسال الرسالة حالياً. يرجى المحاولة مجدداً.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setSentRef(null);
    setError('');
    setFullName('');
    setContactInfo('');
    setMessage('');
    setWebsite('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#140407]/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={handleResetAndClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white border border-neutral-200 rounded-xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 bg-[#FAFAFA]">
          <div className="flex items-center gap-3">
            <img
              src={CLUB_IMAGES.clubCrest}
              alt="شعار نادي الشباب الأصيلي"
              className="w-8 h-9 object-contain shrink-0 mix-blend-multiply"
            />
            <div>
              <h2 id="contact-modal-title" className="font-display text-lg font-bold text-[#171717]">
                تواصل معنا
              </h2>
              <p className="text-xs text-neutral-500">
                نادي الشباب الأصيلي لكرة القدم · أصيلة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="إغلاق نافذة التواصل"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-[#171717] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Direct Club Contact Channels */}
          <div className="p-4 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-2.5 text-xs text-neutral-700">
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
              <span>شارع المسيرة الخضراء، الملعب البلدي، أصيلة 90050</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                <span className="font-mono" dir="ltr">
                  contact@shabab-assilah.ma
                </span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums" dir="ltr">
                  +212 539 41 00 00
                </span>
              </span>
            </div>
          </div>

          {sentRef ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 text-emerald-700">
                <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                <h3 className="font-display text-xl font-bold text-[#171717]">
                  تم إرسال رسالتك بنجاح
                </h3>
              </div>

              <div className="p-4 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-500">رقم المتابعة</span>
                  <span className="font-mono tabular-nums font-bold text-[#C8102E]" dir="ltr">
                    {sentRef}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">المرسل</span>
                  <span className="font-semibold text-[#171717]">{fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">الموضوع</span>
                  <span className="font-medium text-[#171717]">{subject}</span>
                </div>
              </div>

              <p className="text-xs text-neutral-500">
                ستتولى الكتابة العامة للنادي الرد على استفسارك في أقرب وقت خلال أوقات العمل الرسمية.
              </p>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">الموقع الإلكتروني</label>
                <input
                  id="contact-website"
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
                    htmlFor="contact-name"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    الاسم الكامل
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: كريم الطنجي"
                    className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-info"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    الهاتف أو البريد الإلكتروني
                  </label>
                  <input
                    id="contact-info"
                    type="text"
                    maxLength={120}
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="0612345678 أو email"
                    className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="contact-subject"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  موضوع المراسلة
                </label>
                <select
                  id="contact-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E]"
                >
                  {SUBJECT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="contact-message"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  نص الرسالة
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب رسالتك أو استفسارك لإدارة النادي..."
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-[#C8102E] resize-none"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2.5 text-sm font-medium text-neutral-600 hover:text-[#171717] rounded-lg transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                >
                  {isSubmitting ? 'جاري الإرسال...' : 'إرسال الرسالة'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
