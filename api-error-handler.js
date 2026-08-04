const originalFetch = window.fetch.bind(window);
window.fetch = async (...args) => {
  const response = await originalFetch(...args);
  const url = String(args[0] || '');
  if (!response.ok && url.startsWith('/api/')) {
    let message = 'Không thể lưu dữ liệu. Vui lòng thử lại.';
    try { message = (await response.clone().json()).message || message; } catch { /* keep default */ }
    throw new Error(message);
  }
  return response;
};
window.addEventListener('unhandledrejection', event => {
  if (event.reason instanceof Error) {
    event.preventDefault();
    if (typeof showToast === 'function') showToast(event.reason.message);
  }
});
