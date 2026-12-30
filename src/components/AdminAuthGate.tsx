import {KeyRound, Lock} from 'lucide-react';
import {useState, type FormEvent} from 'react';

interface AdminAuthGateProps {
  authMode: 'loading' | 'env' | 'claimed' | 'unclaimed';
  emergencyMode: 'env' | 'stored' | 'unconfigured';
  onAuthenticated: (opts: {
    token: string;
    mode: 'env' | 'claimed' | 'unclaimed';
    recovery: boolean;
  }) => void;
  onRequireSetup: () => void;
}

export function AdminAuthGate({
  authMode,
  emergencyMode,
  onAuthenticated,
  onRequireSetup,
}: AdminAuthGateProps) {
  const [showEmergencyResetForm, setShowEmergencyResetForm] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [emergencyCodeInput, setEmergencyCodeInput] = useState('');
  const [emergencyNewPw, setEmergencyNewPw] = useState('');
  const [emergencyConfirmPw, setEmergencyConfirmPw] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (passcodeInput.length < 8) {
      setAuthError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
      return;
    }
    if (passcodeInput !== confirmPasscodeInput) {
      setAuthError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({passcode: passcodeInput}),
      });
      const data = (await res.json()) as {token?: string; error?: string};
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'تعذر تهيئة كلمة المرور.');
      } else {
        setPasscodeInput('');
        setConfirmPasscodeInput('');
        onAuthenticated({token: data.token, mode: 'claimed', recovery: false});
      }
    } catch {
      setAuthError('تعذر الاتصال بالخادم.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) {
      setAuthError('يرجى إدخال كلمة مرور المالك.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({passcode: passcodeInput}),
      });
      const data = (await res.json()) as {
        token?: string;
        error?: string;
        requiresSetup?: boolean;
        recovery?: boolean;
        mode?: 'env' | 'claimed' | 'unclaimed';
      };
      if (data.requiresSetup) {
        onRequireSetup();
        setAuthError('');
      } else if (!res.ok || !data.token) {
        setAuthError(data.error || 'بيانات الدخول غير صحيحة.');
      } else {
        setPasscodeInput('');
        onAuthenticated({
          token: data.token,
          mode: data.mode || 'claimed',
          recovery: Boolean(data.recovery),
        });
      }
    } catch {
      setAuthError('تعذر الاتصال بالخادم.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmergencyResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!emergencyCodeInput.trim()) {
      setAuthError('يرجى إدخال رمز الطوارئ المخفي.');
      return;
    }
    if (emergencyNewPw.length < 8) {
      setAuthError('يجب أن يتكون الرمز السري الجديد من 8 أحرف على الأقل.');
      return;
    }
    if (emergencyNewPw !== emergencyConfirmPw) {
      setAuthError('الرمزان الجديدان غير متطابقين.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin/emergency-reset', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          emergencyPasscode: emergencyCodeInput,
          newPasscode: emergencyNewPw,
        }),
      });
      const data = (await res.json()) as {token?: string; error?: string};
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'تعذر التحقق من رمز الطوارئ.');
      } else {
        setEmergencyCodeInput('');
        setEmergencyNewPw('');
        setEmergencyConfirmPw('');
        setShowEmergencyResetForm(false);
        onAuthenticated({token: data.token, mode: 'claimed', recovery: false});
      }
    } catch {
      setAuthError('تعذر الاتصال بالخادم.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto p-6 sm:p-10">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-white/15 bg-slate-950/75 p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-300">
            {authMode === 'unclaimed' ? (
              <KeyRound className="h-5 w-5" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-white">
              {authMode === 'unclaimed'
                ? 'تعيين الرمز السري لأول مرة'
                : 'دخول لوحة التحكم'}
            </h3>
            <p className="text-xs text-slate-400">
              {authMode === 'unclaimed'
                ? 'اختر كلمة مرور لحماية لوحة التحكم.'
                : 'أدخل الرمز السري للمتابعة.'}
            </p>
          </div>
        </div>

        {authMode === 'loading' ? (
          <div className="py-6 text-center text-sm text-slate-300">
            جارٍ التحقق...
          </div>
        ) : authMode === 'unclaimed' ? (
          <form onSubmit={handleSetupSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-slate-200">
                الرمز السري (8 أحرف على الأقل)
              </span>
              <input
                type="password"
                autoFocus
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-blue-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-slate-200">تأكيد الرمز السري</span>
              <input
                type="password"
                value={confirmPasscodeInput}
                onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-blue-400 focus:outline-none"
              />
            </label>

            {authError && (
              <p role="alert" className="text-xs text-rose-300">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="btn-glass-primary w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              {authBusy ? 'جارٍ الحفظ...' : 'حفظ والدخول'}
            </button>
          </form>
        ) : showEmergencyResetForm ? (
          <form onSubmit={handleEmergencyResetSubmit} className="space-y-3.5">
            <p className="text-xs text-amber-200">
              أدخل رمز الطوارئ المخفي لتعيين رمز رئيسي جديد.
            </p>
            <input
              type="password"
              autoFocus
              value={emergencyCodeInput}
              onChange={(e) => setEmergencyCodeInput(e.target.value)}
              placeholder="رمز الطوارئ"
              className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-blue-400 focus:outline-none"
            />
            <input
              type="password"
              value={emergencyNewPw}
              onChange={(e) => setEmergencyNewPw(e.target.value)}
              placeholder="الرمز الرئيسي الجديد (8+ أحرف)"
              className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-blue-400 focus:outline-none"
            />
            <input
              type="password"
              value={emergencyConfirmPw}
              onChange={(e) => setEmergencyConfirmPw(e.target.value)}
              placeholder="تأكيد الرمز الجديد"
              className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-blue-400 focus:outline-none"
            />
            {authError && (
              <p role="alert" className="text-xs text-rose-300">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={authBusy}
              className="btn-glass-primary w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              {authBusy ? 'جارٍ التعيين...' : 'تعيين والدخول'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowEmergencyResetForm(false);
                setAuthError('');
              }}
              className="w-full text-center text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              العودة لتسجيل الدخول
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <input
              type="password"
              autoFocus
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="الرمز السري"
              className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:border-blue-400 focus:outline-none"
            />
            {authError && (
              <p role="alert" className="text-xs text-rose-300">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={authBusy}
              className="btn-glass-primary w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
            >
              {authBusy ? 'جارٍ التحقق...' : 'فتح لوحة التحكم'}
            </button>
            {emergencyMode !== 'unconfigured' && (
              <button
                type="button"
                onClick={() => {
                  setShowEmergencyResetForm(true);
                  setAuthError('');
                }}
                className="w-full pt-1 text-center text-xs text-slate-400 hover:text-blue-300 cursor-pointer"
              >
                نسيت الرمز السري؟
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
