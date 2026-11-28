(() => {
  const form = document.querySelector('#overtimeForm');
  if (!form) return;
  const month = document.querySelector('#overtimeMonth');
  const now = new Date();
  month.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  form.elements.workDate.value = now.toISOString().slice(0, 10);
  const duration = mins => `${Math.floor(mins / 60)} giờ ${mins % 60} phút`;
  async function load() {
    const [sessionResponse, staffResponse] = await Promise.all([fetch('/api/auth/me'), fetch('/api/staff-options')]);
    if (!sessionResponse.ok || !staffResponse.ok) return;
    const user = (await sessionResponse.json()).user;
    const staff = await staffResponse.json();
    const select = document.querySelector('#overtimeStaff');
    select.innerHTML = staff.map(item => `<option value="${item.id}">${item.displayName}</option>`).join('');
    if (user.role === 'staff') { select.value = user.id; select.disabled = true; }
    const response = await fetch(`/api/overtime?month=${encodeURIComponent(month.value)}`);
    if (!response.ok) return;
    const rows = await response.json();
    const groups = rows.reduce((map, row) => { const item = map[row.staffId] ||= { name: row.staffName, minutes: 0 }; item.minutes += row.minutes; return map; }, {});
    document.querySelector('#overtimeSummary').innerHTML = Object.values(groups).map(item => `<article class="stat orange"><label>${item.name}</label><strong>${duration(item.minutes)}</strong><small>Tổng thời gian tăng ca trong tháng</small></article>`).join('') || '<p class="muted">Chưa có giờ tăng ca trong tháng này.</p>';
    document.querySelector('#overtimeRows').innerHTML = rows.map(row => `<tr><td>${new Date(row.workDate).toLocaleDateString('vi-VN')}</td><td>${row.staffName}</td><td>${duration(row.minutes)}</td><td>${row.note || '—'}</td></tr>`).join('') || '<tr><td colspan="4">Chưa có dữ liệu.</td></tr>';
  }
  form.addEventListener('submit', async event => { event.preventDefault(); const response = await fetch('/api/overtime', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) }); const result = await response.json(); if (!response.ok) { showToast(result.message || 'Không thể lưu giờ tăng ca.'); return; } month.value = form.elements.workDate.value.slice(0, 7); form.elements.minutes.value = ''; form.elements.note.value = ''; await load(); showToast('Đã ghi nhận giờ tăng ca.'); });
  month.addEventListener('change', load);
  document.querySelector('[data-view="overtime"]').addEventListener('click', load);
  load();
})();
