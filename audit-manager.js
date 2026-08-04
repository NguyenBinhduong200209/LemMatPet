const actionLabels={create:'Thêm mới',update:'Cập nhật',soft_delete:'Đưa vào thùng rác',restore:'Khôi phục'};
const typeLabels={Customer:'Khách hàng',Pet:'Thú cưng',Appointment:'Lịch hẹn',Service:'Dịch vụ',AppointmentService:'Chi tiết dịch vụ',Payment:'Thanh toán',GroomingRecord:'Hồ sơ chăm sóc'};
const vnDate=value=>new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'});

async function loadAudit(){
  const [deletedResponse,logsResponse]=await Promise.all([fetch('/api/deleted-items'),fetch('/api/audit-logs')]);
  if(!deletedResponse.ok||!logsResponse.ok)return;
  const [deletedItems,logs]=await Promise.all([deletedResponse.json(),logsResponse.json()]);
  $('#deletedItemsTable').innerHTML=deletedItems.length?deletedItems.map(item=>`<tr><td><b>${typeLabels[item.entityType]||item.entityType}: ${item.entityLabel||'—'}</b></td><td>${item.actorName||'—'}</td><td>${vnDate(item.createdAt)}</td><td><small>${vnDate(item.expiresAt)}</small></td><td><button class="secondary restore-button" data-restore-batch="${item.batchId}">Khôi phục</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty-audit">Thùng rác đang trống.</td></tr>';
  $('#auditLogsTable').innerHTML=logs.length?logs.map(log=>`<tr><td><span class="audit-action ${log.action}">${actionLabels[log.action]||log.action}</span></td><td><b>${typeLabels[log.entityType]||log.entityType}</b><small>${log.entityLabel||'—'}</small></td><td>${log.actorName||'—'}</td><td>${vnDate(log.createdAt)}</td></tr>`).join(''):'<tr><td colspan="4" class="empty-audit">Chưa có hoạt động nào.</td></tr>';
  document.querySelectorAll('[data-restore-batch]').forEach(button=>button.onclick=()=>restoreDeleted(button.dataset.restoreBatch));
}
async function restoreDeleted(batchId){
  const accepted=await confirmWithToast('Khôi phục mục này và toàn bộ dữ liệu liên quan?');
  if(!accepted)return;
  try{const response=await fetch(`/api/deleted-items/${batchId}/restore`,{method:'POST'});const data=await response.json();if(!response.ok)throw new Error(data.message);await loadAudit();await loadDatabase();showToast('Đã khôi phục dữ liệu thành công.')}catch(error){showToast(error.message||'Không thể khôi phục dữ liệu.');}
}
$('#auditNav').onclick=()=>{navigateTo('audit');loadAudit()};
