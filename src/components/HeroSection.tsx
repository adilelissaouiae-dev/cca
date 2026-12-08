import { Calendar, MapPin } from 'lucide-react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES } from '../data/clubData';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  onOpenContact: () => void;
}

export function HeroSection({ onOpenContact }: HeroSectionProps) {
  const { matches, squadPlayers, newsArticles } = useClubStore();
  const nextMatch = matches.find((m) => m.status === 'upcoming') || matches[0];
  const kpis = [
    { value: '1956', label: 'سنة التأسيس في قلب أصيلة' },
    { value: String(matches.length), label: 'المباريات المسجلة حالياً' },
    { value: String(squadPlayers.length), label: 'لاعبو الفريق الأول المسجلون' },
    { value: String(newsArticles.length), label: 'الأخبار والبلاغات المنشورة' },
  ];

  return (
    <section id="top" className="bg-[#1A0509] text-white">
      <div className="relative overflow-hidden min-h-[600px] lg:min-h-[680px] flex flex-col justify-between">
        <div className="absolute inset-0">
          <ResilientImage
            src={CLUB_IMAGES.heroBackground}
            alt="أبطال مدرسة نادي الشباب الأصيلي لكرة القدم أثناء التدريب بالقميص الأحمر والأبيض"
            className="w-full h-full object-cover object-[30%_20%] scale-[0.97] brightness-[0.94] contrast-[1.06] saturate-[1.08]"
            fallbackTitle="نادي الشباب الأصيلي لكرة القدم"
            protectImage={false}
          />
          {/* Directional RTL contrast scrim preserving players on center-left */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-l from-[#1A0509]/88 via-[#1A0509]/48 to-[#1A0509]/15"
          />
          {/* Vertical depth scrim anchoring typography and bottom KPI bar */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1A0509]/92 via-[#1A0509]/25 to-[#1A0509]/20"
          />
          {/* Subtle club crimson warmth matching stadium sunset */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(200,16,46,0.16),transparent_60%)]"
          />
        </div>

        {/* Top-Right Enlarged Club Crest Brand Anchor */}
        <div className="relative w-full pr-3 sm:pr-5 pl-4 pt-5 sm:pt-7 flex justify-start">
          <div className="inline-flex items-center gap-4">
            <div className="w-20 h-24 sm:w-24 sm:h-28 shrink-0 drop-shadow-xl">
              <img
                src={CLUB_IMAGES.clubCrest}
                alt="شعار نادي الشباب الأصيلي لكرة القدم"
                className="w-full h-full object-contain"
              />
            </div>

          </div>
        </div>

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12 lg:pt-20 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7 space-y-5">
              <h1
                className="font-display font-extrabold leading-[1.18] text-white text-balance max-w-2xl drop-shadow-sm"
                style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.4rem)' }}
              >
                فخر كرة القدم الأصيلية وطموح الصعود المتجدد
              </h1>

              <p className="text-base sm:text-lg text-neutral-100 leading-relaxed max-w-2xl drop-shadow-xs">
                من قلب مدينة أصيلة المطلة على المحيط الأطلسي، يواصل نادي الشباب الأصيلي مسيرته التنافسية في البطولة معتمداً على أبناء مدرسة النادي ودعم جماهيره الوفية.
              </p>


            </div>

            {/* Next Match Spotlight Card */}
            {nextMatch && (
              <div className="lg:col-span-5">
                <div className="bg-[#1B060A]/88 backdrop-blur-md border border-white/20 rounded-xl p-6 space-y-5 shadow-2xl">
                  <div className="flex items-center justify-between gap-4 border-b border-white/12 pb-4">
                    <span className="text-xs font-medium text-red-200">
                      المواجهة القادمة · {nextMatch.round}
                    </span>
                    <span className="text-xs text-neutral-200">{nextMatch.competition}</span>
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-2 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-11 h-12 rounded-md bg-white p-1">
                        <img
                          src={CLUB_IMAGES.clubCrest}
                          alt="الشباب الأصيلي"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="font-display text-base sm:text-lg font-bold text-white">
                        {nextMatch.homeTeam}
                      </div>
                      <div className="text-xs text-red-200">المستضيف</div>
                    </div>

                    <div className="px-3.5 py-2 rounded-lg bg-white text-[#C8102E] font-mono tabular-nums text-base sm:text-lg font-bold">
                      {nextMatch.time}
                    </div>

                    <div className="flex flex-col items-center gap-2">
                      <div className="w-11 h-12 rounded-md bg-white/10 border border-white/15 flex items-center justify-center font-display text-xs font-bold text-neutral-200">
                        الضيف
                      </div>
                      <div className="font-display text-base sm:text-lg font-bold text-white">
                        {nextMatch.awayTeam}
                      </div>
                      <div className="text-xs text-neutral-200">الضيف</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/12 text-xs text-neutral-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-red-300" aria-hidden="true" />
                      <span>{nextMatch.date}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-red-300" aria-hidden="true" />
                      <span>{nextMatch.stadium}</span>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-width 4-column Club KPI Strip */}
      <div className="border-t border-white/10 bg-[#140407]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="space-y-1">
                <dt className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">
                  {kpi.value}
                </dt>
                <dd className="text-xs sm:text-sm text-neutral-300">{kpi.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
