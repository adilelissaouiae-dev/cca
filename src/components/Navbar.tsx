import { Check, Menu, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES } from '../data/clubData';
import { VisitorCounter } from './VisitorCounter';

interface NavbarProps {
  onOpenContact: () => void;
}

const NAV_LINKS = [
  { href: '#matches', label: 'المباريات' },
  { href: '#standings', label: 'الترتيب' },
  { href: '#squad', label: 'الفئات السنية' },
  { href: '#gallery', label: 'معرض الصور' },
  { href: '#personalities', label: 'شخصيات الفريق' },
  { href: '#news', label: 'الأخبار' },
  { href: '#academy', label: 'مدرسة النادي' },
];

export function Navbar({ onOpenContact }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [justRefreshed, setJustRefreshed] = useState(false);
  const { isRefreshing, refreshClubData } = useClubStore();

  const handleRefresh = async () => {
    const ok = await refreshClubData(true);
    if (ok) {
      setJustRefreshed(true);
      setTimeout(() => setJustRefreshed(false), 2000);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-8">
        {/* Zone 1: Single brand link with enlarged official club crest at top right */}
        <a
          href="#top"
          className="inline-flex items-center gap-3 font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#171717] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8102E] rounded-sm"
        >
          <img
            src={CLUB_IMAGES.clubCrest}
            alt="شعار نادي الشباب الأصيلي"
            className="w-12 h-14 sm:w-14 sm:h-16 object-contain shrink-0 mix-blend-multiply"
          />
          <span>نادي الشباب الأصيلي</span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-[#C8102E] hover:underline underline-offset-8 decoration-2 decoration-[#C8102E] transition-colors whitespace-nowrap shrink-0 py-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8102E] rounded-sm"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Primary action, refresh icon, and visitor counter */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="hidden xl:block">
            <VisitorCounter variant="light" />
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            title="تحديث المعطيات"
            aria-label="تحديث المعطيات"
            className={`inline-flex items-center justify-center w-10 h-10 rounded-lg border transition-colors shrink-0 cursor-pointer disabled:opacity-60 ${
              justRefreshed
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-neutral-200 text-neutral-700 hover:border-[#C8102E] hover:text-[#C8102E] hover:bg-red-50/50'
            }`}
          >
            {justRefreshed ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#C8102E]' : ''}`}
                aria-hidden="true"
              />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenContact}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]"
          >
            تواصل معنا
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-2">
          <nav className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-red-50 hover:text-[#C8102E] rounded-lg"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenContact();
            }}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors cursor-pointer"
          >
            تواصل معنا
          </button>
        </div>
      )}
    </header>
  );
}
