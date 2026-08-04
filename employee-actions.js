const employeeRoleLabel=role=>role==='admin'?'Admin':role==='manager'?'Quản lý':'Nhân viên';
const employeeRoleBadge=role=>role==='admin'?'in-progress':role==='manager'?'confirmed':'completed';

loadEmployees=async function(){
  const response=await fetch('/api/users');if(!response.ok)return;
  const users=await response.json();
  const header=$('#employeesTable').closest('table').querySelector('thead tr');
  if(!header.querySelector('.employee-action-head'))header.insertAdjacentHTML('beforeend','<th class="employee-action-head">THAO TÁC</th>');
  $('#employeesTable').innerHTML=users.map(user=>`<tr><td><b>${user.displayName}</b></td><td>${user.username}</td><td><span class="badge ${employeeRoleBadge(user.role)}">${employeeRoleLabel(user.role)}</span></td><td>${user.isActive?'Đang hoạt động':'Đã khóa'}</td><td class="employee-actions"><button class="plain employee-edit" data-user-id="${user.id}">Sửa</button><button class="plain employee-password" data-user-id="${user.id}">Đặt mật khẩu</button><button class="plain employee-delete" data-user-id="${user.id}">Xóa</button></td></tr>`).join('');
  document.querySelectorAll('.employee-edit').forEach(button=>button.onclick=()=>openEmployeeEditor(users.find(user=>user.id===button.dataset.userId)));
  document.querySelectorAll('.employee-password').forEach(button=>button.onclick=()=>openEmployeeEditor(users.find(user=>user.id===button.dataset.userId),true));
  document.querySelectorAll('.employee-delete').forEach(button=>button.onclick=()=>deleteEmployee(button.dataset.userId));
};

function openEmployeeEditor(user,passwordOnly=false){
  if(!user)return;
  const overlay=document.createElement('div');overlay.className='modal-overlay show employee-editor-overlay';
  overlay.innerHTML=`<form class="modal employee-editor"><button class="modal-close" type="button">×</button><h2>${passwordOnly?'Đặt lại mật khẩu':'Chỉnh sửa tài khoản'}</h2><p class="employee-security-note">Mật khẩu cũ không thể xem lại vì được mã hóa an toàn. Hãy nhập mật khẩu mới nếu cần thay đổi.</p>${passwordOnly?'':`<div class="form-grid"><div class="field"><label>Tên hiển thị</label><input name="displayName" required value="${user.displayName}" /></div><div class="field"><label>Quyền</label><select name="role"><option value="staff" ${user.role==='staff'?'selected':''}>Nhân viên</option><option value="manager" ${user.role==='manager'?'selected':''}>Quản lý</option><option value="admin" ${user.role==='admin'?'selected':''}>Admin</option></select></div></div>`}<div class="field employee-new-password"><label>Mật khẩu mới ${passwordOnly?'':'(để trống nếu giữ nguyên)'}</label><input name="password" type="password" minlength="6" ${passwordOnly?'required':''} /></div><div class="modal-actions"><button type="button" class="plain employee-cancel">Hủy</button><button class="primary">Lưu thay đổi</button></div></form>`;
  document.body.appendChild(overlay);const close=()=>overlay.remove();overlay.querySelector('.modal-close').onclick=close;overlay.querySelector('.employee-cancel').onclick=close;overlay.onclick=e=>{if(e.target===overlay)close()};
  overlay.querySelector('form').onsubmit=async event=>{event.preventDefault();const payload=Object.fromEntries(new FormData(event.target));if(!payload.password)delete payload.password;try{const response=await fetch(`/api/users/${user.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.message);close();await loadEmployees();showToast('Đã cập nhật tài khoản.')}catch(error){showToast(error.message||'Không thể cập nhật tài khoản.')}};
}
async function deleteEmployee(id){
  if(!await confirmWithToast('Xóa tài khoản nhân viên này? Nhân viên sẽ không thể đăng nhập lại.'))return;
  try{const response=await fetch(`/api/users/${id}`,{method:'DELETE'});if(!response.ok){const data=await response.json();throw new Error(data.message)}await loadEmployees();showToast('Đã xóa tài khoản nhân viên.')}catch(error){showToast(error.message||'Không thể xóa tài khoản.')}
}
