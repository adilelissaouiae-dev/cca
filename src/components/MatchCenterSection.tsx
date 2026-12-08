import {
  CalendarCheck2,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES, POLL_CANDIDATES } from '../data/clubData';
import { MatchStatus } from '../types/club';
import {
  GoogleCalendarSyncPanel,
  useGoogleCalendarSync,
} from './GoogleCalendarSyncPanel';

interface MatchCenterSectionProps {
  onOpenContact: (subject?: string) => void;
}

const POLL_STORAGE_KEY = 'shabab_assilah_motm_vote_v1';

export function MatchCenterSection({ onOpenContact }: MatchCenterSectionProps) {
  const { matches, standings, squadPlayers } = useClubStore();
  const [matchFilter, setMatchFilter] = useState<'all' | MatchStatus>('all');
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<string | null>(null);
  const [selectedMatchType, setSelectedMatchType] = useState<'رسمية' | 'ودية' | null>(null);
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [tableView, setTableView] = useState<'standings' | 'scorers'>('standings');
  const [votedCandidateId, setVotedCandidateId] = useState<string | null>(null);
  const calendarSync = useGoogleCalendarSync(matches);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(POLL_STORAGE_KEY);
      if (saved) {
        setVotedCandidateId(saved);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const handleVote = (id: string) => {
    setVotedCandidateId(id);
    try {
      window.localStorage.setItem(POLL_STORAGE_KEY, id);
    } catch {
      // Ignore storage restrictions
    }
  };

  const filteredMatches = matches.filter((m) => {
    const statusOk = matchFilter === 'all' ? true : m.status === matchFilter;
    const ageOk = !selectedAgeGroup || m.ageGroup === selectedAgeGroup;
    const typeOk = !selectedMatchType || m.matchType === selectedMatchType;
    return statusOk && ageOk && typeOk;
  });

  const matchGoalCounts = new Map<string, number>();
  for (const m of matches) {
    for (const ev of m.events || []) {
      if (ev.type !== 'goal' || !ev.player) continue;
      const isClubTeam =
        (ev.team === 'home' && m.homeTeam === 'الشباب الأصيلي') ||
        (ev.team === 'away' && m.awayTeam === 'الشباب الأصيلي');
      if (!isClubTeam) continue;
      const name = ev.player.trim();
      matchGoalCounts.set(name, (matchGoalCounts.get(name) || 0) + 1);
    }
  }

  const mergedScorerMap = new Map<
    string,
    { name: string; position: string; matches: number; goals: number; assists: number }
  >();
  for (const p of squadPlayers) {
    const evGoals = matchGoalCounts.get(p.name.trim()) || 0;
    const totalGoals = Math.max(p.goals, evGoals);
    if (totalGoals > 0 || p.assists > 0) {
      mergedScorerMap.set(p.name.trim(), {
        name: p.name,
        position: p.roleLabel,
        matches: p.appearances,
        goals: totalGoals,
        assists: p.assists,
      });
    }
  }
  for (const [name, goals] of matchGoalCounts.entries()) {
    if (!mergedScorerMap.has(name) && goals > 0) {
      mergedScorerMap.set(name, {
        name,
        position: 'لاعب النادي',
        matches: 1,
        goals,
        assists: 0,
      });
    }
  }

  const dynamicScorers = Array.from(mergedScorerMap.values())
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
    .slice(0, 6)
    .map((p, index) => ({
      rank: index + 1,
      ...p,
    }));

  const totalVotes = POLL_CANDIDATES.reduce(
    (sum, c) => sum + c.initialVotes + (votedCandidateId === c.id ? 1 : 0),
    0
  );

  return (
    <section id="matches" className="py-16 lg:py-20 bg-[#FAFAFA] border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Fixtures & Results Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#C8102E]">
                  01. مركز المباريات والنتائج
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
                  مواعيد المواجهات وتقارير المباريات
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="tablist"
                  aria-label="تصفية حالة المباريات"
                  className="inline-flex items-center gap-1 p-1 bg-neutral-200/70 rounded-lg"
                >
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'upcoming', label: 'القادمة' },
                    { id: 'finished', label: 'النتائج' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={matchFilter === tab.id}
                      onClick={() => setMatchFilter(tab.id as 'all' | MatchStatus)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        matchFilter === tab.id
                          ? 'bg-white text-[#C8102E] shadow-xs'
                          : 'text-neutral-600 hover:text-[#171717]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sub-Filters: Age Group & Match Type */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto">
                {[
                  'الكل',
                  'الفريق الأول (الكبار)',
                  'الأمل',
                  'الشبان',
                  'الفتيان',
                  'الصغار',
                  'البراعم',
                ].map((group) => {
                  const active = (selectedAgeGroup || 'الكل') === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setSelectedAgeGroup(group === 'الكل' ? null : group)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#C8102E] text-white shadow-xs'
                          : 'text-neutral-600 hover:text-[#171717]'
                      }`}
                    >
                      {group}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                {['الكل', 'رسمية', 'ودية'].map((type) => {
                  const active = (selectedMatchType || 'الكل') === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setSelectedMatchType(type === 'الكل' ? null : (type as 'رسمية' | 'ودية'))}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#171717] text-white shadow-xs'
                          : 'text-neutral-600 hover:text-[#171717]'
                      }`}
                    >
                      {type === 'الكل' ? 'نوع المباراة' : type}
                    </button>
                  );
                })}
              </div>
            </div>

            <GoogleCalendarSyncPanel sync={calendarSync} />

            <div className="space-y-3">
              {filteredMatches.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center space-y-2">
                  <p className="font-display text-base font-bold text-[#171717]">
                    لا توجد مباريات مسجلة حالياً
                  </p>
                  <p className="text-xs sm:text-sm text-neutral-500">
                    سيتم عرض جدول المواجهات القادمة والنتائج فور إضافتها من طرف إدارة النادي.
                  </p>
                </div>
              ) : (
              filteredMatches.map((match) => {
                const isExpanded = expandedMatchId === match.id;
                const isUpcoming = match.status === 'upcoming';
                const syncedEvent = calendarSync.syncedByMatchId.get(match.id);

                return (
                  <article
                    key={match.id}
                    className="bg-white border border-neutral-200 rounded-xl overflow-hidden transition-colors hover:border-neutral-300"
                  >
                    <div className="p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                        <span>
                          {match.competition} · {match.round} · {match.date}
                        </span>
                        <span className="font-medium text-neutral-700">
                          {isUpcoming ? 'مباراة مبرمجة' : 'نهاية المباراة'}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                        <div className="flex items-center gap-2 justify-start">
                          {match.homeTeam === 'الشباب الأصيلي' && (
                            <img
                              src={CLUB_IMAGES.clubCrest}
                              alt="شعار الشباب الأصيلي"
                              className="w-6 h-7 object-contain shrink-0 mix-blend-multiply"
                            />
                          )}
                          <span
                            className={`font-display text-base sm:text-lg font-bold ${
                              match.homeTeam === 'الشباب الأصيلي'
                                ? 'text-[#171717]'
                                : 'text-neutral-600'
                            }`}
                          >
                            {match.homeTeam}
                          </span>
                        </div>

                        <div className="px-4 py-2 rounded-lg bg-[#FEF2F2] border border-red-200 font-mono tabular-nums text-base sm:text-lg font-bold text-[#C8102E] min-w-[84px] text-center">
                          {isUpcoming
                            ? match.time
                            : `${match.homeScore} - ${match.awayScore}`}
                        </div>

                        <div className="flex items-center gap-2 justify-end">
                          <span
                            className={`font-display text-base sm:text-lg font-bold ${
                              match.awayTeam === 'الشباب الأصيلي'
                                ? 'text-[#171717]'
                                : 'text-neutral-600'
                            }`}
                          >
                            {match.awayTeam}
                          </span>
                          {match.awayTeam === 'الشباب الأصيلي' && (
                            <img
                              src={CLUB_IMAGES.clubCrest}
                              alt="شعار الشباب الأصيلي"
                              className="w-6 h-7 object-contain shrink-0 mix-blend-multiply"
                            />
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-100">
                        <span className="text-xs text-neutral-500">
                          {match.stadium} · الحكم: {match.referee}
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                          {isUpcoming && (
                            <>
                              {syncedEvent ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => calendarSync.requestSyncMatches([match])}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>تحديث في التقويم</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => calendarSync.requestDeleteEvent(syncedEvent)}
                                    aria-label="إزالة المباراة من تقويم Google"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#C8102E] bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>إزالة</span>
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => calendarSync.requestSyncMatches([match])}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-white border border-neutral-300 hover:border-[#C8102E] hover:text-[#C8102E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>إضافة لتقويم Google</span>
                                </button>
                              )}
                            </>
                          )}

                          {isUpcoming && match.isHomeGame && (
                            <button
                              type="button"
                              onClick={() => onOpenContact('المباريات والتنظيم')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>تواصل للاستفسار</span>
                            </button>
                          )}

                          {(!isUpcoming || (match.events && match.events.length > 0)) && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMatchId(isExpanded ? null : match.id)
                              }
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:text-[#171717] border border-neutral-200 hover:bg-neutral-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>{isExpanded ? 'إخفاء التفاصيل' : 'ملخص الأهداف'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {isExpanded && (!isUpcoming || (match.events && match.events.length > 0)) && (
                      <div className="bg-[#FAFAFA] border-t border-neutral-200 px-5 sm:px-6 py-4 space-y-3">
                        <div className="flex items-center justify-between text-xs text-neutral-500">
                          <span className="font-semibold text-neutral-700">أحداث اللقاء</span>
                          {match.attendance && (
                            <span className="tabular-nums">الحضور: {match.attendance}</span>
                          )}
                        </div>

                        <ul className="space-y-2">
                          {match.events.map((ev, idx) => (
                            <li
                              key={`${ev.minute}-${idx}`}
                              className="flex items-center justify-between text-xs sm:text-sm text-neutral-700"
                            >
                              <div className="flex items-center gap-3">
                                <span className="font-mono tabular-nums font-bold text-[#C8102E] w-8">
                                  {ev.minute}&apos;
                                </span>
                                <span className="font-medium text-[#171717]">
                                  {ev.player}
                                </span>
                              </div>
                              <span className="text-xs text-neutral-500">
                                {ev.type === 'goal' ? 'هدف' : 'إنذار'} ·{' '}
                                {ev.team === 'home' ? match.homeTeam : match.awayTeam}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })
              )}
            </div>
          </div>

          {/* Standings & Fan Poll Column */}
          <div id="standings" className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#171717]">
                    سباق البطولة
                  </h3>
                  <p className="text-xs font-medium text-[#C8102E]">القسم الثالث</p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setTableView('standings')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tableView === 'standings'
                        ? 'bg-white text-[#C8102E] shadow-xs'
                        : 'text-neutral-600 hover:text-[#171717]'
                    }`}
                  >
                    جدول الترتيب
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableView('scorers')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tableView === 'scorers'
                        ? 'bg-white text-[#C8102E] shadow-xs'
                        : 'text-neutral-600 hover:text-[#171717]'
                    }`}
                  >
                    أفضل الهدافين
                  </button>
                </div>
              </div>

              {tableView === 'standings' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                        <th className="py-2.5 font-medium w-8">#</th>
                        <th className="py-2.5 font-medium">الفريق</th>
                        <th className="py-2.5 font-medium text-center">لعب</th>
                        <th className="py-2.5 font-medium text-center">ف</th>
                        <th className="py-2.5 font-medium text-center">ت</th>
                        <th className="py-2.5 font-medium text-center">خ</th>
                        <th className="py-2.5 font-medium text-center">الفارق</th>
                        <th className="py-2.5 font-semibold text-left">نقاط</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-sm">
                      {standings.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-xs sm:text-sm text-neutral-500">
                            جدول الترتيب فارغ حالياً — سيتم تحديثه عند انطلاق المنافسات.
                          </td>
                        </tr>
                      ) : (
                      standings.map((row) => {
                        const diff = row.goalsFor - row.goalsAgainst;
                        return (
                          <tr
                            key={row.team}
                            className={
                              row.isOurClub
                                ? 'bg-red-50/75 font-semibold text-[#171717]'
                                : 'text-neutral-700'
                            }
                          >
                            <td className="py-3 font-mono tabular-nums text-xs">
                              {row.rank}
                            </td>
                            <td className="py-3">
                              <div className="inline-flex items-center gap-2">
                                {row.isOurClub && (
                                  <img
                                    src={CLUB_IMAGES.clubCrest}
                                    alt=""
                                    aria-hidden="true"
                                    className="w-4 h-5 object-contain shrink-0 mix-blend-multiply"
                                  />
                                )}
                                <span>{row.team}</span>
                                {row.isOurClub && (
                                  <span className="text-xs font-medium text-[#C8102E]">
                                    (النادي)
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-center font-mono tabular-nums text-xs">
                              {row.played}
                            </td>
                            <td className="py-3 text-center font-mono tabular-nums text-xs">
                              {row.won}
                            </td>
                            <td className="py-3 text-center font-mono tabular-nums text-xs">
                              {row.drawn}
                            </td>
                            <td className="py-3 text-center font-mono tabular-nums text-xs">
                              {row.lost}
                            </td>
                            <td className="py-3 text-center font-mono tabular-nums text-xs" dir="ltr">
                              {diff > 0 ? `+${diff}` : diff}
                            </td>
                            <td className="py-3 text-left font-mono tabular-nums font-bold text-[#171717]">
                              {row.points}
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
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                        <th className="py-2.5 font-medium w-8">#</th>
                        <th className="py-2.5 font-medium">اللاعب</th>
                        <th className="py-2.5 font-medium text-center">مباريات</th>
                        <th className="py-2.5 font-medium text-center">تمريرات</th>
                        <th className="py-2.5 font-semibold text-left">أهداف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-sm">
                      {dynamicScorers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-xs sm:text-sm text-neutral-500">
                            لا توجد إحصائيات مسجلة للهدافين حالياً.
                          </td>
                        </tr>
                      ) : (
                      dynamicScorers.map((scorer) => (
                        <tr key={scorer.name} className="text-neutral-700">
                          <td className="py-3 font-mono tabular-nums text-xs">
                            {scorer.rank}
                          </td>
                          <td className="py-3">
                            <div className="font-semibold text-[#171717]">
                              {scorer.name}
                            </div>
                            <div className="text-xs text-neutral-500">{scorer.position}</div>
                          </td>
                          <td className="py-3 text-center font-mono tabular-nums text-xs">
                            {scorer.matches}
                          </td>
                          <td className="py-3 text-center font-mono tabular-nums text-xs">
                            {scorer.assists}
                          </td>
                          <td className="py-3 text-left font-mono tabular-nums font-bold text-[#C8102E]">
                            {scorer.goals}
                          </td>
                        </tr>
                      ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Fan Poll Card */}
            {POLL_CANDIDATES.length > 0 && (
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#171717]">
                      تصويت الجماهير · رجل المباراة
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      <span className="font-mono tabular-nums">{totalVotes}</span> صوتاً
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {POLL_CANDIDATES.map((candidate) => {
                    const votes =
                      candidate.initialVotes +
                      (votedCandidateId === candidate.id ? 1 : 0);
                    const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                    const isSelected = votedCandidateId === candidate.id;

                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => handleVote(candidate.id)}
                        className={`w-full text-right p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#C8102E] bg-red-50/60'
                            : 'border-neutral-200 hover:border-neutral-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono tabular-nums text-xs font-bold text-neutral-500">
                              #{candidate.number}
                            </span>
                            <span className="font-semibold text-[#171717]">
                              {candidate.name}
                            </span>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-bold text-[#C8102E]">
                            {pct}%
                          </span>
                        </div>

                        <div className="text-xs text-neutral-500 mt-1 flex items-center justify-between">
                          <span>{candidate.role}</span>
                          {isSelected && (
                            <span className="font-semibold text-[#C8102E]">اختيارك</span>
                          )}
                        </div>

                        <div className="mt-2.5 h-1.5 w-full bg-neutral-100 rounded-sm overflow-hidden">
                          <div
                            className="h-full bg-[#C8102E] transition-all duration-200"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
