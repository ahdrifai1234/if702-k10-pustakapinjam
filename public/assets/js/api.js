const API_BASE = '/api';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRupiah(num) {
  return 'Rp' + Number(num || 0).toLocaleString('id-ID');
}

function formatDate(val) {
  if (!val) return '-';
  return String(val).slice(0, 10);
}

function statusBadge(status) {
  const map = {
    pending: ['badge-warn', 'Pending'],
    dipinjam: ['badge-info', 'Dipinjam'],
    dikembalikan: ['badge-ok', 'Dikembalikan'],
    ditolak: ['badge-danger', 'Ditolak'],
    belum_lunas: ['badge-danger', 'Belum Lunas'],
    lunas: ['badge-ok', 'Lunas'],
  };
  const [cls, label] = map[status] || ['badge-muted', status || '-'];
  return `<span class="badge ${cls}">${esc(label)}</span>`;
}

let toastTimer;
function showToast(message, type = 'ok') {
  let el = document.getElementById('app-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'app-toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3600);
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers,
  });
  const json = await res.json().catch(() => ({ success: false, message: 'Respons server tidak valid' }));
  if (!res.ok || json.success === false) {
    const err = new Error(json.message || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

async function getCurrentUser() {
  try {
    const res = await apiFetch('/auth/me');
    return res.data;
  } catch {
    return null;
  }
}

async function requirePageRole(allowedRoles) {
  const user = await getCurrentUser();
  if (!user) {
    window.location.href = '/?login=1';
    return null;
  }
  if (!allowedRoles.includes(user.role)) {
    showToast('Anda tidak memiliki akses ke halaman ini', 'error');
    setTimeout(() => { window.location.href = '/'; }, 1000);
    return null;
  }
  return user;
}

async function logoutUser() {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } finally {
    window.location.href = '/';
  }
}

function setupTabs(root = document) {
  const buttons = root.querySelectorAll('.tab-btn');
  const panels = root.querySelectorAll('.tab-panel');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      buttons.forEach((b) => b.classList.toggle('active', b === btn));
      panels.forEach((p) => p.classList.toggle('active', p.id === target));
    });
  });
}

function roleHomeUrl(role) {
  if (role === 'admin') return '/admin/';
  if (role === 'petugas') return '/petugas/';
  return '/peminjam/';
}

window.PP = {
  esc, formatRupiah, formatDate, statusBadge, showToast,
  apiFetch, getCurrentUser, requirePageRole, logoutUser, setupTabs, roleHomeUrl,
};
