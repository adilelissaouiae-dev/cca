import { ArrowRight, Lock, LogOut, ShieldAlert } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { useClubStore } from '../context/ClubContext';
import { CLUB_IMAGES } from '../data/clubData';

interface AdminAuthGateProps {
  children: ReactNode;
  onExitAdmin: () => void;
}

export function AdminAuthGate({ children, onExitAdmin }: AdminAuthGateProps) {
  const { authReady, user, isAdmin, authError, signInAdmin, signOutAdmin } = useClubStore();
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await signInAdmin();
    } finally {
      setSigningIn(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] text-[#171717] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-neutral-200 rounded-xl p-8 text-center space-y-4">
          <img
            src={CLUB_IMAGES.clubCrest}
            alt="شعار نادي الشباب الأصيلي"
            className="w-14 h-16 object-contain mx-auto mix-blend-multiply"
          />
          <p className="text-sm font-medium text-neutral-600">
            جاري التحقق من صلاحيات الإدارة...
          </p>
        </div>
      </div>
    );
  }

  if (user && isAdmin) {
    return <>{children}</>;
  }

  const unauthorizedAccount = Boolean(user && !isAdmin);

  return (
    <div className="min-h-screen bg-[#1A0509] text-[#171717] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-[#FAFAFA] border-b border-neutral-200 px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={CLUB_IMAGES.clubCrest}
              alt="شعار نادي الشباب الأصيلي"
              className="w-10 h-12 object-contain shrink-0 mix-blend-multiply"
            />
            <div>
              <h1 className="font-display text-base font-extrabold text-[#171717]">
                نادي الشباب الأصيلي
              </h1>
              <p className="text-xs text-neutral-500">بوابة الإدارة الرسمية</p>
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-red-50 text-[#C8102E] inline-flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold text-[#171717]">
              لوحة التحكم خاصة بإدارة النادي فقط
            </h2>
            <p className="text-sm text-neutral-600 leading-relaxed">
              هذا القسم محمي ومخصص للمسؤول المعتمد عن إدارة الموقع الرسمي للنادي. يرجى تسجيل الدخول باستخدام حساب الإدارة المصرح به.
            </p>
          </div>

          {unauthorizedAccount && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-2"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#C8102E]">
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>الحساب الحالي غير مخوّل للدخول</span>
              </div>
              <p className="text-xs text-neutral-700 leading-relaxed">
                أنت مسجل الدخول حالياً بالحساب{' '}
                <span className="font-mono font-semibold" dir="ltr">
                  {user?.email}
                </span>
                ، وهو لا يملك صلاحيات الإدارة.
              </p>
            </div>
          )}

          {authError && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
            >
              {authError}
            </p>
          )}

          <div className="space-y-3">
            {unauthorizedAccount ? (
              <button
                type="button"
                onClick={() => void signOutAdmin()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] rounded-xl transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>تسجيل الخروج والمحاولة بحساب الإدارة</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A00D24] disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {signingIn
                    ? 'جاري فتح نافذة تسجيل الدخول...'
                    : 'تسجيل الدخول بحساب الإدارة (Google)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>العودة للموقع العام</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
