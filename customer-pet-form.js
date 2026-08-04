const previousCustomerFormSubmit = $('#modalForm').onsubmit;

function openCustomerCreateForm() {
  $('#modal').dataset.type = 'customer-create-plus';
  $('#modalTitle').textContent = 'Thêm khách hàng';
  $('#modalFields').innerHTML = `<div class="field"><label>Họ và tên</label><input name="fullName" required /></div><div class="field"><label>Số điện thoại</label><input name="phone" required /></div><div class="field full"><label>Email</label><input name="email" type="email" /></div><div class="field full"><label>Ghi chú</label><textarea name="customerNote"></textarea></div><div class="customer-pet-form-title">Thêm thú cưng cùng lúc (nếu có)</div><div class="field"><label>Tên thú cưng</label><input name="petName" placeholder="Để trống nếu chưa có thú cưng" /></div><div class="field"><label>Giống</label><input name="petBreed" placeholder="Ví dụ: Poodle" /></div><div class="field"><label>Cân nặng (kg)</label><input name="petWeight" type="number" min="0" step="0.1" /></div><div class="field"><label>Hành vi / lưu ý</label><input name="petBehavior" placeholder="Ví dụ: sợ máy sấy" /></div>`;
  $('#modal').classList.add('show');
}

$('#addCustomer').onclick = openCustomerCreateForm;
$('#modalForm').onsubmit = async event => {
  if ($('#modal').dataset.type !== 'customer-create-plus') return previousCustomerFormSubmit(event);
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  const customerResponse = await fetch('/api/customers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: form.fullName, phone: form.phone, email: form.email, customerNote: form.customerNote }) });
  if (!customerResponse.ok) return showToast('Không thể tạo khách hàng.');
  const customer = await customerResponse.json();
  if (form.petName?.trim()) await fetch('/api/pets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerId: customer._id, petName: form.petName, breed: form.petBreed, weight: form.petWeight, behaviorNote: form.petBehavior }) });
  await loadDatabase();
  closeModal();
  showToast('Đã thêm khách hàng và thú cưng.');
};
