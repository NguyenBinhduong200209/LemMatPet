function setupHistoryPhotoField(){
  if($('#historyPhoto'))return;
  const healthField=$('#historyForm [name="healthConditions"]').closest('.field');
  healthField.insertAdjacentHTML('beforebegin','<div class="field full history-photo-field"><label>Ảnh sau dịch vụ</label><input id="historyPhoto" name="photo" type="file" accept="image/*" /><small>Chọn ảnh JPG, PNG hoặc WEBP (tối đa 2 MB).</small><img id="historyPhotoPreview" alt="Xem trước ảnh sau dịch vụ" hidden /></div>');
  $('#historyPhoto').onchange=event=>{const file=event.target.files[0],preview=$('#historyPhotoPreview');if(!file){preview.hidden=true;return}if(file.size>2*1024*1024){showToast('Ảnh tối đa 2 MB.');event.target.value='';preview.hidden=true;return}const reader=new FileReader();reader.onload=()=>{preview.src=reader.result;preview.hidden=false};reader.readAsDataURL(file)};
}
setupHistoryPhotoField();
function showPetHistory(petId) {
  const pet = db.pets.find(item => item.id === petId);
  if (!pet) return;
  const visits = db.groomRecords.filter(item => item.petId === petId).sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
  $('#petHistoryContent').innerHTML = `<div class="history-title"><div><h2>${pet.name}</h2><p>${pet.breed} · Chủ: ${pet.customer}</p></div><button class="secondary" id="addHistoryButton" type="button">+ Thêm lịch sử</button></div><div class="history-profile"><div><b>Sức khỏe hiện tại</b><span>${pet.healthConditions}</span></div><div><b>Lông hiện tại</b><span>${pet.coatCondition}</span></div><div><b>Hành vi hiện tại</b><span>${pet.behaviorNote}</span></div></div><h3>Lịch sử đến spa</h3><div class="visit-list">${visits.length ? visits.map(visit => `<div class="visit-row"><div class="visit-date">${new Date(visit.visitDate).toLocaleDateString('vi-VN')}</div><div><b>${visit.service}</b><small>Nhân viên: ${visit.staff}</small><div class="history-profile visit-observation"><div><b>Sức khỏe</b><span>${visit.healthConditions}</span></div><div><b>Tình trạng lông</b><span>${visit.coatCondition}</span></div><div><b>Hành vi</b><span>${visit.behaviorNote}</span></div></div></div></div>`).join('') : '<div class="empty-search">Chưa có lịch sử sử dụng dịch vụ.</div>'}</div>`;
  document.querySelectorAll('#petHistoryContent .visit-row').forEach((row,index)=>{if(visits[index]?.photoUrl)row.querySelector(':scope > div:last-child').insertAdjacentHTML('beforeend',`<img class="history-service-photo" src="${visits[index].photoUrl}" alt="Ảnh sau dịch vụ" />`)});
  $('#petHistory').classList.add('show');
  $('#addHistoryButton').onclick = () => openHistoryForm(pet);
}

function openHistoryForm(pet) {
  $('#historyPetId').value = pet.id;
  $('#historyPetName').textContent = `${pet.name} · ${pet.customer}`;
  $('#historyForm').reset();
  $('#historyPhotoPreview').hidden=true;
  compressedHistoryPhoto='';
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
  const file=$('#historyPhoto').files[0];
  if(file&&file.size>2*1024*1024)return showToast('Ảnh tối đa 2 MB.');
  const photoUrl=file?await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)}):'';
  delete form.photo;
  const response = await fetch('/api/grooming-records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, petId: $('#historyPetId').value,photoUrl }) });
  if (!response.ok) return showToast('Không thể lưu lịch sử.');
  await loadDatabase();
  $('#historyFormOverlay').classList.remove('show');
  showPetHistory($('#historyPetId').value);
  showToast('Đã thêm lịch sử dịch vụ.');
};

let compressedHistoryPhoto='';
$('#historyPhoto').closest('.field').querySelector('small').textContent='Ảnh lớn sẽ tự thu nhỏ và nén trước khi lưu.';
const blobToDataUrl=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
async function compressHistoryPhoto(file){
  if(!file.type.startsWith('image/'))throw new Error('Vui lòng chọn một tệp hình ảnh.');
  const source=URL.createObjectURL(file),image=new Image();
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=source});
  const maxSide=1600,scale=Math.min(1,maxSide/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);URL.revokeObjectURL(source);
  let quality=.84,blob;
  do{blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));quality-=.08}while(blob&&blob.size>1700000&&quality>=.44);
  if(!blob||blob.size>1900000)throw new Error('Không thể nén ảnh xuống kích thước phù hợp. Hãy chọn ảnh khác.');
  return blobToDataUrl(blob);
}
$('#historyPhoto').onchange=async event=>{const file=event.target.files[0],preview=$('#historyPhotoPreview');compressedHistoryPhoto='';if(!file){preview.hidden=true;return}try{showToast('Đang tối ưu ảnh...');compressedHistoryPhoto=await compressHistoryPhoto(file);preview.src=compressedHistoryPhoto;preview.hidden=false;showToast('Ảnh đã được tối ưu để lưu.')}catch(error){event.target.value='';preview.hidden=true;showToast(error.message)}};
$('#historyForm').onsubmit=async event=>{event.preventDefault();const form=Object.fromEntries(new FormData(event.target));const file=$('#historyPhoto').files[0];try{const photoUrl=file?(compressedHistoryPhoto||await compressHistoryPhoto(file)):'';delete form.photo;const response=await fetch('/api/grooming-records',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,petId:$('#historyPetId').value,photoUrl})});const data=await response.json();if(!response.ok)throw new Error(data.message);await loadDatabase();$('#historyFormOverlay').classList.remove('show');showPetHistory($('#historyPetId').value);showToast('Đã thêm lịch sử dịch vụ.')}catch(error){showToast(error.message||'Không thể lưu lịch sử.')}};
