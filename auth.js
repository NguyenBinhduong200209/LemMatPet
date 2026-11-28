localStorage.removeItem('lem-mat-token');
localStorage.removeItem('lem-mat-user');
const loginOverlay = $('#loginOverlay');

async function loadSession() {
  try {
    const response = await fetch('/api/auth/me');
    const data = await response.json();
    if (!response.ok) throw new Error();
    loginOverlay.classList.add('hidden');
    $('#currentUserName').textContent = data.user.displayName;
    $('#currentUserRole').textContent = data.user.role === 'admin' ? 'Admin' : data.user.role === 'manager' ? 'Quản lý' : 'Nhân viên';
    if (data.user.role === 'admin') { $('#employeesNav').style.display = 'flex'; $('#auditNav').style.display = 'flex'; document.body.classList.add('is-admin'); }
    const adminView = location.hash.slice(1);
    if (['employees', 'audit'].includes(adminView)) {
      if (data.user.role === 'admin') document.querySelector(`[data-view="${adminView}"]`).click();
      else navigateTo('dashboard');
    }
  } catch { loginOverlay.classList.remove('hidden'); }
}

$('#loginForm').onsubmit = async event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  const error = $('#loginError');
  error.textContent = '';
  try {
    const response = await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(form) });
    if (!response.ok) { const data = await response.json(); throw new Error(data.message || 'Không thể đăng nhập.'); }
    location.reload();
  } catch (errorMessage) { error.textContent = errorMessage.message; }
};

$('#passwordToggle').onclick = () => { const input = $('#loginPassword'); const hidden = input.type === 'password'; input.type = hidden ? 'text' : 'password'; $('#passwordToggle').textContent = hidden ? '◌' : '◉'; $('#passwordToggle').setAttribute('aria-label', hidden ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'); };

$('#logoutButton').onclick = async () => { await fetch('/api/auth/logout',{method:'POST'}); location.reload(); };
loadSession();
