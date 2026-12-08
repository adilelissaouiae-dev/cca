import { Download, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { CLUB_IMAGES } from '../data/clubData';
import { AcademyPortalTab } from './AcademyRegistrationPortal';

interface FooterProps {
  onOpenAdmin: () => void;
  onOpenAcademyPortal?: (tab?: AcademyPortalTab) => void;
}

export function Footer({ onOpenAdmin, onOpenAcademyPortal }: FooterProps) {
  const [installModalOpen, setInstallModalOpen] = useState(false);

  return (
    <footer className="bg-[#1A0509] text-neutral-300 border-t border-[#3B1018]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start pb-10 border-b border-white/10">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-11 rounded-lg bg-white p-1 shrink-0">
                <img
                  src={CLUB_IMAGES.clubCrest}
                  alt="شعار نادي الشباب الأصيلي لكرة القدم"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-display text-lg font-extrabold text-white">
                نادي الشباب الأصيلي لكرة القدم
              </span>
            </div>
            <p className="text-sm text-neutral-300 leading-relaxed max-w-md">
              مؤسسة رياضية تأسست عام 1956 بمدينة أصيلة، تعنى بتطوير كرة القدم التنافسية وتكوين الأجيال الصاعدة.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setInstallModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>تحميل وتثبيت التطبيق على الهاتف (Android / PWA)</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-4 space-y-2 text-sm">
            <h3 className="font-display font-bold text-white">المقر والملعب</h3>
            <p className="text-neutral-300">شارع المسيرة الخضراء، الملعب البلدي، أصيلة 90050</p>
            <p className="text-neutral-300 font-mono tabular-nums" dir="ltr">
              contact@shabab-assilah.ma
            </p>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <h3 className="font-display font-bold text-white">روابط سريعة</h3>
            <ul className="space-y-1.5 text-neutral-300">
              <li>
                <a href="#matches" className="hover:text-white transition-colors">
                  المباريات والنتائج
                </a>
              </li>
              <li>
                <a href="#standings" className="hover:text-white transition-colors">
                  جدول الترتيب
                </a>
              </li>
              <li>
                <a href="#squad" className="hover:text-white transition-colors">
                  الفئات السنية
                </a>
              </li>
              <li>
                <a href="#gallery" className="hover:text-white transition-colors">
                  معرض الصور
                </a>
              </li>
              <li>
                <a href="#academy" className="hover:text-white transition-colors">
                  مدرسة النادي
                </a>
              </li>
              {onOpenAcademyPortal && (
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenAcademyPortal('apply')}
                    className="hover:text-white transition-colors cursor-pointer text-right"
                  >
                    فضاء التسجيل في المدرسة الرياضية
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-400">
          <p>© 2026 نادي الشباب الأصيلي لكرة القدم. جميع الحقوق محفوظة.</p>
          <div className="flex items-center gap-4">
            <span>أصيلة · المملكة المغربية</span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              دخول الإدارة
            </button>
          </div>
        </div>
      </div>

      {installModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#140407]/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden text-[#171717] p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-50 text-[#C8102E] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#171717]">
                    تثبيت تطبيق نادي الشباب الأصيلي
                  </h3>
                  <p className="text-xs text-neutral-500">متوافق مع Android و iOS</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInstallModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-neutral-600 leading-relaxed">
              <p>
                تم إعداد تطبيق النادي بتقنية الويب التقدمية (PWA) ليعمل كتطبيق هاتف رسمي بأداء سريع وخالٍ من الإعلانات:
              </p>
              <ol className="list-decimal list-inside space-y-2 font-medium text-neutral-800">
                <li>افتح القائمة في متصفح هاتفك (Chrome أو Safari).</li>
                <li>اضغط على خيار <span className="text-[#C8102E] font-bold">&laquo;إضافة إلى الشاشة الرئيسية&raquo;</span> (Add to Home Screen).</li>
                <li>اضغط على <span className="text-[#C8102E] font-bold">تثبيت</span> ليظهر أيقونة النادي مباشرة على شاشة هاتفك كأي تطبيق APK تقليدي.</li>
              </ol>
            </div>

            <div className="pt-3 border-t border-neutral-200 flex justify-end">
              <button
                type="button"
                onClick={() => setInstallModalOpen(false)}
                className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-xl cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
