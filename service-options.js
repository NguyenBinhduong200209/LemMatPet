const selectableServiceNames=['Tắm & vệ sinh','Cắt tỉa','Cạo lông'];
function applyServiceOptions(){
  const select=$('#modalFields select[name="service"]');
  if(!select||select.dataset.standardized)return;
  select.dataset.standardized='true';
  const available=selectableServiceNames.filter(name=>db.services.some(service=>service.name===name));
  select.innerHTML=`<option value="" selected disabled>Chọn dịch vụ</option>${available.map(name=>`<option value="${name}">${name}</option>`).join('')}`;
}
new MutationObserver(applyServiceOptions).observe($('#modalFields'),{childList:true,subtree:true});
