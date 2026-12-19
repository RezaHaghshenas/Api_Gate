import React, { useEffect, useState } from 'react';
import {
  Activity, Key, Wallet, FileText, Boxes, LogOut, Copy, Check,
  Play, Plus, Trash2, Shield, RefreshCw, CreditCard, Terminal
} from 'lucide-react';
import { apiFetch, formatNum, formatTomans } from '../api';

export default function CustomerPanel({ user, onUserUpdate, onLogout }) {
  const [tab, setTab] = useState('dashboard');
  const [dash, setDash] = useState(null);
  const [services, setServices] = useState([]);
  const [keys, setKeys] = useState([]);
  const [logs, setLogs] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Try-it-out state
  const [selectedService, setSelectedService] = useState(null);
  const [selectedKey, setSelectedKey] = useState('');
  const [reqBody, setReqBody] = useState('{}');
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  // New key form
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyIp, setNewKeyIp] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Wallet topup
  const [topupAmount, setTopupAmount] = useState(500000);
  const [topupGateway, setTopupGateway] = useState('زرین‌پال');
  const [topupLoading, setTopupLoading] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [d, s, k, l, t] = await Promise.all([
        apiFetch('/api/customer/dashboard'),
        apiFetch('/api/customer/services'),
        apiFetch('/api/customer/keys'),
        apiFetch('/api/customer/logs'),
        apiFetch('/api/customer/transactions')
      ]);
      setDash(d);
      setServices(s.services);
      setKeys(k.keys);
      setLogs(l.logs);
      setTransactions(t.transactions);
      onUserUpdate((prev) => ({ ...prev, wallet_balance: d.walletBalance }));

      if (!selectedService && s.services.length > 0) {
        setSelectedService(s.services[0]);
        setReqBody(s.services[0].sample_request || '{}');
      }
      if (!selectedKey && k.keys.length > 0) {
        const active = k.keys.find((x) => x.is_active) || k.keys[0];
        setSelectedKey(active.key_value);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const copyText = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSelectService = (svc) => {
    setSelectedService(svc);
    setReqBody(svc.sample_request || '{}');
    setTestResult(null);
  };

  const runGatewayTest = async () => {
    if (!selectedService || !selectedKey) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch(`/gateway/v1/${selectedService.slug}`, {
        method: selectedService.http_method || 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': selectedKey
        },
        body: selectedService.http_method === 'GET' ? undefined : reqBody
      });
      const json = await res.json();
      setTestResult({ status: res.status, ok: res.ok, body: json });
      await loadAll();
    } catch (err) {
      setTestResult({ status: 0, ok: false, body: { error: err.message } });
    } finally {
      setTesting(false);
    }
  };

  const createKey = async (e) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    await apiFetch('/api/customer/keys', {
      method: 'POST',
      body: JSON.stringify({ name: newKeyName, ip_whitelist: newKeyIp })
    });
    setNewKeyName('');
    setNewKeyIp('');
    await loadAll();
  };

  const toggleKey = async (k) => {
    await apiFetch(`/api/customer/keys/${k.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !k.is_active })
    });
    await loadAll();
  };

  const deleteKey = async (id) => {
    await apiFetch(`/api/customer/keys/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleTopup = async (e) => {
    e.preventDefault();
    setTopupLoading(true);
    try {
      await apiFetch('/api/customer/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(topupAmount), gateway: topupGateway })
      });
      await loadAll();
    } finally {
      setTopupLoading(false);
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'داشبورد مصرف', icon: Activity },
    { id: 'services', label: 'سرویس‌ها و تست آنلاین', icon: Boxes },
    { id: 'keys', label: 'کلیدهای API', icon: Key },
    { id: 'wallet', label: 'کیف پول و تراکنش‌ها', icon: Wallet },
    { id: 'logs', label: 'لاگ درخواست‌ها', icon: FileText }
  ];

  const maxCalls = Math.max(1, ...(dash?.daily?.map((d) => d.calls) || [1]));

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex flex-col justify-between p-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5 px-2 py-3 border-b border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-lg">A</div>
            <div>
              <div className="font-bold text-sm">ای‌پی‌آی گیت</div>
              <div className="text-[11px] text-slate-400">پنل توسعه‌دهندگان و مشتریان</div>
            </div>
          </div>

          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition cursor-pointer ${
                    active ? 'bg-indigo-600 text-white font-semibold' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="px-2">
            <div className="text-xs font-semibold text-white">{user.name}</div>
            <div className="text-[11px] text-slate-400">{user.company || user.email}</div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-rose-300 hover:bg-rose-950/50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج از حساب</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">خوش آمدید، {user.company || user.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={loadAll}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="بروزرسانی"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setTab('wallet')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-emerald-600" />
              <span>موجودی: {formatTomans(dash?.walletBalance ?? user.wallet_balance)}</span>
            </button>
          </div>
        </header>

        {/* DASHBOARD TAB */}
        {tab === 'dashboard' && dash && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="کل فراخوانی‌ها" value={formatNum(dash.totalCalls)} sub="درخواست ثبت‌شده" color="indigo" />
              <StatCard
                title="نرخ موفقیت"
                value={`${dash.totalCalls ? Math.round((dash.successCalls / dash.totalCalls) * 100) : 100}٪`}
                sub={`${formatNum(dash.successCalls)} فراخوانی موفق`}
                color="emerald"
              />
              <StatCard title="مجموع هزینه مصرف" value={formatTomans(dash.totalSpent)} sub="کسرشده از کیف پول" color="amber" />
              <StatCard title="میانگین تاخیر پاسخ" value={`${formatNum(dash.avgLatency)} ms`} sub={`${formatNum(dash.activeKeys)} کلید فعال`} color="slate" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 7-day chart */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="font-bold text-sm text-slate-800 mb-4">روند فراخوانی‌های ۷ روز اخیر</h3>
                {dash.daily.length === 0 ? (
                  <div className="text-xs text-slate-400 py-12 text-center">هنوز دیتایی ثبت نشده است</div>
                ) : (
                  <div className="flex items-end gap-3 h-48 pt-4">
                    {dash.daily.map((d) => (
                      <div key={d.day} className="flex-1 flex flex-col items-center gap-2">
                        <div className="text-[11px] font-semibold text-indigo-600">{formatNum(d.calls)}</div>
                        <div className="w-full bg-slate-100 rounded-t-lg h-32 flex items-end overflow-hidden">
                          <div
                            className="w-full bg-indigo-500 rounded-t-lg transition-all"
                            style={{ height: `${Math.max(12, Math.round((d.calls / maxCalls) * 100))}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-slate-500 ltr">{d.day.slice(5)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Services */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="font-bold text-sm text-slate-800 mb-4">مصرف به تفکیک سرویس</h3>
                <div className="space-y-3">
                  {dash.byService.map((s) => (
                    <div key={s.slug} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                      <div>
                        <div className="text-xs font-bold text-slate-800 ltr">{s.slug}</div>
                        <div className="text-[11px] text-slate-500">{formatNum(s.calls)} فراخوانی</div>
                      </div>
                      <div className="text-xs font-semibold text-indigo-700">{formatTomans(s.spent)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SERVICES & LIVE TESTER TAB */}
        {tab === 'services' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              {services.map((svc) => (
                <button
                  key={svc.id}
                  onClick={() => handleSelectService(svc)}
                  className={`w-full text-right p-4 rounded-2xl border transition cursor-pointer ${
                    selectedService?.id === svc.id
                      ? 'bg-indigo-50 border-indigo-400 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">{svc.category}</span>
                    <span className="text-xs font-bold text-emerald-700">{formatTomans(svc.sell_price)} / فراخوانی</span>
                  </div>
                  <div className="font-bold text-sm text-slate-900 mt-2">{svc.name}</div>
                  <div className="text-xs text-slate-500 mt-1">{svc.description}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 ltr">
                    <span>{svc.http_method} /gateway/v1/{svc.slug}</span>
                    <span>{svc.rate_limit_per_min} req/min</span>
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7">
              {selectedService && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 sticky top-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-bold text-base text-slate-900">{selectedService.name}</h3>
                      <div className="text-xs text-indigo-600 ltr mt-0.5">
                        {selectedService.http_method} {window.location.origin}/gateway/v1/{selectedService.slug}
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                      تعرفه: {formatTomans(selectedService.sell_price)}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">انتخاب کلید API برای تست:</label>
                    <select
                      value={selectedKey}
                      onChange={(e) => setSelectedKey(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-xs ltr bg-slate-50"
                    >
                      {keys.filter((k) => k.is_active).map((k) => (
                        <option key={k.id} value={k.key_value}>
                          {k.name} ({k.key_value})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">بدنه درخواست (JSON Body):</label>
                    <textarea
                      rows={5}
                      value={reqBody}
                      onChange={(e) => setReqBody(e.target.value)}
                      className="w-full p-3 rounded-xl border border-slate-200 font-mono text-xs ltr bg-slate-950 text-emerald-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={runGatewayTest}
                      disabled={testing || !selectedKey}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>{testing ? 'در حال ارسال به سوییچ...' : 'اجرای واقعی از طریق گیت‌وی'}</span>
                    </button>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Terminal className="w-3.5 h-3.5" />
                      <span>هزینه فقط در صورت پاسخ موفق از کیف پول کسر می‌شود</span>
                    </div>
                  </div>

                  {testResult && (
                    <div className="mt-4 rounded-xl border border-slate-200 overflow-hidden">
                      <div className={`px-4 py-2 text-xs font-bold flex items-center justify-between ${testResult.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                        <span>پاسخ گیت‌وی (HTTP {testResult.status})</span>
                        {testResult.body?.gateway && (
                          <span>
                            تاخیر: {testResult.body.gateway.latencyMs}ms | کسرشده: {formatTomans(testResult.body.gateway.billedTomans)}
                          </span>
                        )}
                      </div>
                      <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono ltr overflow-x-auto max-h-72">
                        {JSON.stringify(testResult.body, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* API KEYS TAB */}
        {tab === 'keys' && (
          <div className="space-y-6">
            <form onSubmit={createKey} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-slate-700 mb-1">نام کلید جدید</label>
                <input
                  type="text"
                  required
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="مثلاً: سرور اصلی تولید"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-slate-700 mb-1">محدودیت IP (اختیاری - با کاما جدا کنید)</label>
                <input
                  type="text"
                  value={newKeyIp}
                  onChange={(e) => setNewKeyIp(e.target.value)}
                  placeholder="185.120.22.14, 127.0.0.1"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm ltr"
                />
              </div>
              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ساخت کلید API</span>
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="p-4">نام کلید</th>
                    <th className="p-4">مقدار کلید (x-api-key)</th>
                    <th className="p-4">IP مجاز</th>
                    <th className="p-4">وضعیت</th>
                    <th className="p-4">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {keys.map((k) => (
                    <tr key={k.id} className="hover:bg-slate-50/50">
                      <td className="p-4 font-semibold text-slate-800">{k.name}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-2 ltr justify-end">
                          <code className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-mono">{k.key_value}</code>
                          <button
                            onClick={() => copyText(k.key_value, k.id)}
                            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
                            title="کپی"
                          >
                            {copiedId === k.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                      <td className="p-4 text-xs text-slate-500 ltr">{k.ip_whitelist || 'همه IPها'}</td>
                      <td className="p-4">
                        <button
                          onClick={() => toggleKey(k)}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                            k.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {k.is_active ? 'فعال' : 'غیرفعال'}
                        </button>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => deleteKey(k.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* WALLET TAB */}
        {tab === 'wallet' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleTopup} className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <CreditCard className="w-5 h-5 text-indigo-600" />
                <span>افزایش اعتبار کیف پول</span>
              </div>
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100">
                <div className="text-xs text-indigo-600">موجودی فعلی شما</div>
                <div className="text-xl font-extrabold text-indigo-950 mt-1">{formatTomans(dash?.walletBalance ?? user.wallet_balance)}</div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">مبلغ شارژ (تومان)</label>
                <input
                  type="number"
                  min={10000}
                  step={50000}
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm ltr"
                />
                <div className="flex gap-2 mt-2">
                  {[200000, 500000, 1000000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTopupAmount(amt)}
                      className="flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
                    >
                      {formatNum(amt)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">درگاه پرداخت</label>
                <select
                  value={topupGateway}
                  onChange={(e) => setTopupGateway(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="زرین‌پال">درگاه زرین‌پال (شبیه‌سازی دمو)</option>
                  <option value="زیبال">درگاه زیبال (شبیه‌سازی دمو)</option>
                  <option value="پی‌پینگ">درگاه پی‌پینگ (شبیه‌سازی دمو)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={topupLoading}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer"
              >
                {topupLoading ? 'در حال پردازش...' : 'پرداخت و شارژ آنی'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 font-bold text-sm text-slate-800">تاریخچه تراکنش‌های مالی</div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="p-3.5">شرح تراکنش</th>
                      <th className="p-3.5">کد پیگیری</th>
                      <th className="p-3.5">مبلغ</th>
                      <th className="p-3.5">مانده پس از تراکنش</th>
                      <th className="p-3.5">زمان</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="p-3.5 font-medium text-slate-800">{tx.description}</td>
                        <td className="p-3.5 font-mono ltr text-slate-500">{tx.ref_code}</td>
                        <td className={`p-3.5 font-bold ${tx.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {tx.amount >= 0 ? '+' : ''}{formatTomans(tx.amount)}
                        </td>
                        <td className="p-3.5 text-slate-700">{formatTomans(tx.balance_after)}</td>
                        <td className="p-3.5 text-slate-400 ltr">{tx.created_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* LOGS TAB */}
        {tab === 'logs' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-3.5">سرویس</th>
                    <th className="p-3.5">وضعیت HTTP</th>
                    <th className="p-3.5">تاخیر</th>
                    <th className="p-3.5">هزینه کسرشده</th>
                    <th className="p-3.5">IP مشتری</th>
                    <th className="p-3.5">زمان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="p-3.5 font-bold ltr text-indigo-700">{l.service_slug}</td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full font-bold ${l.is_success ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                          {l.status_code}
                        </span>
                      </td>
                      <td className="p-3.5 ltr text-slate-600">{l.latency_ms} ms</td>
                      <td className="p-3.5 font-semibold text-slate-800">{formatTomans(l.billed_amount)}</td>
                      <td className="p-3.5 ltr text-slate-500">{l.client_ip}</td>
                      <td className="p-3.5 ltr text-slate-400">{l.created_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ title, value, sub, color }) {
  const colors = {
    indigo: 'border-indigo-100 bg-indigo-50/40 text-indigo-700',
    emerald: 'border-emerald-100 bg-emerald-50/40 text-emerald-700',
    amber: 'border-amber-100 bg-amber-50/40 text-amber-700',
    slate: 'border-slate-200 bg-white text-slate-800'
  };
  return (
    <div className={`rounded-2xl border p-5 ${colors[color] || colors.slate}`}>
      <div className="text-xs font-medium text-slate-500">{title}</div>
      <div className="text-2xl font-extrabold mt-1.5">{value}</div>
      <div className="text-[11px] text-slate-500 mt-1">{sub}</div>
    </div>
  );
}
