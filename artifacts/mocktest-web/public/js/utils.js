const API_BASE = '/api';

async function api(method, path, data) {
  const opts = {
    method,
    credentials: 'include',
    headers: {},
  };
  if (data && !(data instanceof FormData)) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(data);
  } else if (data instanceof FormData) {
    opts.body = data;
  }
  const res = await fetch(API_BASE + path, opts);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || 'Request failed'), { status: res.status, data: json });
  return json;
}

async function getMe() {
  try { return await api('GET', '/auth/me'); } catch { return null; }
}

async function logout() {
  await api('POST', '/auth/logout').catch(() => {});
  window.location.href = '/';
}

function requireAuth(role) {
  return getMe().then(user => {
    if (!user) { window.location.href = '/'; return null; }
    if (role && user.role !== role) {
      window.location.href = user.role === 'admin' ? '/admin' : '/student';
      return null;
    }
    return user;
  });
}

function showAlert(el, msg, type = 'error') {
  el.className = `alert alert-${type}`;
  el.textContent = msg;
  el.classList.remove('hidden');
}

function hideAlert(el) { el.classList.add('hidden'); }

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString();
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}

function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function renderHeader(user, activePage) {
  const isAdmin = user.role === 'admin';
  const navItems = isAdmin
    ? [
        { href: '/admin', label: 'Tests' },
        { href: '/admin-settings', label: 'Settings' },
      ]
    : [
        { href: '/student', label: 'Dashboard' },
      ];

  return `
    <header class="header">
      <span class="header-brand">Mock<span>Test</span></span>
      <nav class="header-nav">
        ${navItems.map(n => `<a href="${n.href}" class="btn btn-sm ${activePage === n.href ? 'btn-primary' : 'btn-secondary'}">${n.label}</a>`).join('')}
        <span class="header-user">${escapeHtml(user.username)}</span>
        <button onclick="logout()" class="btn btn-sm btn-secondary">Logout</button>
      </nav>
    </header>
  `;
}

function subjectBadge(subject) {
  const colors = { Physics: 'blue', Chemistry: 'green', Mathematics: 'yellow', Biology: 'red' };
  return `<span class="badge badge-${colors[subject] || 'gray'}">${subject || '—'}</span>`;
}
