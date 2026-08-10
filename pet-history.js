const PHOTO_GROUP_LIMIT=4,PHOTO_TOTAL_LIMIT=6;let selectedBeforePhotos=[],selectedAfterPhotos=[];

// Ba ghi chú này được phép để trống khi tạo lịch sử và có thể bổ sung sau.
['healthConditions','coatCondition','behaviorNote'].forEach(name=>{
  const field=$(`#historyForm [name="${name}"]`);
  if(field) field.required=false;
});

async function loadHistoryStaffOptions(){
  const current=$('#historyForm [name="staffName"]');
  if(!current)return;
  try{
    const response=await fetch('/api/staff-options');
    if(!response.ok)throw new Error();
    const staff=await response.json();
    const select=document.createElement('select');
    select.name='staffName';
    select.required=true;
    select.innerHTML=`<option value="" selected disabled>Chọn nhân viên thực hiện</option>${staff.map(user=>`<option value="${user.displayName}">${user.displayName}${user.role==='manager'?' (Quản lý)':''}</option>`).join('')}`;
    current.replaceWith(select);
  }catch{
    current.outerHTML='<select name="staffName" required><option value="" selected disabled>Chưa tải được danh sách nhân viên</option></select>';
    showToast('Không thể tải danh sách nhân viên.');
  }
}
const blobToDataUrl=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
async function compressHistoryPhoto(file){if(!file.type.startsWith('image/'))throw new Error('Vui lòng chỉ chọn tệp hình ảnh.');const source=URL.createObjectURL(file),image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=source});const scale=Math.min(1,1400/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);URL.revokeObjectURL(source);let quality=.82,blob;do{blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));quality-=.08}while(blob&&blob.size>850000&&quality>=.42);if(!blob||blob.size>950000)throw new Error(`Không thể tối ưu ảnh “${file.name}”. Hãy chọn ảnh khác.`);return blobToDataUrl(blob)}
function photoGallery(title,photos,emptyText){return `<section class="photo-section"><h4>${title}</h4>${photos.length?`<div class="photo-gallery">${photos.map((photo,index)=>`<button type="button" class="photo-thumbnail" title="Phóng to ảnh ${index+1}"><img src="${photo}" alt="${title} ${index+1}" /></button>`).join('')}</div>`:`<p class="photo-empty">${emptyText}</p>`}</section>`}
function openPhotoViewer(source,alt){const image=$('#photoViewerImage');image.src=source;image.alt=alt;$('#photoViewer').classList.add('show')}
function showPetHistory(petId){const pet=db.pets.find(item=>item.id===petId);if(!pet)return;const visits=db.groomRecords.filter(item=>item.petId===petId).sort((a,b)=>new Date(b.visitDate)-new Date(a.visitDate));$('#petHistoryContent').innerHTML=`<div class="history-title"><div><h2>${pet.name}</h2><p>${pet.breed} · Chủ: ${pet.customer}</p></div><button class="secondary" id="addHistoryButton" type="button">+ Thêm lịch sử</button></div><div class="history-profile"><div><b>Sức khỏe hiện tại</b><span>${pet.healthConditions}</span></div><div><b>Lông hiện tại</b><span>${pet.coatCondition}</span></div><div><b>Hành vi hiện tại</b><span>${pet.behaviorNote}</span></div></div><h3>Lịch sử đến spa</h3><div class="visit-list">${visits.length?visits.map(visit=>{const before=visit.beforePhotos||[],after=visit.afterPhotos?.length?visit.afterPhotos:(visit.photoUrl?[visit.photoUrl]:[]);return `<div class="visit-row"><div class="visit-date">${new Date(visit.visitDate).toLocaleDateString('vi-VN')}</div><div><b>${visit.service}</b><small>Nhân viên: ${visit.staff}</small><div class="history-profile visit-observation"><div><b>Sức khỏe</b><span>${visit.healthConditions}</span></div><div><b>Tình trạng lông</b><span>${visit.coatCondition}</span></div><div><b>Hành vi</b><span>${visit.behaviorNote}</span></div></div><div class="before-after-gallery">${photoGallery('Ảnh trước khi khám / cắt tỉa',before,'Chưa có ảnh trước dịch vụ.')}${photoGallery('Ảnh sau khi tắm / cắt tỉa',after,'Chưa có ảnh sau dịch vụ.')}</div></div></div>`}).join(''):'<div class="empty-search">Chưa có lịch sử sử dụng dịch vụ.</div>'}</div>`;$('#petHistory').classList.add('show');$('#addHistoryButton').onclick=()=>openHistoryForm(pet)}
function renderSelectedPhotos(group){const photos=group==='before'?selectedBeforePhotos:selectedAfterPhotos;$(`#history${group==='before'?'Before':'After'}Preview`).innerHTML=photos.map((photo,index)=>`<div class="upload-preview"><img src="${photo}" alt="Ảnh đã chọn ${index+1}" /><button type="button" data-remove-photo="${group}" data-photo-index="${index}" aria-label="Xóa ảnh">×</button></div>`).join('');document.querySelectorAll('[data-remove-photo]').forEach(button=>button.onclick=()=>{const target=button.dataset.removePhoto==='before'?selectedBeforePhotos:selectedAfterPhotos;target.splice(Number(button.dataset.photoIndex),1);renderSelectedPhotos(button.dataset.removePhoto)})}
async function addSelectedPhotos(group,files){const target=group==='before'?selectedBeforePhotos:selectedAfterPhotos,other=group==='before'?selectedAfterPhotos:selectedBeforePhotos,accepted=[...files].slice(0,Math.min(PHOTO_GROUP_LIMIT-target.length,PHOTO_TOTAL_LIMIT-target.length-other.length));if(accepted.length<files.length)showToast(`Tối đa ${PHOTO_GROUP_LIMIT} ảnh mỗi phần và ${PHOTO_TOTAL_LIMIT} ảnh cho một lần dịch vụ.`);try{showToast('Đang tối ưu ảnh...');target.push(...await Promise.all(accepted.map(compressHistoryPhoto)));renderSelectedPhotos(group)}catch(error){showToast(error.message)}}
async function openHistoryForm(pet){$('#historyPetId').value=pet.id;$('#historyPetName').textContent=`${pet.name} · ${pet.customer}`;await loadHistoryStaffOptions();$('#historyForm').reset();selectedBeforePhotos=[];selectedAfterPhotos=[];renderSelectedPhotos('before');renderSelectedPhotos('after');$('#historyFormOverlay').classList.add('show')}
$('#historyBeforePhotos').onchange=event=>{addSelectedPhotos('before',event.target.files);event.target.value=''};$('#historyAfterPhotos').onchange=event=>{addSelectedPhotos('after',event.target.files);event.target.value=''};
document.addEventListener('click',event=>{const thumbnail=event.target.closest('.photo-thumbnail');if(thumbnail){const image=thumbnail.querySelector('img');openPhotoViewer(image.src,image.alt);return}if(event.target.closest('.delete-button'))return;const card=event.target.closest('[data-pet-history]');if(card)showPetHistory(card.dataset.petHistory)});$('#closePetHistory').onclick=()=>$('#petHistory').classList.remove('show');$('#petHistory').onclick=event=>{if(event.target===$('#petHistory'))$('#petHistory').classList.remove('show')};$('#closeHistoryForm').onclick=()=>$('#historyFormOverlay').classList.remove('show');$('#cancelHistoryForm').onclick=()=>$('#historyFormOverlay').classList.remove('show');$('#historyFormOverlay').onclick=event=>{if(event.target===$('#historyFormOverlay'))$('#historyFormOverlay').classList.remove('show')};$('#closePhotoViewer').onclick=()=>$('#photoViewer').classList.remove('show');$('#photoViewer').onclick=event=>{if(event.target===$('#photoViewer'))$('#photoViewer').classList.remove('show')};document.addEventListener('keydown',event=>{if(event.key==='Escape')$('#photoViewer').classList.remove('show')});
$('#historyForm').onsubmit=async event=>{event.preventDefault();const form=Object.fromEntries(new FormData(event.target));try{const response=await fetch('/api/grooming-records',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,petId:$('#historyPetId').value,beforePhotos:selectedBeforePhotos,afterPhotos:selectedAfterPhotos})}),data=await response.json();if(!response.ok)throw new Error(data.message);await loadDatabase();$('#historyFormOverlay').classList.remove('show');showPetHistory($('#historyPetId').value);showToast('Đã thêm lịch sử và ảnh trước/sau dịch vụ.')}catch(error){showToast(error.message||'Không thể lưu lịch sử.')}};

// Cho phép chỉnh sửa lại mỗi lần chăm sóc, kể cả ghi chú và ảnh đã lưu.
const originalShowPetHistory=showPetHistory;
showPetHistory=function(petId){
  originalShowPetHistory(petId);
  const visits=db.groomRecords.filter(item=>item.petId===petId).sort((a,b)=>new Date(b.visitDate)-new Date(a.visitDate));
  document.querySelectorAll('#petHistoryContent .visit-row').forEach((row,index)=>{
    const record=visits[index],details=row.querySelector(':scope > div:last-child');
    if(!record||!details||details.querySelector('.edit-history-record'))return;
    details.insertAdjacentHTML('afterbegin',`<button type="button" class="plain edit-history-record" data-history-record-id="${record.id}">Sửa lịch sử</button>`);
  });
};

async function openHistoryEditor(recordId){
  const record=db.groomRecords.find(item=>item.id===recordId),pet=record&&db.pets.find(item=>item.id===record.petId);
  if(!record||!pet)return showToast('Không tìm thấy lịch sử dịch vụ.');
  const form=$('#historyForm');
  form.reset();
  selectedBeforePhotos=[...(record.beforePhotos||[])];
  selectedAfterPhotos=[...(record.afterPhotos?.length?record.afterPhotos:(record.photoUrl?[record.photoUrl]:[]))];
  renderSelectedPhotos('before');renderSelectedPhotos('after');
  $('#historyPetId').value=pet.id;
  $('#historyPetName').textContent=`Chỉnh sửa lịch sử: ${pet.name} · ${pet.customer}`;
  await loadHistoryStaffOptions();
  form.elements.serviceDate.value=record.visitDate?new Date(record.visitDate).toISOString().slice(0,10):'';
  form.elements.staffName.value=record.staff||'';
  form.elements.servicesPerformed.value=record.service||'';
  form.elements.healthConditions.value=record.healthConditions==='Chưa cập nhật'?'':record.healthConditions||'';
  form.elements.coatCondition.value=record.coatCondition==='Chưa cập nhật'?'':record.coatCondition||'';
  form.elements.behaviorNote.value=record.behaviorNote==='Chưa cập nhật'?'':record.behaviorNote||'';
  form.dataset.recordId=record.id;
  $('#historyFormOverlay').classList.add('show');
}

openHistoryForm=async function(pet){
  const form=$('#historyForm');form.reset();form.dataset.recordId='';
  selectedBeforePhotos=[];selectedAfterPhotos=[];renderSelectedPhotos('before');renderSelectedPhotos('after');
  $('#historyPetId').value=pet.id;$('#historyPetName').textContent=`${pet.name} · ${pet.customer}`;
  await loadHistoryStaffOptions();
  $('#historyFormOverlay').classList.add('show');
};

document.addEventListener('click',event=>{
  const button=event.target.closest('.edit-history-record');
  if(button){event.stopPropagation();openHistoryEditor(button.dataset.historyRecordId);}
});

$('#historyForm').onsubmit=async event=>{
  event.preventDefault();
  const form=Object.fromEntries(new FormData(event.target)),recordId=$('#historyForm').dataset.recordId;
  try{
    const response=await fetch(recordId?`/api/grooming-records/${recordId}`:'/api/grooming-records',{method:recordId?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,petId:$('#historyPetId').value,beforePhotos:selectedBeforePhotos,afterPhotos:selectedAfterPhotos})});
    const data=await response.json();if(!response.ok)throw new Error(data.message);
    await loadDatabase();$('#historyFormOverlay').classList.remove('show');showPetHistory($('#historyPetId').value);
    showToast(recordId?'Đã cập nhật lịch sử dịch vụ.':'Đã thêm lịch sử và ảnh trước/sau dịch vụ.');
  }catch(error){showToast(error.message||'Không thể lưu lịch sử.');}
};
