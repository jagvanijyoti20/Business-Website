import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Smartphone, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AuthPage() {
  const [channel, setChannel] = useState('email');
  const [step, setStep] = useState('details');
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const { requestOtp, verifyOtp } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const sendOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await requestOtp({ channel, target, name: name.trim() || undefined });
      setTarget(data.target);
      setDevOtp(data.devOtp || '');
      setStep('otp');
      showToast(data.message);
    } catch (err) { showToast(getApiError(err), 'error'); }
    finally { setBusy(false); }
  };

  const confirmOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await verifyOtp({ channel, target, otp, name: name.trim() || undefined });
      showToast(`Welcome${data.user.name ? `, ${data.user.name.split(' ')[0]}` : ''}!`);
      navigate(data.user.role === 'admin' ? '/admin' : '/');
    } catch (err) { showToast(getApiError(err), 'error'); }
    finally { setBusy(false); }
  };

  const changeChannel = (next) => { setChannel(next); setStep('details'); setOtp(''); setDevOtp(''); };

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden grid md:grid-cols-2">
        <div className="hidden md:flex relative flex-col justify-between p-10 bg-navy-900 text-white">
          <img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1000&q=80" alt="ShopSphere Fashion" className="absolute inset-0 w-full h-full object-cover opacity-35" />
          <div className="relative">
            <span className="text-3xl font-extrabold tracking-tight">Shop<span className="text-brand-500">Sphere</span></span>
            <p className="mt-3 text-slate-200 text-sm leading-relaxed">A simpler, safer way to shop. Sign in with a one-time verification code — no password to remember.</p>
          </div>
          <div className="relative bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-4 text-xs space-y-2">
            <p className="font-bold text-white flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Passwordless and secure</p>
            <p>• Six-digit OTP sent to your inbox or phone</p>
            <p>• New account created after verification</p>
            <p>• Existing customer and admin accounts supported</p>
          </div>
        </div>

        <div className="p-8 sm:p-10">
          {step === 'details' ? (
            <>
              <h1 className="text-2xl font-extrabold text-navy-900">Welcome to ShopSphere</h1>
              <p className="text-sm text-slate-500 mt-1">Sign in or create an account using a one-time password.</p>
              <div className="grid grid-cols-2 gap-2 mt-6">
                <button type="button" onClick={() => changeChannel('email')} className={`py-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 ${channel === 'email' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600'}`}><Mail className="w-4 h-4" /> Email OTP</button>
                <button type="button" onClick={() => changeChannel('phone')} className={`py-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 ${channel === 'phone' ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600'}`}><Smartphone className="w-4 h-4" /> Mobile OTP</button>
              </div>
              <form onSubmit={sendOtp} className="mt-6 space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-600">Full name (required for new accounts)</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} placeholder="Your full name" className="mt-1 w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-brand-500" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">{channel === 'email' ? 'Email address' : 'Mobile number'}</label>
                  <input type={channel === 'email' ? 'email' : 'tel'} required value={target} onChange={(e) => setTarget(e.target.value)} placeholder={channel === 'email' ? 'you@example.com' : '+91 98765 43210'} className="mt-1 w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-brand-500" />
                  {channel === 'phone' && <p className="text-xs text-slate-400 mt-1">Indian 10-digit numbers are accepted; country code +91 is added automatically.</p>}
                </div>
                <button type="submit" disabled={busy || (name.trim() !== '' && name.trim().length < 2)} className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold transition-colors">{busy ? 'Sending code...' : 'Continue'}</button>
              </form>
              <p className="mt-5 text-center text-xs text-slate-500">By continuing, you agree to receive a one-time verification code.</p>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3"><CheckCircle2 className="w-6 h-6" /></div>
              <h1 className="text-2xl font-extrabold text-navy-900">Verify your {channel === 'email' ? 'email' : 'mobile'}</h1>
              <p className="text-sm text-slate-500 mt-1">Enter the six-digit code sent to <b>{target}</b>.</p>
              {devOtp && <div className="mt-4 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800"><b>Development OTP:</b> <span className="font-mono font-bold text-sm tracking-widest">{devOtp}</span><p className="mt-1">This preview is only available when no live delivery provider is configured and NODE_ENV is not production.</p></div>}
              <form onSubmit={confirmOtp} className="mt-5 space-y-4">
                <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6-digit OTP" className="w-full px-4 py-3 rounded-xl border border-slate-300 text-center font-mono text-2xl tracking-[0.5em]" />
                <button type="submit" disabled={busy || otp.length !== 6} className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold">{busy ? 'Verifying...' : 'Verify & Sign In'}</button>
              </form>
              <button type="button" disabled={busy} onClick={async () => {
                setBusy(true);
                try { const data = await requestOtp({ channel, target, name: name.trim() || undefined }); setDevOtp(data.devOtp || ''); showToast('A new OTP has been sent.'); }
                catch (err) { showToast(getApiError(err), 'error'); }
                finally { setBusy(false); }
              }} className="mt-4 w-full text-xs font-semibold text-brand-600 hover:underline disabled:opacity-50">Resend OTP</button>
              <button type="button" onClick={() => { setStep('details'); setOtp(''); setDevOtp(''); }} className="mt-3 w-full text-xs text-slate-500 hover:underline flex items-center justify-center gap-1"><ArrowLeft className="w-3 h-3" /> Change email or mobile number</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
