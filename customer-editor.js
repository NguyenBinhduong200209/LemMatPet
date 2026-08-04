const defaultCustomerSubmit = $('#modalForm').onsubmit;

function openCustomerEditor(id) {
  const customer = db.customers.find(item => item.id === id);
  if (!customer) return;
  $('#modal').dataset.type = 'customer-edit';
  $('#modal').dataset.customerId = id;
  $('#modalTitle').textContent = `Chỉnh sửa: ${customer.name}`;
  $('#modalFields').innerHTML = `<div class="field"><label>Họ và tên</label><input name="fullName" value="${customer.name}" required /></div><div class="field"><label>Số điện thoại</label><input name="phone" value="${customer.phone}" required /></div><div class="field full"><label>Email</label><input name="email" type="email" /></div><div class="field full"><label>Địa chỉ</label><input name="address" /></div><div class="field full"><label>Ghi chú</label><textarea name="customerNote"></textarea></div><div class="customer-pet-form-title">Thêm thú cưng mới cho khách hàng (nếu có)</div><div class="field"><label>Tên thú cưng</label><input name="petName" placeholder="Để trống nếu không thêm" /></div><div class="field"><label>Giống</label><input name="petBreed" placeholder="Ví dụ: Poodle" /></div><div class="field"><label>Cân nặng (kg)</label><input name="petWeight" type="number" min="0" step="0.1" /></div><div class="field"><label>Hành vi / lưu ý</label><input name="petBehavior" placeholder="Ví dụ: sợ máy sấy" /></div>`;
  $('#modal').classList.add('show');
}

$('#modalForm').onsubmit = async event => {
  if ($('#modal').dataset.type !== 'customer-edit') return defaultCustomerSubmit(event);
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  const response = await fetch(`/api/customers/${$('#modal').dataset.customerId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
  if (!response.ok) return showToast('Không thể cập nhật khách hàng.');
  if (form.petName?.trim()) await fetch('/api/pets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerId: $('#modal').dataset.customerId, petName: form.petName, breed: form.petBreed, weight: form.petWeight, behaviorNote: form.petBehavior }) });
  await loadDatabase();
  closeModal();
  showToast('Đã cập nhật thông tin khách hàng.');
};
