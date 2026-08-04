const defaultAppointmentSubmit = $('#modalForm').onsubmit;

function openAppointmentEditor(id) {
  const appointment = db.appointments.find(item => item.id === id);
  if (!appointment) return;

  $('#modal').dataset.type = 'appointment-edit';
  $('#modal').dataset.appointmentId = id;
  $('#modalTitle').textContent = `Cập nhật lịch hẹn: ${appointment.pet}`;
  $('#modalFields').innerHTML = `
    <div class="field full">
      <label>Trạng thái</label>
      <select name="status">
        ${Object.entries(statusText).map(([value, label]) => `<option value="${value}" ${appointment.status === value ? 'selected' : ''}>${label}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>Giờ bắt đầu</label><input name="startTime" type="time" value="${appointment.time}" required /></div>
    <div class="field"><label>Giờ kết thúc dự kiến</label><input name="endTime" type="time" value="${appointment.end}" /></div>
    <div class="field full"><label>Sức khỏe sau dịch vụ</label><textarea name="healthConditions" placeholder="Ví dụ: da khỏe, không kích ứng..."></textarea></div>
    <div class="field full"><label>Tình trạng lông sau dịch vụ</label><textarea name="coatCondition" placeholder="Ví dụ: lông mềm, còn rối nhẹ vùng tai..."></textarea></div>
    <div class="field full"><label>Hành vi trong quá trình làm</label><textarea name="behaviorNote" placeholder="Ví dụ: hợp tác tốt, hơi sợ máy sấy..."></textarea></div>`;
  $('#modal').classList.add('show');
}

$('#modalForm').onsubmit = async event => {
  if ($('#modal').dataset.type !== 'appointment-edit') return defaultAppointmentSubmit(event);
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  const response = await fetch(`/api/appointments/${$('#modal').dataset.appointmentId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: form.status, startTime: form.startTime, endTime: form.endTime })
  });
  if (!response.ok) return showToast('Không thể cập nhật lịch hẹn.');
  if (form.status === 'completed') {
    const appointment = db.appointments.find(item => item.id === $('#modal').dataset.appointmentId);
    await fetch('/api/grooming-records', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointmentId: appointment.id, petId: appointment.petId, staffName: appointment.staff, servicesPerformed: appointment.service, healthConditions: form.healthConditions, coatCondition: form.coatCondition, behaviorNote: form.behaviorNote })
    });
  }
  await loadDatabase();
  closeModal();
  showToast('Đã cập nhật lịch hẹn.');
};
