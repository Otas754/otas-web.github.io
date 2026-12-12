(function () {
  'use strict';

  const PIN_KEY = 'otas.admin.pin';
  const loginView = document.getElementById('login-view');
  const dashView = document.getElementById('dash-view');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const pinInput = document.getElementById('pin-input');
  const listEl = document.getElementById('ticket-list');
  const dashError = document.getElementById('dash-error');
  const searchInput = document.getElementById('search-input');
  const divisionFilter = document.getElementById('division-filter');
  const statusFilter = document.getElementById('status-filter');
  const lastUpdated = document.getElementById('last-updated');

  const STATUS_STYLES = {
    'Pending': 'bg-amber-100 text-amber-800',
    'In Progress': 'bg-blue-100 text-blue-800',
    'Completed': 'bg-emerald-100 text-emerald-800'
  };

  let pin = '';
  let all = [];
  let timer = null;

  try { pin = sessionStorage.getItem(PIN_KEY) || ''; } catch (_) { pin = ''; }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function call(path, options) {
    const res = await fetch(path, Object.assign({}, options, {
      headers: Object.assign({ 'X-Admin-Pin': pin, 'Content-Type': 'application/json' }, (options || {}).headers)
    }));
    if (res.status === 401) { const e = new Error('Invalid admin PIN.'); e.code = 401; throw e; }
    if (!res.ok) {
      let msg = 'Request failed.';
      try { msg = (await res.json()).error || msg; } catch (_) { /* ignore */ }
      throw new Error(msg);
    }
    return res;
  }

  function showLogin(msg) {
    clearInterval(timer);
    dashView.classList.add('hidden');
    loginView.classList.remove('hidden');
    loginError.textContent = msg || '';
    loginError.classList.toggle('hidden', !msg);
    pinInput.focus();
  }

  function showError(msg) {
    dashError.textContent = msg || '';
    dashError.classList.toggle('hidden', !msg);
  }

  async function load() {
    try {
      const res = await call('/api/requests');
      all = (await res.json()).requests;
      showError('');
      render();
      lastUpdated.textContent = 'Updated ' + new Date().toLocaleTimeString();
    } catch (err) {
      if (err.code === 401) {
        try { sessionStorage.removeItem(PIN_KEY); } catch (_) { /* ignore */ }
        pin = '';
        showLogin('Session expired. Please sign in again.');
      } else {
        showError(err instanceof TypeError ? 'Cannot reach the server.' : err.message);
      }
    }
  }

  function visible() {
    const q = searchInput.value.trim().toLowerCase();
    return all.filter((r) =>
      (divisionFilter.value === 'all' || r.division === divisionFilter.value) &&
      (statusFilter.value === 'all' || r.status === statusFilter.value) &&
      (!q || [r.ref, r.name, r.contact, r.detail, r.notes].join(' ').toLowerCase().includes(q))
    );
  }

  function render() {
    const count = (s) => all.filter((r) => r.status === s).length;
    document.getElementById('stat-total').textContent = all.length;
    document.getElementById('stat-pending').textContent = count('Pending');
    document.getElementById('stat-progress').textContent = count('In Progress');
    document.getElementById('stat-done').textContent = count('Completed');

    listEl.replaceChildren();
    const rows = visible();
    if (rows.length === 0) {
      listEl.appendChild(el('div', 'bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500',
        all.length ? 'No requests match these filters.' : 'No requests yet. They will appear here when customers submit the form.'));
      return;
    }

    rows.forEach((r) => {
      const card = el('article', 'bg-white rounded-2xl border border-slate-200 p-4 sm:p-5');
      const head = el('div', 'flex flex-wrap items-center gap-2');
      head.appendChild(el('span', 'font-extrabold text-slate-900', r.ref));
      head.appendChild(el('span', 'text-[11px] font-semibold px-2 py-0.5 rounded-md ' + (r.division === 'Laptop Repair' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'), r.division));
      head.appendChild(el('span', 'text-[11px] font-semibold px-2 py-0.5 rounded-md ' + (STATUS_STYLES[r.status] || 'bg-slate-100 text-slate-700'), r.status));
      head.appendChild(el('span', 'ml-auto text-xs text-slate-400', r.created_at));
      card.appendChild(head);

      const who = el('div', 'mt-2 text-sm');
      who.appendChild(el('span', 'font-semibold', r.name));
      who.appendChild(document.createTextNode(' • '));
      const contact = el('a', 'text-blue-700 hover:underline', r.contact);
      contact.href = /@/.test(r.contact) ? 'mailto:' + r.contact : 'tel:' + r.contact.replace(/[^\d+]/g, '');
      who.appendChild(contact);
      card.appendChild(who);

      card.appendChild(el('div', 'mt-1 text-sm text-slate-700', r.detail));
      if (r.notes) card.appendChild(el('pre', 'mt-2 whitespace-pre-wrap font-sans text-xs text-slate-600 bg-slate-50 rounded-xl p-3', r.notes));

      const actions = el('div', 'mt-3 pt-3 border-t border-slate-100 flex items-center gap-2');
      const select = el('select', 'rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold');
      select.setAttribute('aria-label', 'Status for ' + r.ref);
      ['Pending', 'In Progress', 'Completed'].forEach((s) => {
        const o = el('option', '', s); o.value = s; o.selected = s === r.status; select.appendChild(o);
      });
      select.addEventListener('change', async () => {
        try {
          await call('/api/requests/' + encodeURIComponent(r.ref), { method: 'PATCH', body: JSON.stringify({ status: select.value }) });
          r.status = select.value; showError(''); render();
        } catch (err) { showError(err.message); select.value = r.status; }
      });
      actions.appendChild(select);

      const del = el('button', 'ml-auto px-3 py-1.5 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50', 'Delete');
      del.type = 'button';
      del.addEventListener('click', async () => {
        if (!window.confirm('Delete ' + r.ref + ' (' + r.name + ')? This cannot be undone.')) return;
        try {
          await call('/api/requests/' + encodeURIComponent(r.ref), { method: 'DELETE' });
          all = all.filter((x) => x.ref !== r.ref); showError(''); render();
        } catch (err) { showError(err.message); }
      });
      actions.appendChild(del);
      card.appendChild(actions);
      listEl.appendChild(card);
    });
  }

  function start() {
    loginView.classList.add('hidden');
    dashView.classList.remove('hidden');
    load();
    clearInterval(timer);
    timer = setInterval(load, 30000);
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    pin = pinInput.value;
    try {
      await call('/api/requests');
      try { sessionStorage.setItem(PIN_KEY, pin); } catch (_) { /* ignore */ }
      pinInput.value = '';
      start();
    } catch (err) {
      pin = '';
      showLogin(err instanceof TypeError ? 'Cannot reach the server.' : err.message);
    }
  });

  document.getElementById('logout-btn').addEventListener('click', () => {
    try { sessionStorage.removeItem(PIN_KEY); } catch (_) { /* ignore */ }
    pin = ''; all = []; showLogin('');
  });
  document.getElementById('refresh-btn').addEventListener('click', load);
  [searchInput, divisionFilter, statusFilter].forEach((n) => n.addEventListener('input', render));

  document.getElementById('export-btn').addEventListener('click', async () => {
    try {
      const res = await call('/api/requests.csv');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = 'otas-requests.csv';
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (err) { showError(err.message); }
  });

  if (pin) start(); else showLogin('');
})();
