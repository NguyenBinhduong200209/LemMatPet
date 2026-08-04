function confirmWithToast(message, confirmationCode='') {
  confirmationCode=confirmationCode||window.__customerDeleteCode||'';
  window.__customerDeleteCode='';
  return new Promise(resolve => {
    const element = document.createElement('div');
    element.className = 'confirm-toast';
    element.innerHTML = `<div><b>Xác nhận xóa</b><p>${message}</p></div><div class="confirm-toast-actions"><button class="plain" data-confirm="no">Hủy</button><button class="confirm-delete" data-confirm="yes">Xóa</button></div>`;
    document.body.appendChild(element);
    if(confirmationCode){element.querySelector('div').insertAdjacentHTML('beforeend',`<div class="delete-code"><span>Nhập mã xác nhận: <strong>${confirmationCode}</strong></span><input data-confirm-code maxlength="6" autocomplete="off" placeholder="Mã 6 ký tự" /><small data-confirm-error></small></div>`);setTimeout(()=>element.querySelector('[data-confirm-code]').focus(),0);}
    const close = result => { element.classList.add('hide'); setTimeout(() => element.remove(), 180); resolve(result); };
    element.querySelector('[data-confirm="no"]').onclick = () => close(false);
    element.querySelector('[data-confirm="yes"]').onclick = () => {if(confirmationCode){const input=element.querySelector('[data-confirm-code]');if(input.value.trim().toUpperCase()!==confirmationCode){element.querySelector('[data-confirm-error]').textContent='Mã xác nhận chưa đúng.';input.focus();return;}}close(true)};
  });
}

const randomDeleteCode=()=>Array.from({length:6},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-type]');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  const type = button.dataset.deleteType;
  if(type==='customers')window.__customerDeleteCode=randomDeleteCode();
  const labels = { customers: 'khách hàng này và toàn bộ thú cưng/lịch sử liên quan', pets: 'thú cưng này và toàn bộ lịch hẹn/lịch sử liên quan', appointments: 'lịch hẹn này và dữ liệu liên quan' };
  if (!await confirmWithToast(`Bạn có chắc muốn xóa ${labels[type]}? Hành động này không thể khôi phục.`)) return;
  try {
    const response = await fetch(`/api/${type}/${button.dataset.deleteId}`, { method: 'DELETE' });
    if (!response.ok) { const data = await response.json(); throw new Error(data.message); }
    await loadDatabase();
    showToast('Đã xóa dữ liệu.');
  } catch (error) { showToast(error.message || 'Không thể xóa dữ liệu.'); }
});
