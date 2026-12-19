export const formatTomans = (num) => {
  const n = Number(num || 0);
  return `${n.toLocaleString('fa-IR')} تومان`;
};

export const formatNum = (num) => Number(num || 0).toLocaleString('fa-IR');

export async function apiFetch(url, options = {}) {
  const token = localStorage.getItem('apigate_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data;
}
