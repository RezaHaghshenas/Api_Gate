import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard, Server, Users, FileSpreadsheet, LogOut,
  Plus, RefreshCw, Power, Wallet, Trash2, Edit3
} from 'lucide-react';
import { apiFetch, formatNum, formatTomans } from '../api';

export default function AdminPanel({ user, onLogout }) {
  const [tab, setTab] = useState('dashboard');
  const [dash, setDash] = useState(null);
  const [services, setServices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Service modal/form
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [svcForm, setSvcForm] = useState({
    slug: '',
    name: '',
    category: 'احراز هویت',
    description: '',
    upstream_url: 'http://127.0.0.1:4000/mock-upstream/shahkar',
    http_method: 'POST',
    upstream_headers: '{}',
    cost_price: 300,
    sell_price: 600,
    rate_limit_per_min: 100,
    sample_request: '{}'
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [d, s, c, l] = await Promise.all([
        apiFetch('/api/admin/dashboard'),
        apiFetch('/api/admin/services'),
        apiFetch('/api/admin/customers'),
        apiFetch('/api/admin/logs')
      ]);
      setDash(d);
      setServices(s.services);
      setCustomers(c.customers);
      setLogs(l.logs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openNewService = () => {
    setEditingId(null);
    setSvcForm({
      slug: '',
      name: '',
      category: 'استعلامی',
      description: '',
      upstream_url: '',
      http_method: 'POST',
      upstream_headers: '{}',
      cost_price: 300,
      sell_price: 600,
      rate_limit_per_min: 100,
      sample_request: '{}'
    });
    setShowServiceForm(true);
  };

  const openEditService = (svc) => {
    setEditingId(svc.id);
    setSvcForm({
      slug: svc.slug,
      name: svc.name,
      category: svc.category,
      description: svc.description,
      upstream_url: svc.upstream_url,
      http_method: svc.http_method,
      upstream_headers: svc.upstream_headers,
      cost_price: svc.cost_price,
      sell_price: svc.sell_price,
      rate_limit_per_min: svc.rate_limit_per_min,
      sample_request: svc.sample_request
    });
    setShowServiceForm(true);
  };

  const saveService = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiFetch(`/api/admin/services/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify(svcForm)
      });
    } else {
      await apiFetch('/api/admin/services', {
        method: 'POST',
        body: JSON.stringify(svcForm)
      });
    }
    setShowServiceForm(false);
    await loadAll();
  };

  const toggleService = async (svc) => {
    await apiFetch(`/api/admin/services/${svc.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_active: !svc.is_active })
    });
    await loadAll();
  };

  const deleteService = async (id) => {
    await apiFetch(`/api/admin/services/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const toggleCustomer = async (id) => {
    await apiFetch(`/api/admin/customers/${id}/toggle`, { method: 'PATCH' });
    await loadAll();
  };

  const adjustWallet = async (cust) => {
    const val = window.prompt(`مبلغ شارژ (مثبت) یا کسر (منفی) به تومان برای ${cust.company || cust.name}:`, '500000');
    if (!val) return;
    const amount = Number(val);
    if (!Number.isFinite(amount) || amount === 0) return;
    await apiFetch(`/api/admin/customers/${cust.id}/wallet`, {
      method: 'POST',
      body: JSON.stringify({ amount, description: 'تعدیل اعتبار توسط مدیر سیستم' })
    });
    await loadAll();
  };

  const navItems = [
    { id: 'dashboard', label: 'داشبورد کلان و سود', icon: LayoutDashboard },
    { id: 'services', label: 'مدیریت سرویس‌ها و بالادستی', icon: Server },
    { id: 'customers', label: 'مدیریت مشتریان', icon: Users },
    { id: 'logs', label: 'لاگ کل سوییچ', icon: FileSpreadsheet }
  ];

  const maxRev = Math.max(1, ...(dash?.daily?.map((d) => d.revenue) || [1]));

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-950 text-white flex flex-col justify-between p-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5 px-2 py-3 border-b border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center font-bold text-lg">S</div>
            <div>
              <div className="font-bold text-sm">مدیریت سوییچ</div>
              <div className="text-[11px] text-emerald-400">پنل ادمین کل</div>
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
                    active ? 'bg-emerald-600 text-white font-semibold' : 'text-slate-300 hover:bg-slate-800'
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
            <div className="text-[11px] text-slate-400">{user.email}</div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-rose-300 hover:bg-rose-950/50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">مانیتورینگ زنده ترافیک، درآمد و سرویس‌دهنده‌های بالادستی</p>
          </div>
          <button
            onClick={loadAll}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </header>

        {/* ADMIN DASHBOARD */}
        {tab === 'dashboard' && dash && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
                <div className="text-xs text-emerald-700 font-medium">سود خالص سوییچ</div>
                <div className="text-2xl font-extrabold text-emerald-900 mt-1.5">{formatTomans(dash.netProfit)}</div>
                <div className="text-[11px] text-emerald-700 mt-1">درآمد: {formatTomans(dash.totalRevenue)}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs text-slate-500 font-medium">هزینه خرید از بالادستی</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5">{formatTomans(dash.totalCost)}</div>
                <div className="text-[11px] text-slate-500 mt-1">پرداختی به سرویس‌دهنده‌ها</div>
              </div>
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
                <div className="text-xs text-indigo-700 font-medium">کل تراکنش‌های سوییچ</div>
                <div className="text-2xl font-extrabold text-indigo-950 mt-1.5">{formatNum(dash.totalCalls)}</div>
                <div className="text-[11px] text-indigo-700 mt-1">میانگین تاخیر: {formatNum(dash.avgLatency)} ms</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs text-slate-500 font-medium">مشتریان و سرویس‌ها</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5">{formatNum(dash.customersCount)} مشتری</div>
                <div className="text-[11px] text-slate-500 mt-1">{formatNum(dash.servicesCount)} سرویس فعال</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="font-bold text-sm text-slate-800 mb-4">درآمد روزانه ۷ روز اخیر</h3>
                <div className="flex items-end gap-3 h-48 pt-4">
                  {dash.daily.map((d) => (
                    <div key={d.day} className="flex-1 flex flex-col items-center gap-2">
                      <div className="text-[10px] font-bold text-emerald-700">{formatNum(d.revenue)}</div>
                      <div className="w-full bg-slate-100 rounded-t-lg h-32 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-emerald-500 rounded-t-lg"
                          style={{ height: `${Math.max(12, Math.round((d.revenue / maxRev) * 100))}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500 ltr">{d.day.slice(5)}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="font-bold text-sm text-slate-800 mb-4">پرسودترین سرویس‌ها</h3>
                <div className="space-y-3">
                  {dash.topServices.map((s) => (
                    <div key={s.slug} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                      <div>
                        <div className="text-xs font-bold text-slate-800 ltr">{s.slug}</div>
                        <div className="text-[11px] text-slate-500">{formatNum(s.calls)} درخواست</div>
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-bold text-emerald-700">+{formatTomans(s.profit)}</div>
                        <div className="text-[10px] text-slate-400">فروش: {formatNum(s.revenue)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SERVICES MANAGER */}
        {tab === 'services' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                onClick={openNewService}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>تعریف سرویس و اتصال بالادستی جدید</span>
              </button>
            </div>

            {showServiceForm && (
              <form onSubmit={saveService} className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4 shadow-sm">
                <div className="font-bold text-sm text-slate-900">
                  {editingId ? 'ویرایش سرویس' : 'افزودن سرویس جدید به سوییچ (بدون نیاز به کدنویسی)'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">اسلاگ مسیر (انگلیسی)</label>
                    <input
                      type="text"
                      required
                      disabled={Boolean(editingId)}
                      value={svcForm.slug}
                      onChange={(e) => setSvcForm({ ...svcForm, slug: e.target.value })}
                      placeholder="plate-info"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs ltr disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">نام فارسی سرویس</label>
                    <input
                      type="text"
                      required
                      value={svcForm.name}
                      onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
                      placeholder="استعلام پلاک خودرو"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">دسته‌بندی</label>
                    <input
                      type="text"
                      value={svcForm.category}
                      onChange={(e) => setSvcForm({ ...svcForm, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1">آدرس سرویس‌دهنده بالادستی (Upstream URL)</label>
                    <input
                      type="url"
                      required
                      value={svcForm.upstream_url}
                      onChange={(e) => setSvcForm({ ...svcForm, upstream_url: e.target.value })}
                      placeholder="https://provider.gov.ir/api/v1/..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">متد HTTP</label>
                    <select
                      value={svcForm.http_method}
                      onChange={(e) => setSvcForm({ ...svcForm, http_method: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs ltr"
                    >
                      <option value="POST">POST</option>
                      <option value="GET">GET</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">قیمت خرید از بالادستی (تومان)</label>
                    <input
                      type="number"
                      value={svcForm.cost_price}
                      onChange={(e) => setSvcForm({ ...svcForm, cost_price: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">قیمت فروش به مشتری (تومان)</label>
                    <input
                      type="number"
                      value={svcForm.sell_price}
                      onChange={(e) => setSvcForm({ ...svcForm, sell_price: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">محدودیت نرخ (درخواست/دقیقه)</label>
                    <input
                      type="number"
                      value={svcForm.rate_limit_per_min}
                      onChange={(e) => setSvcForm({ ...svcForm, rate_limit_per_min: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs ltr"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold mb-1">توضیحات</label>
                    <input
                      type="text"
                      value={svcForm.description}
                      onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button type="button" onClick={() => setShowServiceForm(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold cursor-pointer">
                    انصراف
                  </button>
                  <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">
                    ذخیره سرویس
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-3.5">سرویس</th>
                    <th className="p-3.5">مسیر سوییچ</th>
                    <th className="p-3.5">آدرس بالادستی</th>
                    <th className="p-3.5">خرید / فروش</th>
                    <th className="p-3.5">سود واحد</th>
                    <th className="p-3.5">وضعیت</th>
                    <th className="p-3.5">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {services.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/50">
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="text-[11px] text-slate-400">{s.category}</div>
                      </td>
                      <td className="p-3.5 ltr font-mono text-indigo-700">/gateway/v1/{s.slug}</td>
                      <td className="p-3.5 ltr font-mono text-slate-500 max-w-[220px] truncate">{s.upstream_url}</td>
                      <td className="p-3.5">
                        <span className="text-slate-500">{formatNum(s.cost_price)}</span>
                        {' / '}
                        <span className="font-bold text-slate-900">{formatTomans(s.sell_price)}</span>
                      </td>
                      <td className="p-3.5 font-bold text-emerald-700">+{formatTomans(s.sell_price - s.cost_price)}</td>
                      <td className="p-3.5">
                        <button
                          onClick={() => toggleService(s)}
                          className={`px-2.5 py-1 rounded-full font-bold cursor-pointer ${s.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                        >
                          {s.is_active ? 'فعال' : 'غیرفعال'}
                        </button>
                      </td>
                      <td className="p-3.5 flex items-center gap-1.5">
                        <button onClick={() => openEditService(s)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer" title="ویرایش">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={() => deleteService(s.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500 cursor-pointer" title="حذف">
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

        {/* CUSTOMERS MANAGER */}
        {tab === 'customers' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="p-4">نام / شرکت</th>
                  <th className="p-4">ایمیل</th>
                  <th className="p-4">موجودی کیف پول</th>
                  <th className="p-4">تعداد فراخوانی</th>
                  <th className="p-4">کل مصرف</th>
                  <th className="p-4">وضعیت</th>
                  <th className="p-4">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/50">
                    <td className="p-4">
                      <div className="font-bold text-slate-900">{c.company || c.name}</div>
                      <div className="text-[11px] text-slate-400">{c.name}</div>
                    </td>
                    <td className="p-4 ltr text-slate-600">{c.email}</td>
                    <td className="p-4 font-bold text-emerald-700">{formatTomans(c.wallet_balance)}</td>
                    <td className="p-4">{formatNum(c.total_calls)}</td>
                    <td className="p-4">{formatTomans(c.total_spent)}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full font-bold ${c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {c.is_active ? 'فعال' : 'مسدود'}
                      </span>
                    </td>
                    <td className="p-4 flex items-center gap-2">
                      <button
                        onClick={() => adjustWallet(c)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>تعدیل کیف پول</span>
                      </button>
                      <button
                        onClick={() => toggleCustomer(c.id)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title="تغییر وضعیت"
                      >
                        <Power className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* GLOBAL LOGS */}
        {tab === 'logs' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="p-3.5">مشتری</th>
                  <th className="p-3.5">سرویس</th>
                  <th className="p-3.5">کد وضعیت</th>
                  <th className="p-3.5">تاخیر</th>
                  <th className="p-3.5">فروش</th>
                  <th className="p-3.5">سود</th>
                  <th className="p-3.5">زمان</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3.5 font-semibold text-slate-800">{l.user_company || l.user_name}</td>
                    <td className="p-3.5 ltr font-mono text-indigo-700">{l.service_slug}</td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded-full font-bold ${l.is_success ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {l.status_code}
                      </span>
                    </td>
                    <td className="p-3.5 ltr">{l.latency_ms} ms</td>
                    <td className="p-3.5">{formatTomans(l.billed_amount)}</td>
                    <td className="p-3.5 font-bold text-emerald-700">+{formatTomans(l.profit_amount)}</td>
                    <td className="p-3.5 ltr text-slate-400">{l.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
