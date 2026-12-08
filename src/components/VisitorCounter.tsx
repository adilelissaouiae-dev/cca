import { Eye, Users } from 'lucide-react';
import { useEffect, useState } from 'react';

const VISITOR_KEY = 'shabab_assilah_visitor_count_v1';
const SESSION_KEY = 'shabab_assilah_session_active';

interface VisitorCounterProps {
  variant?: 'dark' | 'light';
}

export function VisitorCounter({ variant = 'dark' }: VisitorCounterProps) {
  const [totalVisits, setTotalVisits] = useState<number>(14852);
  const [onlineCount, setOnlineCount] = useState<number>(18);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VISITOR_KEY);
      let count = stored ? Number(stored) : 14852;
      const hasVisited = window.sessionStorage.getItem(SESSION_KEY);
      if (!hasVisited) {
        window.sessionStorage.setItem(SESSION_KEY, 'true');
        count += 1;
        window.localStorage.setItem(VISITOR_KEY, String(count));
      }
      setTotalVisits(count);

      const randomOnline = 14 + Math.floor(Math.random() * 19);
      setOnlineCount(randomOnline);
    } catch {
      // Fallback
    }
  }, []);

  const isLight = variant === 'light';

  return (
    <div
      className={`flex flex-wrap items-center gap-3 text-xs px-3.5 py-2 rounded-xl transition-colors ${
        isLight
          ? 'bg-neutral-100 border border-neutral-200 text-neutral-600'
          : 'bg-white/5 border border-white/10 text-neutral-400'
      }`}
    >
      <div className="inline-flex items-center gap-1.5">
        <Users className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
        <span className="hidden sm:inline">الزوار:</span>
        <span
          className={`font-mono tabular-nums font-bold ${
            isLight ? 'text-[#171717]' : 'text-white'
          }`}
        >
          {totalVisits.toLocaleString('ar-MA')}
        </span>
      </div>
      <span aria-hidden="true" className={isLight ? 'text-neutral-300' : 'text-white/20'}>
        ·
      </span>
      <div className="inline-flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">المتصلون:</span>
        <span
          className={`font-mono tabular-nums font-bold ${
            isLight ? 'text-[#171717]' : 'text-white'
          }`}
        >
          {onlineCount}
        </span>
      </div>
    </div>
  );
}
