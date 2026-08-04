function showPetHistory(petId) {
  const pet = db.pets.find(item => item.id === petId);
  if (!pet) return;
  const visits = db.groomRecords.filter(item => item.petId === petId).sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
  $('#petHistoryContent').innerHTML = `<div class="history-title"><div><h2>${pet.name}</h2><p>${pet.breed} · Chủ: ${pet.customer}</p></div><button class="secondary" id="addHistoryButton" type="button">+ Thêm lịch sử</button></div><div class="history-profile"><div><b>Sức khỏe hiện tại</b><span>${pet.healthConditions}</span></div><div><b>Lông hiện tại</b><span>${pet.coatCondition}</span></div><div><b>Hành vi hiện tại</b><span>${pet.behaviorNote}</span></div></div><h3>Lịch sử đến spa</h3><div class="visit-list">${visits.length ? visits.map(visit => `<div class="visit-row"><div class="visit-date">${new Date(visit.visitDate).toLocaleDateString('vi-VN')}</div><div><b>${visit.service}</b><small>Nhân viên: ${visit.staff}</small><div class="history-profile visit-observation"><div><b>Sức khỏe</b><span>${visit.healthConditions}</span></div><div><b>Tình trạng lông</b><span>${visit.coatCondition}</span></div><div><b>Hành vi</b><span>${visit.behaviorNote}</span></div></div></div></div>`).join('') : '<div class="empty-search">Chưa có lịch sử sử dụng dịch vụ.</div>'}</div>`;
  $('#petHistory').classList.add('show');
  $('#addHistoryButton').onclick = () => openHistoryForm(pet);
}

function openHistoryForm(pet) {
  $('#historyPetId').value = pet.id;
  $('#historyPetName').textContent = `${pet.name} · ${pet.customer}`;
  $('#historyForm').reset();
  $('#historyPetId').value = pet.id;
  $('#historyFormOverlay').classList.add('show');
}

document.addEventListener('click', event => {
  if (event.target.closest('.delete-button')) return;
  const card = event.target.closest('[data-pet-history]');
  if (card) showPetHistory(card.dataset.petHistory);
});
$('#closePetHistory').onclick = () => $('#petHistory').classList.remove('show');
$('#petHistory').onclick = event => { if (event.target === $('#petHistory')) $('#petHistory').classList.remove('show'); };
$('#closeHistoryForm').onclick = () => $('#historyFormOverlay').classList.remove('show');
$('#cancelHistoryForm').onclick = () => $('#historyFormOverlay').classList.remove('show');
$('#historyFormOverlay').onclick = event => { if (event.target === $('#historyFormOverlay')) $('#historyFormOverlay').classList.remove('show'); };
$('#historyForm').onsubmit = async event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  const response = await fetch('/api/grooming-records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, petId: $('#historyPetId').value }) });
  if (!response.ok) return showToast('Không thể lưu lịch sử.');
  await loadDatabase();
  $('#historyFormOverlay').classList.remove('show');
  showPetHistory($('#historyPetId').value);
  showToast('Đã thêm lịch sử dịch vụ.');
};
