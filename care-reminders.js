const careRules=[{key:'bath',label:'Tắm & vệ sinh',days:15,match:/(tắm|vệ sinh)/i},{key:'groom',label:'Cắt tỉa lông',days:30,match:/(cắt tỉa|cạo lông|grooming)/i}];
routeTitles['care-reminders']='Chăm sóc định kỳ';
const MAX_REMINDER_OVERDUE_DAYS=30;
let careReminderPage=1;
let reminderLogs=new Map();
let careReminderFilter='all',careReminderSearch='';
$('#care-reminders').appendChild($('#careReminderPager'));
const localDateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const reminderKey=(petId,type,dueDate)=>`${petId}|${type}|${dueDate}`;
async function loadReminderLogs(){try{const response=await fetch('/api/reminder-logs');if(!response.ok)return;const logs=await response.json();reminderLogs=new Map(logs.map(log=>[reminderKey(log.petId,log.reminderType,log.dueDate),log.remindedAt]));}catch{}}
const reminderTemplates=[
  (owner,pet,service)=>`Lem Mật Gấu chào anh/chị ${owner}! Bé ${pet} đã đến lịch ${service.toLowerCase()} rồi ạ. Mình sắp xếp một buổi chăm sóc cho bé trong tuần này nhé?`,
  (owner,pet,service)=>`Anh/chị ${owner} ơi, Lem Mật Gấu xin nhắc lịch chăm sóc của bé ${pet}. Đã đến thời gian ${service.toLowerCase()} để bé luôn sạch sẽ và thoải mái ạ.`,
  (owner,pet,service)=>`Lem Mật Gấu xin chào! Bé ${pet} đã đến hẹn ${service.toLowerCase()}. Anh/chị ${owner} muốn đặt lịch cho bé vào khung giờ nào ạ?`,
  (owner,pet,service)=>`Gửi anh/chị ${owner}, đã một thời gian từ lần chăm sóc gần nhất của bé ${pet}. Spa mời bé quay lại ${service.toLowerCase()} để giữ da và lông khỏe đẹp nhé!`,
  (owner,pet,service)=>`Lem Mật Gấu nhớ bé ${pet} quá! Bé đã đến lịch ${service.toLowerCase()} rồi ạ. Anh/chị ${owner} nhắn spa để mình giữ một lịch phù hợp cho bé nhé.`
];
const reminderMessage=(owner,pet,service)=>reminderTemplates[Math.floor(Math.random()*reminderTemplates.length)](owner,pet,service);
const dateOnly=date=>new Date(date.getFullYear(),date.getMonth(),date.getDate());
const careDate=date=>date.toLocaleDateString('vi-VN');

function buildCareReminders(){
  const today=dateOnly(new Date());
  return db.pets.flatMap(pet=>careRules.map(rule=>{
    const record=db.groomRecords.filter(item=>item.petId===pet.id&&rule.match.test(item.service||'')).sort((a,b)=>new Date(b.visitDate)-new Date(a.visitDate))[0];
    if(!record)return null;
    const last=dateOnly(new Date(record.visitDate)),due=new Date(last);due.setDate(due.getDate()+rule.days);
    if(due>today)return null;
    const owner=db.customers.find(customer=>customer.name===pet.customer);
    const dueDate=localDateKey(due);return {pet,owner,rule,last,due,dueDate,late:Math.round((today-due)/86400000),remindedAt:reminderLogs.get(reminderKey(pet.id,rule.key,dueDate))};
  }).filter(Boolean)).filter(item=>item.late<=MAX_REMINDER_OVERDUE_DAYS).sort((a,b)=>a.due-b.due);
}
function renderCareReminders(){
  const allRows=buildCareReminders();
  const query=careReminderSearch.trim().toLowerCase();
  const rows=allRows.filter(item=>(careReminderFilter==='all'||item.rule.key===careReminderFilter)&&(!query||`${item.pet.name} ${item.pet.breed} ${item.owner?.name||''} ${item.owner?.phone||''}`.toLowerCase().includes(query)));
  const perPage=10,pages=Math.max(1,Math.ceil(rows.length/perPage));careReminderPage=Math.min(careReminderPage,pages);const visibleRows=rows.slice((careReminderPage-1)*perPage,careReminderPage*perPage);
  $('#careReminderSummary').innerHTML=`<button class="care-stat ${careReminderFilter==='all'?'active':''}" data-care-filter="all"><strong>${allRows.length}</strong><span>lượt cần liên hệ</span></button><button class="care-stat ${careReminderFilter==='bath'?'active':''}" data-care-filter="bath"><strong>${allRows.filter(x=>x.rule.key==='bath').length}</strong><span>nhắc tắm & vệ sinh</span></button><button class="care-stat ${careReminderFilter==='groom'?'active':''}" data-care-filter="groom"><strong>${allRows.filter(x=>x.rule.key==='groom').length}</strong><span>nhắc cắt tỉa</span></button>`;
  document.querySelectorAll('[data-care-filter]').forEach(button=>button.onclick=()=>{careReminderFilter=button.dataset.careFilter;careReminderPage=1;renderCareReminders()});
  const header=$('#careReminderTable').closest('table').querySelector('thead tr');if(!header.querySelector('.reminded-head'))header.insertAdjacentHTML('beforeend','<th class="reminded-head">ĐÃ NHẮC</th>');
  $('#careReminderTable').innerHTML=rows.length?visibleRows.map(item=>{const phone=item.owner?.phone||'Chưa có số điện thoại';const message=reminderMessage(item.owner?.name||'Quý khách',item.pet.name,item.rule.label);const phoneNumber=(item.owner?.phone||'').replace(/\s/g,'');return `<tr class="care-reminder-row" data-reminder-pet="${item.pet.id}"><td><div class="person"><div class="avatar">${initials(item.pet.name)}</div><div><b>${item.pet.name}</b><small>${item.pet.breed}</small></div></div></td><td><b>${item.owner?.name||item.pet.customer}</b><small>${phone}</small></td><td><span class="care-badge ${item.rule.key}">${item.rule.label}</span></td><td>${careDate(item.last)}</td><td><b class="due-date">Quá ${item.late} ngày</b><small>Hạn: ${careDate(item.due)}</small></td><td class="care-actions">${phoneNumber?`<button class="secondary zalo-reminder" data-phone="${phoneNumber}" data-message="${encodeURIComponent(message)}">Nhắn Zalo</button>`:''}<button class="secondary copy-reminder" data-message="${encodeURIComponent(message)}">Sao chép tin nhắn</button></td></tr>`}).join(''):'<tr><td colspan="6" class="empty-reminders">Chưa có thú cưng nào đến hạn chăm sóc.</td></tr>';
  $('#careReminderPager').innerHTML=rows.length>perPage?`<span class="pager-info">${rows.length} mục · Trang ${careReminderPage}/${pages}</span><button data-care-page="${careReminderPage-1}" ${careReminderPage===1?'disabled':''}>‹</button><button data-care-page="${careReminderPage+1}" ${careReminderPage===pages?'disabled':''}>›</button>`:`<span class="pager-info">${rows.length} mục · Chỉ hiển thị các bé quá hạn tối đa ${MAX_REMINDER_OVERDUE_DAYS} ngày</span>`;
  document.querySelectorAll('[data-reminder-pet]').forEach((row,index)=>{const item=visibleRows[index],cell=document.createElement('td');cell.className='reminded-cell';const data=`data-pet-id="${item.pet.id}" data-reminder-type="${item.rule.key}" data-due-date="${item.dueDate}"`;cell.innerHTML=item.remindedAt?`<button class="reminded-status unmark-reminded" ${data} title="Bấm để chuyển về Chưa nhắc">Đã nhắc<br><small>${careDate(new Date(item.remindedAt))}</small></button>`:`<button class="secondary mark-reminded" ${data}>Đánh dấu đã nhắc</button>`;row.append(cell)});
  document.querySelectorAll('.mark-reminded').forEach(button=>button.onclick=async event=>{event.stopPropagation();try{const response=await fetch('/api/reminder-logs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({petId:button.dataset.petId,reminderType:button.dataset.reminderType,dueDate:button.dataset.dueDate})});const data=await response.json();if(!response.ok)throw new Error(data.message);await loadReminderLogs();renderCareReminders();showToast('Đã đánh dấu đã nhắc khách hàng.')}catch(error){showToast(error.message||'Không thể lưu trạng thái nhắc.')}});
  document.querySelectorAll('.unmark-reminded').forEach(button=>button.onclick=async event=>{event.stopPropagation();try{const response=await fetch('/api/reminder-logs',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({petId:button.dataset.petId,reminderType:button.dataset.reminderType,dueDate:button.dataset.dueDate})});if(!response.ok){const data=await response.json();throw new Error(data.message)}await loadReminderLogs();renderCareReminders();showToast('Đã chuyển về trạng thái chưa nhắc.')}catch(error){showToast(error.message||'Không thể cập nhật trạng thái nhắc.')}});
  document.querySelectorAll('[data-care-page]').forEach(button=>button.onclick=()=>{careReminderPage=Number(button.dataset.carePage);renderCareReminders()});
  document.querySelectorAll('.copy-reminder').forEach(button=>button.onclick=async()=>{try{await navigator.clipboard.writeText(decodeURIComponent(button.dataset.message));showToast('Đã sao chép tin nhắn để gửi cho chủ thú cưng.')}catch{showToast('Không thể sao chép tin nhắn.')}});
  document.querySelectorAll('.zalo-reminder').forEach(button=>button.onclick=async event=>{event.stopPropagation();try{await navigator.clipboard.writeText(decodeURIComponent(button.dataset.message));}catch{}window.open(`https://zalo.me/${button.dataset.phone}`,'_blank','noopener');showToast('Đã sao chép tin nhắn và mở Zalo.');});
  document.querySelectorAll('[data-reminder-pet]').forEach(row=>row.onclick=event=>{if(event.target.closest('button,a'))return;showPetHistory(row.dataset.reminderPet)});
}
$('#careReminderNav').onclick=async()=>{navigateTo('care-reminders');await loadReminderLogs();renderCareReminders()};
$('#refreshCareReminders').onclick=async()=>{await loadReminderLogs();renderCareReminders();showToast('Đã cập nhật danh sách chăm sóc định kỳ.')};
if(!$('#careReminderSearch')){$('#refreshCareReminders').insertAdjacentHTML('beforebegin','<div class="search reminder-search"><span>⌕</span><input id="careReminderSearch" placeholder="Tìm bé, chủ hoặc số điện thoại..." /></div>');$('#careReminderSearch').oninput=event=>{careReminderSearch=event.target.value;careReminderPage=1;renderCareReminders()};}
if(location.hash==='#care-reminders')loadReminderLogs().then(renderCareReminders);
