import { Check, Plus, User } from 'lucide-react';
import { useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES, HEAD_COACH } from '../data/clubData';
import { Player, PlayerPosition } from '../types/club';
import { sanitizeImageUrl } from '../utils/security';
import { ResilientImage } from './ResilientImage';

const POSITION_FILTERS: Array<'الكل' | PlayerPosition> = [
  'الكل',
  'حارس مرمى',
  'مدافع',
  'وسط ميدان',
  'مهاجم',
];

function JerseySvg({ number, isCaptain }: { number?: number; isCaptain?: boolean }) {
  return (
    <svg
      viewBox="0 0 80 76"
      className="w-14 h-14 shrink-0"
      aria-hidden="true"
    >
      <path
        d="M22 8 L30 6 C33 11 47 11 50 6 L58 8 L74 21 L65 34 L58 29 L58 68 L22 68 L22 29 L15 34 L6 21 Z"
        fill="#C8102E"
        stroke="#171717"
        strokeWidth="2"
      />
      <path d="M32 7 C35 12 45 12 48 7" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      <rect x="24" y="14" width="6" height="53" fill="#FFFFFF" fillOpacity="0.25" />
      <rect x="50" y="14" width="6" height="53" fill="#FFFFFF" fillOpacity="0.25" />
      {isCaptain && (
        <rect x="58" y="34" width="7" height="5" fill="#FFFFFF" stroke="#171717" strokeWidth="0.75" rx="1" />
      )}
      {typeof number === 'number' && (
        <text
          x="40"
          y="46"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="18"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {number}
        </text>
      )}
    </svg>
  );
}

function PlayerPhotoSquare({
  portrait,
  name,
  sizeClass = 'w-16 h-16',
}: {
  portrait?: string;
  name: string;
  sizeClass?: string;
}) {
  return (
    <div
      className={`${sizeClass} rounded-lg overflow-hidden shrink-0 border border-neutral-200 bg-neutral-100 flex items-center justify-center text-neutral-400`}
    >
      {portrait ? (
        <ResilientImage
          src={portrait}
          alt={name}
          className="w-full h-full object-cover object-top"
          fallbackTitle={name}
          compactWatermark
        />
      ) : (
        <User className="w-6 h-6" aria-hidden="true" />
      )}
    </div>
  );
}

export function SquadSection() {
  const {
    ageGroups,
    squadPlayers,
    isAdmin,
    updateSeniorPlayer,
    updateYouthTalent,
  } = useClubStore();
  const [selectedAgeGroupId, setSelectedAgeGroupId] = useState<string>('senior');
  const [viewMode, setViewMode] = useState<'pitch' | 'grid'>('pitch');
  const [positionFilter, setPositionFilter] = useState<'الكل' | PlayerPosition>('الكل');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});
  const [goalFeedback, setGoalFeedback] = useState<string | null>(null);

  const showGoalFeedback = (msg: string) => {
    setGoalFeedback(msg);
    window.setTimeout(() => setGoalFeedback(null), 2500);
  };

  const clampGoals = (raw: unknown, fallback = 0): number => {
    const parsed = Math.floor(Number(raw));
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(0, Math.min(500, parsed));
  };

  const saveSeniorGoals = async (player: Player, overrideValue?: number) => {
    const draftKey = `senior:${player.id}`;
    const targetGoals =
      overrideValue !== undefined
        ? clampGoals(overrideValue, player.goals)
        : clampGoals(goalDrafts[draftKey], player.goals);

    setGoalDrafts((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });

    if (targetGoals === player.goals) return;
    try {
      await updateSeniorPlayer(player.id, { goals: targetGoals });
      showGoalFeedback(`تم تحديث أهداف ${player.name}: ${targetGoals}`);
    } catch {
      showGoalFeedback('تعذر حفظ عدد الأهداف');
    }
  };

  const saveYouthGoals = async (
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
        ? clampGoals(overrideValue, talent.goals)
        : clampGoals(goalDrafts[draftKey], talent.goals);

    setGoalDrafts((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });

    if (targetGoals === talent.goals) return;
    try {
      await updateYouthTalent(groupId, talent.name, { ...talent, goals: targetGoals });
      showGoalFeedback(`تم تحديث أهداف ${talent.name}: ${targetGoals}`);
    } catch {
      showGoalFeedback('تعذر حفظ عدد الأهداف');
    }
  };

  const selectedPlayer: Player | undefined =
    squadPlayers.find((p) => p.id === selectedPlayerId) ||
    squadPlayers.find((p) => p.isCaptain) ||
    squadPlayers[0];

  const activeAgeGroup =
    ageGroups.find((g) => g.id === selectedAgeGroupId) || ageGroups[0];
  const isSenior = activeAgeGroup?.id === 'senior';

  const startingXI = squadPlayers.filter((p) => Boolean(p.pitchCoords));
  const filteredSeniorPlayers = squadPlayers.filter((p) =>
    positionFilter === 'الكل' ? true : p.position === positionFilter
  );
  const filteredYouthTalents = (activeAgeGroup?.talents || []).filter((t) =>
    positionFilter === 'الكل' ? true : t.position === positionFilter
  );

  const handleSelectAgeGroup = (groupId: string) => {
    setSelectedAgeGroupId(groupId);
    setPositionFilter('الكل');
  };

  return (
    <section id="squad" className="py-16 lg:py-20 bg-white border-b border-neutral-200 relative">
      {goalFeedback && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#171717] text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{goalFeedback}</span>
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Title + Primary Age Group Tabs */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2.5">
                <img
                  src={CLUB_IMAGES.clubCrest}
                  alt=""
                  aria-hidden="true"
                  className="w-5 h-6 object-contain mix-blend-multiply"
                />
                <p className="text-xs font-semibold text-[#C8102E]">
                  02. الفئات السنية والطاقم التقني
                </p>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] text-balance">
                الفئات السنية من البراعم والصغار إلى الفريق الأول
              </h2>
            </div>

            <p className="text-sm text-neutral-600 max-w-md">
              اختر الفئة السنية للاطلاع على الطاقم التقني، برنامج التداريب، النتائج، وتشكيلة اللاعبين.
            </p>
          </div>

          {/* Primary Underline Tab Bar for Age Groups */}
          <div
            role="tablist"
            aria-label="تبويبات الفئات السنية"
            className="flex items-center gap-2 overflow-x-auto border-b border-neutral-200 pb-px"
          >
            {ageGroups.map((group) => {
              const active = group.id === selectedAgeGroupId;
              return (
                <button
                  key={group.id}
                  id={`tab-${group.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`tabpanel-${group.id}`}
                  onClick={() => handleSelectAgeGroup(group.id)}
                  className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#C8102E] text-[#C8102E]'
                      : 'border-transparent text-neutral-600 hover:text-[#171717] hover:border-neutral-300'
                  }`}
                >
                  {group.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Age Group Tab Panel */}
        <div
          id={`tabpanel-${activeAgeGroup.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeAgeGroup.id}`}
          className="space-y-10"
        >
          {isSenior ? (
            <>
              {/* Senior Category Division Summary Banner (when coach/players are not yet populated) */}
              {!HEAD_COACH && squadPlayers.length === 0 && (
                <div className="p-6 sm:p-8 rounded-xl bg-[#FAFAFA] border border-neutral-200 flex flex-wrap items-center justify-between gap-6">
                  <div className="space-y-2 max-w-2xl">
                    <p className="text-xs font-semibold text-[#C8102E]">
                      {activeAgeGroup.label} · {activeAgeGroup.ageRange}
                    </p>
                    <h3 className="font-display text-2xl font-bold text-[#171717]">
                      {activeAgeGroup.competition}
                    </h3>
                    <p className="text-sm text-neutral-600 leading-relaxed">
                      {activeAgeGroup.summary}
                    </p>
                  </div>
                </div>
              )}

              {/* Senior Overview & Captain/Coach Cards (only when populated) */}
              {(HEAD_COACH || squadPlayers.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#C8102E]">
                        {activeAgeGroup.label} · {activeAgeGroup.competition}
                      </p>
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-[#171717] text-balance">
                        تشكيلة الفريق الأول لنادي الشباب الأصيلي
                      </h3>
                      <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                        {activeAgeGroup.summary}
                      </p>
                    </div>

                    {HEAD_COACH && (
                      <div className="p-5 rounded-xl bg-[#FAFAFA] border border-neutral-200 space-y-3">
                        <p className="text-sm text-neutral-700 leading-relaxed">
                          &ldquo;{HEAD_COACH.quote}&rdquo;
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 pt-2 border-t border-neutral-200">
                          <span className="font-semibold text-[#171717]">
                            {HEAD_COACH.name} · {HEAD_COACH.role}
                          </span>
                          <span className="font-mono tabular-nums">{HEAD_COACH.record}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6 items-stretch">
                    {HEAD_COACH && (
                      <article className="border border-neutral-200 rounded-xl overflow-hidden bg-[#1E070B] text-white flex flex-col">
                        <div className="aspect-[3/4] w-full overflow-hidden">
                          <ResilientImage
                            src={HEAD_COACH.portrait}
                            alt={`${HEAD_COACH.name} - ${HEAD_COACH.role}`}
                            className="w-full h-full object-cover object-top"
                            fallbackTitle={HEAD_COACH.name}
                          />
                        </div>
                        <div className="p-5 space-y-1">
                          <p className="text-xs text-red-200">
                            {HEAD_COACH.role} · {HEAD_COACH.license}
                          </p>
                          <h4 className="font-display text-lg font-bold text-white">
                            {HEAD_COACH.name}
                          </h4>
                          <p className="text-xs text-neutral-300">{HEAD_COACH.tenure}</p>
                        </div>
                      </article>
                    )}

                    {(() => {
                      const captain =
                        squadPlayers.find((p) => p.isCaptain) || squadPlayers[0];
                      if (!captain) return null;
                      return (
                        <article className="border border-neutral-200 rounded-xl overflow-hidden bg-[#1E070B] text-white flex flex-col">
                          <div className="aspect-[3/4] w-full overflow-hidden">
                            <ResilientImage
                              src={captain.portrait}
                              alt={`${captain.name} - ${captain.roleLabel}`}
                              className="w-full h-full object-cover object-top"
                              fallbackTitle={captain.name}
                            />
                          </div>
                          <div className="p-5 space-y-1">
                            <p className="text-xs text-red-200">{captain.roleLabel}</p>
                            <h4 className="font-display text-lg font-bold text-white">
                              {captain.name}
                            </h4>
                            <p className="text-xs text-neutral-300 tabular-nums">
                              {captain.appearances} مباراة · {captain.goals} أهداف
                            </p>
                          </div>
                        </article>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Senior Position & View Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-neutral-200">
                <div
                  role="tablist"
                  aria-label="تصفية المراكز"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-neutral-100 rounded-lg"
                >
                  {POSITION_FILTERS.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      role="tab"
                      aria-selected={positionFilter === pos}
                      onClick={() => {
                        setPositionFilter(pos);
                        if (pos !== 'الكل') {
                          setViewMode('grid');
                        }
                      }}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        positionFilter === pos
                          ? 'bg-white text-[#C8102E] shadow-xs'
                          : 'text-neutral-600 hover:text-[#171717]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('pitch');
                      setPositionFilter('الكل');
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      viewMode === 'pitch'
                        ? 'bg-[#C8102E] text-white'
                        : 'text-neutral-600 hover:text-[#171717]'
                    }`}
                  >
                    التشكيلة التكتيكية 4-3-3
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-[#C8102E] text-white'
                        : 'text-neutral-600 hover:text-[#171717]'
                    }`}
                  >
                    قائمة اللاعبين ({squadPlayers.length})
                  </button>
                </div>
              </div>

              {squadPlayers.length === 0 ? (
                <div className="p-10 text-center bg-[#FAFAFA] border border-neutral-200 rounded-xl space-y-2">
                  <p className="font-display text-base font-bold text-[#171717]">
                    لا توجد أسماء مسجلة في تشكيلة الفريق الأول حالياً
                  </p>
                  <p className="text-xs sm:text-sm text-neutral-500">
                    سيتم عرض قائمة اللاعبين والتشكيلة التكتيكية فور إدخالها من لوحة تحكم الإدارة.
                  </p>
                </div>
              ) : viewMode === 'pitch' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-neutral-200 bg-[#14532D] min-h-[470px]">
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="absolute inset-0 w-full h-full"
                      aria-hidden="true"
                    >
                      <defs>
                        <pattern
                          id="turfStripes"
                          width="100"
                          height="20"
                          patternUnits="userSpaceOnUse"
                        >
                          <rect width="100" height="10" fill="#166534" />
                          <rect y="10" width="100" height="10" fill="#15803D" fillOpacity="0.45" />
                        </pattern>
                      </defs>
                      <rect width="100" height="100" fill="url(#turfStripes)" />
                      <rect
                        x="4"
                        y="4"
                        width="92"
                        height="92"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="0.5"
                      />
                      <line
                        x1="4"
                        y1="50"
                        x2="96"
                        y2="50"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="0.5"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="10"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="0.5"
                      />
                      <rect
                        x="26"
                        y="4"
                        width="48"
                        height="14"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="0.5"
                      />
                      <rect
                        x="26"
                        y="82"
                        width="48"
                        height="14"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="0.5"
                      />
                    </svg>

                    <div className="relative w-full h-full min-h-[470px]">
                      {startingXI.map((player) => {
                        const isSelected = selectedPlayer?.id === player.id;
                        const coords = player.pitchCoords!;
                        return (
                          <button
                            key={player.id}
                            type="button"
                            onClick={() => setSelectedPlayerId(player.id)}
                            style={{
                              left: `${coords.x}%`,
                              top: `${coords.y}%`,
                              transform: 'translate(-50%, -50%)',
                            }}
                            className="absolute flex flex-col items-center gap-1 group cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-md"
                          >
                            <span
                              className={`w-10 h-10 rounded-full overflow-hidden flex items-center justify-center border-2 transition-transform duration-150 ${
                                isSelected
                                  ? 'bg-white text-[#C8102E] border-[#C8102E] scale-110 shadow-md'
                                  : 'bg-[#C8102E] text-white border-white group-hover:scale-105'
                              }`}
                            >
                              {(() => {
                                const safePortrait = sanitizeImageUrl(player.portrait);
                                return safePortrait ? (
                                  <img
                                    src={safePortrait}
                                    alt={player.name}
                                    draggable={false}
                                    onContextMenu={(e) => e.preventDefault()}
                                    className="w-full h-full object-cover object-top select-none"
                                  />
                                ) : (
                                  <User className="w-4 h-4" aria-hidden="true" />
                                );
                              })()}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#1A0509]/85 text-white text-[11px] font-medium whitespace-nowrap">
                              {player.name.split(' ')[1] || player.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Player Dossier */}
                  {selectedPlayer && (() => {
                    const dossierDraftKey = `senior:${selectedPlayer.id}`;
                    const dossierDraft = goalDrafts[dossierDraftKey] ?? String(selectedPlayer.goals);
                    const dossierDirty =
                      dossierDraftKey in goalDrafts &&
                      clampGoals(dossierDraft, selectedPlayer.goals) !== selectedPlayer.goals;
                    return (
                    <div className="lg:col-span-5 bg-[#FAFAFA] border border-neutral-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
                      <div className="space-y-5">
                        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-5">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <PlayerPhotoSquare
                              portrait={selectedPlayer.portrait}
                              name={selectedPlayer.name}
                              sizeClass="w-16 h-16"
                            />
                            <div className="space-y-1 min-w-0">
                              <p className="text-xs font-semibold text-[#C8102E]">
                                {selectedPlayer.position} · {selectedPlayer.roleLabel}
                              </p>
                              <h3 className="font-display text-2xl font-bold text-[#171717]">
                                {selectedPlayer.name}
                              </h3>
                              <p className="text-xs text-neutral-500">
                                القدم المفضلة: {selectedPlayer.preferredFoot}
                              </p>
                            </div>
                          </div>
                        </div>

                        <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                          {selectedPlayer.bio}
                        </p>

                        <dl className="grid grid-cols-3 gap-4 pt-2">
                          <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                            <dt className="text-xs text-neutral-500">المباريات</dt>
                            <dd className="font-mono tabular-nums text-2xl font-bold text-[#171717] mt-1">
                              {selectedPlayer.appearances}
                            </dd>
                          </div>

                          <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                            <dt className="text-xs text-neutral-500">الأهداف المسجلة</dt>
                            {isAdmin ? (
                              <dd className="mt-1.5 flex items-center gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  value={dossierDraft}
                                  onChange={(e) =>
                                    setGoalDrafts((prev) => ({
                                      ...prev,
                                      [dossierDraftKey]: e.target.value,
                                    }))
                                  }
                                  onBlur={() => void saveSeniorGoals(selectedPlayer)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void saveSeniorGoals(selectedPlayer);
                                    }
                                  }}
                                  aria-label={`عدد الأهداف المسجلة للاعب ${selectedPlayer.name}`}
                                  className="w-14 px-1.5 py-0.5 text-center font-mono tabular-nums text-lg font-bold text-[#C8102E] bg-[#FAFAFA] border border-neutral-300 rounded focus:outline-none focus:border-[#C8102E]"
                                />
                                {dossierDirty ? (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => void saveSeniorGoals(selectedPlayer)}
                                    aria-label="حفظ الأهداف"
                                    className="p-1 rounded bg-[#C8102E] text-white hover:bg-[#A00D24] cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void saveSeniorGoals(
                                        selectedPlayer,
                                        (selectedPlayer.goals || 0) + 1
                                      )
                                    }
                                    aria-label="إضافة هدف"
                                    className="p-1 rounded border border-neutral-300 text-neutral-700 hover:border-[#C8102E] hover:text-[#C8102E] cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </dd>
                            ) : (
                              <dd className="font-mono tabular-nums text-2xl font-bold text-[#C8102E] mt-1">
                                {selectedPlayer.goals}
                              </dd>
                            )}
                          </div>

                          {selectedPlayer.position === 'حارس مرمى' ? (
                            <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                              <dt className="text-xs text-neutral-500">شباك نظيفة</dt>
                              <dd className="font-mono tabular-nums text-2xl font-bold text-[#171717] mt-1">
                                {selectedPlayer.cleanSheets ?? 0}
                              </dd>
                            </div>
                          ) : (
                            <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                              <dt className="text-xs text-neutral-500">تمريرات حاسمة</dt>
                              <dd className="font-mono tabular-nums text-2xl font-bold text-[#171717] mt-1">
                                {selectedPlayer.assists}
                              </dd>
                            </div>
                          )}
                        </dl>
                      </div>

                      <p className="text-xs text-neutral-500 pt-4 border-t border-neutral-200">
                        اختر أي لاعب على أرضية الملعب لاستعراض إحصائياته وتقارير أدائه خلال الموسم.
                      </p>
                    </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredSeniorPlayers.map((player) => {
                    const draftKey = `senior:${player.id}`;
                    const draftVal = goalDrafts[draftKey] ?? String(player.goals);
                    const isDirty =
                      draftKey in goalDrafts &&
                      clampGoals(draftVal, player.goals) !== player.goals;
                    return (
                    <article
                      key={player.id}
                      onClick={() => {
                        setSelectedPlayerId(player.id);
                        if (player.pitchCoords) {
                          setViewMode('pitch');
                        }
                      }}
                      className="text-right p-5 bg-[#FAFAFA] hover:bg-white border border-neutral-200 hover:border-[#C8102E]/40 rounded-xl transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerPhotoSquare
                            portrait={player.portrait}
                            name={player.name}
                            sizeClass="w-16 h-16"
                          />
                          <div className="space-y-1 min-w-0">
                            <p className="text-xs text-neutral-500">
                              {player.position} · {player.roleLabel}
                            </p>
                            <h3 className="font-display text-lg font-bold text-[#171717] truncate">
                              {player.name}
                            </h3>
                          </div>
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-center shrink-0 min-w-[74px]"
                        >
                          <span className="block text-[10px] font-semibold text-neutral-500">
                            الأهداف
                          </span>
                          {isAdmin ? (
                            <div className="mt-1 flex items-center justify-center gap-1">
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
                                onBlur={() => void saveSeniorGoals(player)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void saveSeniorGoals(player);
                                  }
                                }}
                                aria-label={`عدد الأهداف المسجلة للاعب ${player.name}`}
                                className="w-12 px-1 py-0.5 text-center font-mono tabular-nums text-xs font-bold text-[#C8102E] bg-[#FAFAFA] border border-neutral-300 rounded focus:outline-none focus:border-[#C8102E]"
                              />
                              {isDirty ? (
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => void saveSeniorGoals(player)}
                                  aria-label={`حفظ أهداف ${player.name}`}
                                  className="p-1 rounded bg-[#C8102E] text-white hover:bg-[#A00D24] cursor-pointer"
                                >
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void saveSeniorGoals(player, (player.goals || 0) + 1)
                                  }
                                  aria-label={`إضافة هدف للاعب ${player.name}`}
                                  className="p-1 rounded border border-neutral-300 text-neutral-700 hover:border-[#C8102E] hover:text-[#C8102E] cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="block font-mono tabular-nums text-base font-bold text-[#C8102E] mt-0.5">
                              {player.goals}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                        {player.bio}
                      </p>

                      <div className="flex items-center justify-between pt-3 border-t border-neutral-200 text-xs text-neutral-600 font-mono tabular-nums">
                        <span>{player.appearances} مباراة</span>
                        {player.position === 'حارس مرمى' ? (
                          <span>{player.cleanSheets ?? 0} شباك نظيفة</span>
                        ) : (
                          <span>
                            {player.goals} أهداف · {player.assists} تمريرات
                          </span>
                        )}
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* Dedicated Youth Age Group Tab Panel */
            <div className="space-y-8">
              <div className="p-6 sm:p-8 rounded-xl bg-[#FAFAFA] border border-neutral-200 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 space-y-2.5">
                  <p className="text-xs font-semibold text-[#C8102E]">
                    {activeAgeGroup.id === 'u19'
                      ? activeAgeGroup.label
                      : `${activeAgeGroup.label} · ${activeAgeGroup.ageRange}`}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-[#171717]">
                    {activeAgeGroup.competition}
                  </h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    {activeAgeGroup.summary}
                  </p>
                  <div className="pt-2">
                    <a
                      href="#academy"
                      className="inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      طلب الانضمام عبر مدرسة النادي
                    </a>
                  </div>
                </div>

                <dl className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                    <dt className="text-xs text-neutral-500">{activeAgeGroup.coachRole}</dt>
                    <dd className="font-display font-bold text-[#171717] mt-1">
                      {activeAgeGroup.coach}
                    </dd>
                  </div>
                  <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                    <dt className="text-xs text-neutral-500">الوضعية الحالية</dt>
                    <dd className="font-semibold text-[#C8102E] mt-1">
                      {activeAgeGroup.standingNote}
                    </dd>
                  </div>
                  <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                    <dt className="text-xs text-neutral-500">أوقات التداريب</dt>
                    <dd className="font-medium text-[#171717] mt-1">
                      {activeAgeGroup.schedule}
                    </dd>
                  </div>
                  <div className="p-4 bg-white border border-neutral-200 rounded-lg">
                    <dt className="text-xs text-neutral-500">الموعد القادم / آخر نتيجة</dt>
                    <dd className="font-medium text-[#171717] mt-1">
                      {activeAgeGroup.nextFixture}
                    </dd>
                    <dd className="text-xs text-neutral-500 mt-0.5">
                      {activeAgeGroup.lastResult}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Position Filter for Active Youth Category */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h4 className="font-display text-lg font-bold text-[#171717]">
                  أبرز عناصر {activeAgeGroup.label}
                </h4>

                <div
                  role="tablist"
                  aria-label="تصفية مراكز الفئة السنية"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-neutral-100 rounded-lg"
                >
                  {POSITION_FILTERS.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      role="tab"
                      aria-selected={positionFilter === pos}
                      onClick={() => setPositionFilter(pos)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        positionFilter === pos
                          ? 'bg-white text-[#C8102E] shadow-xs'
                          : 'text-neutral-600 hover:text-[#171717]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              {filteredYouthTalents.length === 0 ? (
                <div className="p-8 text-center bg-[#FAFAFA] border border-neutral-200 rounded-xl text-sm text-neutral-600">
                  لا يوجد لاعبون مسجلون في هذا المركز ضمن القائمة المختصرة حالياً.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredYouthTalents.map((talent, idx) => {
                    const draftKey = `youth:${activeAgeGroup.id}:${talent.name}:${talent.number ?? idx}`;
                    const draftVal = goalDrafts[draftKey] ?? String(talent.goals);
                    const isDirty =
                      draftKey in goalDrafts &&
                      clampGoals(draftVal, talent.goals) !== talent.goals;
                    return (
                    <article
                      key={`${activeAgeGroup.id}-${talent.number ?? 'x'}-${talent.name}-${idx}`}
                      className="p-5 bg-[#FAFAFA] border border-neutral-200 rounded-xl flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerPhotoSquare
                            portrait={talent.portrait}
                            name={talent.name}
                            sizeClass="w-16 h-16"
                          />
                          <div className="space-y-1 min-w-0">
                            <p className="text-xs text-neutral-500">
                              {talent.position}
                              {activeAgeGroup.id !== 'u19' && talent.birthYear ? (
                                <>
                                  {' · مواليد '}
                                  <span className="font-mono tabular-nums">{talent.birthYear}</span>
                                </>
                              ) : null}
                            </p>
                            <h5 className="font-display text-lg font-bold text-[#171717] truncate">
                              {talent.name}
                            </h5>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-center min-w-[70px]">
                            <span className="block text-[10px] font-semibold text-neutral-500">
                              الأهداف
                            </span>
                            {isAdmin ? (
                              <div className="mt-1 flex items-center justify-center gap-1">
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
                                  onBlur={() =>
                                    void saveYouthGoals(activeAgeGroup.id, talent, draftKey)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void saveYouthGoals(activeAgeGroup.id, talent, draftKey);
                                    }
                                  }}
                                  aria-label={`عدد الأهداف المسجلة للاعب ${talent.name}`}
                                  className="w-12 px-1 py-0.5 text-center font-mono tabular-nums text-xs font-bold text-[#C8102E] bg-[#FAFAFA] border border-neutral-300 rounded focus:outline-none focus:border-[#C8102E]"
                                />
                                {isDirty ? (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() =>
                                      void saveYouthGoals(activeAgeGroup.id, talent, draftKey)
                                    }
                                    aria-label={`حفظ أهداف ${talent.name}`}
                                    className="p-1 rounded bg-[#C8102E] text-white hover:bg-[#A00D24] cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void saveYouthGoals(
                                        activeAgeGroup.id,
                                        talent,
                                        draftKey,
                                        (talent.goals || 0) + 1
                                      )
                                    }
                                    aria-label={`إضافة هدف للاعب ${talent.name}`}
                                    className="p-1 rounded border border-neutral-300 text-neutral-700 hover:border-[#C8102E] hover:text-[#C8102E] cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="block font-mono tabular-nums text-base font-bold text-[#C8102E] mt-0.5">
                                {talent.goals}
                              </span>
                            )}
                          </div>
                          {activeAgeGroup.id !== 'u19' && (
                            <JerseySvg number={talent.number} />
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {talent.note}
                      </p>

                      <div className="flex items-center justify-between pt-3 border-t border-neutral-200 text-xs text-neutral-600 font-mono tabular-nums">
                        <span>{talent.appearances} مشاركة</span>
                        <span>{talent.goals} أهداف</span>
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
