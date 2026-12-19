import React, { useState } from 'react';
import { ShieldCheck, Zap, Layers, ArrowLeft, Building2, Lock, Mail, User } from 'lucide-react';
import { apiFetch } from '../api';

export default function LoginView({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', company: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login' ? { email: form.email, password: form.password } : form;
      const data = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      localStorage.setItem('apigate_token', data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickDemo = async (email, password) => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      localStorage.setItem('apigate_token', data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white flex flex-col justify-center p-4 md:p-8">
      <div className="max-w-5xl w-full mx-auto grid md:grid-cols-12 gap-8 items-center">
        {/* Right side: Value Prop */}
        <div className="md:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
            <Zap className="w-4 h-4 text-amber-400" />
            <span>پلتفرم جامع سوییچ و دروازه API سازمانی</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold leading-tight">
            اتصال یکپارچه به سرویس‌های <span className="text-indigo-400">دولتی، بانکی و استعلامی</span>
          </h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            مدیریت متمرکز کلیدهای API، کنترل نرخ درخواست، کیف پول اعتباری و گزارش‌گیری لحظه‌ای مصرف با بالاترین پایداری.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <Layers className="w-6 h-6 text-indigo-400 mb-2" />
              <div className="font-semibold text-sm">مسیریابی و تبدیل خودکار</div>
              <div className="text-xs text-slate-400 mt-1">اتصال داینامیک به چندین ارائه‌دهنده با خروجی یکدست JSON</div>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
              <ShieldCheck className="w-6 h-6 text-emerald-400 mb-2" />
              <div className="font-semibold text-sm">حسابداری و کسر لحظه‌ای</div>
              <div className="text-xs text-slate-400 mt-1">کسر هزینه فقط در فراخوانی‌های موفق به همراه محاسبه سود</div>
            </div>
          </div>
        </div>

        {/* Left side: Auth Card */}
        <div className="md:col-span-6 bg-white text-slate-900 rounded-3xl shadow-2xl p-6 md:p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {mode === 'login' ? 'ورود به پنل کاربری' : 'ثبت‌نام مشتری جدید'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {mode === 'login' ? 'برای مشاهده دمو از دکمه‌های ورود سریع زیر استفاده کنید' : '۱۰۰,۰۰۰ تومان اعتبار هدیه برای تست'}
              </p>
            </div>
            <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-medium">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`px-3 py-1.5 rounded-lg transition ${mode === 'login' ? 'bg-white shadow text-indigo-600' : 'text-slate-600'}`}
              >
                ورود
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`px-3 py-1.5 rounded-lg transition ${mode === 'register' ? 'bg-white shadow text-indigo-600' : 'text-slate-600'}`}
              >
                ثبت‌نام
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">نام و نام خانوادگی</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full pr-9 pl-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="علی محمدی"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">نام شرکت / سازمان</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                    <input
                      type="text"
                      value={form.company}
                      onChange={(e) => setForm({ ...form, company: e.target.value })}
                      className="w-full pr-9 pl-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="فین‌تک نوین"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ایمیل</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full pr-9 pl-3 py-2 text-sm border border-slate-200 rounded-xl ltr focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="demo@company.ir"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">رمز عبور</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full pr-9 pl-3 py-2 text-sm border border-slate-200 rounded-xl ltr focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              <span>{loading ? 'در حال ورود...' : mode === 'login' ? 'ورود به سیستم' : 'ایجاد حساب و دریافت کلید API'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-500 mb-3">ورود سریع نسخه دمو (یک کلیک):</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickDemo('demo@company.ir', 'Demo123!')}
                className="p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-right transition cursor-pointer"
              >
                <div className="text-xs font-bold text-indigo-900">پنل مشتری (فین‌تک نوین)</div>
                <div className="text-[11px] text-indigo-600 ltr mt-0.5">demo@company.ir</div>
              </button>
              <button
                type="button"
                onClick={() => quickDemo('admin@apigate.ir', 'Admin123!')}
                className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-right transition cursor-pointer"
              >
                <div className="text-xs font-bold text-emerald-900">پنل مدیریت سوییچ (ادمین)</div>
                <div className="text-[11px] text-emerald-700 ltr mt-0.5">admin@apigate.ir</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
