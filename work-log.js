(() => {
  const $ = (selector) => document.querySelector(selector);
  const monthInput = $('#workMonth');
  const exportButton = document.createElement('button');
  exportButton.type = 'button';
  exportButton.className = 'secondary';
  exportButton.textContent = 'Xuất Excel';
  exportButton.disabled = true;
  monthInput.closest('.section-toolbar').append(exportButton);
  const picker = document.createElement('dialog');
  picker.setAttribute('aria-labelledby', 'exportMonthTitle');
  picker.innerHTML = `<form><h2 id="exportMonthTitle">Xuất Excel</h2>
    <label class="field">Tháng cần xuất<select name="month" required></select></label>
    <label class="field">Năm<input type="number" name="year" min="1000" max="9999" required></label>
    <div class="modal-actions"><button type="button" class="plain">Hủy</button>
    <button class="primary">Tải Excel</button></div></form>`;
  $('#work-log').append(picker);
  const exportFields = picker.querySelector('form').elements;
  for (let month = 1; month <= 12; month++) {
    exportFields.month.add(new Option(`Tháng ${month}`, String(month).padStart(2, '0')));
  }
  picker.querySelector('.plain').onclick = () => picker.close();
  let requestId = 0;
  const rateFor = row => row.commissionRate ?? (/combo.*(cạo|cắt tỉa)|gói\s*(vip|“?sang xịn mịn)/i.test(row.serviceName) ? 15 : 10);
  const payoutFor = row => row.commissionAmount ?? Math.round(row.amount * rateFor(row) / 100);
  const form = $('#workLogForm');
  if (!form) return;
  const now = new Date();
  const monthValue = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  monthInput.value = monthValue;
  form.elements.workDate.value = now.toISOString().slice(0, 10);
  let currentUser;
  let staff = [];
  let services = [];
  const money = (value) => new Intl.NumberFormat('vi-VN').format(value) + 'đ';
  function commissionFormula(row, rate) {
    if (row.bathAmount > 0 && row.groomingAmount > 0) {
      const part = /cắt tỉa/i.test(row.serviceName) ? 'Cắt tỉa' : 'Cạo lông';
      return [
        `Tắm: ${money(row.bathAmount)} × 10% = ${money(row.bathCommission)}`,
        `${part}: (${money(row.amount)} − ${money(row.bathAmount)}) × 15% = ${money(row.groomingCommission)}`,
        `Cộng: ${money(row.bathCommission)} + ${money(row.groomingCommission)}`
      ].join('<br>');
    }
    const recorded = row.commissionAmount != null;
    const label = recorded ? 'Trên toàn gói' : 'Ước tính trên toàn gói';
    return `${label}: ${money(row.amount)} × ${rate}%`;
  }
  function renderServiceOptions() {
    const species = $('#workSpecies').value;
    const select = $('#workService');
    const filtered = services.filter(service => service.isActive && service.species === species);
    select.disabled = !species;
    select.innerHTML = species ? `<option value="">Chọn gói dịch vụ</option>${filtered.map(service => `<option value="${service._id}">${service.serviceName} · ${money(service.basePrice)}</option>`).join('')}` : '<option value="">Chọn loài trước</option>';
  }

  async function loadOptions() {
    const [sessionResponse, staffResponse, serviceResponse] = await Promise.all([
      fetch('/api/auth/me'), fetch('/api/staff-options'), fetch('/api/services')
    ]);
    if (!sessionResponse.ok || !staffResponse.ok || !serviceResponse.ok) return;
    currentUser = (await sessionResponse.json()).user;
    const isAdmin = currentUser.role === 'admin';
    form.hidden = false;
    const intro = document.querySelector('#work-log .section-toolbar');
    if (intro) intro.querySelector('p').textContent = isAdmin ? 'Ghi nhận công việc hoàn thành cho nhân viên và tổng hợp doanh thu, hoa hồng theo tháng.' : 'Chọn người thực hiện để ghi nhận công việc và hoa hồng trong ngày.';
    $('#workDateField').hidden = !isAdmin;
    form.elements.workDate.required = isAdmin;
    form.elements.workDate.disabled = !isAdmin;
    document.getElementById('workActionsHeading').hidden = !isAdmin;
    if (!isAdmin) form.elements.workDate.value = new Date().toISOString().slice(0, 10);
    staff = await staffResponse.json();
    services = await serviceResponse.json();
    $('#workStaff').innerHTML = staff.map(user => `<option value="${user.id}">${user.displayName}</option>`).join('');
    if (currentUser.role === 'staff') {
      $('#workStaff').value = currentUser.id;
    }
    renderServiceOptions();
  }

  async function readReport(month) {
    const response = await fetch(`/api/completed-work?month=${encodeURIComponent(month)}`);
    if (!response.ok) throw new Error('Không tải được báo cáo tháng.');
    const rows = await response.json();
    const groups = rows.reduce((result, row) => {
      const group = result[row.staffId] ||= { name: row.staffName, revenue: 0, commission: 0, count: 0 };
      group.revenue += row.amount;
      group.commission += payoutFor(row);
      group.count++;
      return result;
    }, Object.fromEntries(staff.map(user => [user.id, {
      name: user.displayName, revenue: 0, commission: 0, count: 0
    }])));
    return {month, rows, groups:Object.values(groups)};
  }

  async function loadSummary() {
    const id = ++requestId;
    const month = monthInput.value;
    if (!month) return;
    let data;
    try { data = await readReport(month); }
    catch (error) { if (currentUser) showToast(error.message); return; }
    if (id !== requestId) return;
    const {rows, groups} = data;
$('#workSummary').innerHTML = Object.values(groups).map(group => `<article class="stat teal"><label>${group.name}</label><strong>Hoa hồng ${money(group.commission)}</strong><small>Doanh thu ${money(group.revenue)} · ${group.count} lượt</small></article>`).join('') || '<p class="muted">Chưa có lượt hoàn thành trong tháng này.</p>';
    $('#workLogRows').innerHTML = rows.map(row => { const rate = row.commissionRate ?? (/combo.*(cạo|cắt tỉa)/i.test(row.serviceName) || /gói\s*(vip|“?sang xịn mịn)/i.test(row.serviceName) ? 15 : 10); return `<tr><td>${new Date(row.workDate).toLocaleDateString('vi-VN')}</td><td>${row.staffName}</td><td>${row.serviceName}</td><td>${money(row.amount)}</td><td>${commissionFormula(row, rate)}</td><td>${money(row.commissionAmount ?? Math.round(row.amount * rate / 100))}</td>${currentUser?.role === 'admin' ? `<td><button type="button" class="plain" data-work-edit="${row._id}">Sửa</button> <button type="button" class="plain" data-work-delete="${row._id}">Xóa</button></td>` : ''}</tr>`; }).join('') || `<tr><td colspan="${currentUser?.role === 'admin' ? 7 : 6}">Chưa có dữ liệu.</td></tr>`;
    exportButton.disabled = false;
    visibleRows = new Map(rows.map(row => [row._id, row]));
  }

  let visibleRows = new Map();
  const actions = document.createElement('dialog');
  actions.setAttribute('aria-labelledby', 'workActionTitle');
  actions.innerHTML = `<form><h2 id="workActionTitle"></h2><p class="work-action-detail"></p>
    <fieldset class="form-grid">
      <label class="field">Nhân viên thực hiện<select name="staffId" required></select></label>
      <label class="field">Dịch vụ<select name="serviceId" required></select></label>
      <label class="field">Ngày hoàn thành<input type="date" name="workDate" required></label>
    </fieldset>
    <p role="alert"></p><div class="modal-actions">
      <button type="button" class="plain">Hủy</button><button class="primary"></button>
    </div></form>`;
  $('#work-log').append(actions);
  const actionForm = actions.querySelector('form');
  let selectedRow;
  let deleting;
  const saveButton = actions.querySelector('.primary');
  actions.querySelector('.plain').onclick = () => actions.close();
  function selectCurrent(select, options, value, label) {
    select.replaceChildren(...options);
    if (!options.some(option => option.value === value)) select.add(new Option(label, value));
    select.value = value;
  }
  $('#workLogRows').addEventListener('click', event => {
    const button = event.target.closest('[data-work-edit], [data-work-delete]');
    if (!button || currentUser?.role !== 'admin' || saveButton.disabled) return;
    selectedRow = visibleRows.get(button.dataset.workEdit || button.dataset.workDelete);
    if (!selectedRow) return;
    deleting = button.hasAttribute('data-work-delete');
    const fields = actionForm.elements;
    selectCurrent(fields.staffId, staff.map(s => new Option(s.displayName, s.id)), selectedRow.staffId, selectedRow.staffName);
    selectCurrent(fields.serviceId, services.filter(s => s.isActive).map(s => new Option(
      [s.species, s.serviceName, money(s.basePrice)].filter(Boolean).join(' · '), s._id
    )), selectedRow.serviceId, selectedRow.serviceName);
    fields.workDate.value = new Date(selectedRow.workDate).toLocaleDateString('sv-SE', {timeZone:'Asia/Ho_Chi_Minh'});
    const fieldset = actions.querySelector('fieldset');
    fieldset.style.display = deleting ? 'none' : '';
    fieldset.disabled = deleting;
    actions.querySelector('h2').textContent = deleting ? 'Xóa lượt công việc này?' : 'Sửa lượt công việc';
    actions.querySelector('.work-action-detail').textContent = [selectedRow.staffName, selectedRow.serviceName, fields.workDate.value].join(' · ');
    actions.querySelector('[role="alert"]').textContent = '';
    saveButton.textContent = deleting ? 'Xác nhận xóa' : 'Lưu thay đổi';
    actions.showModal();
  });
  actionForm.onsubmit = async event => {
    event.preventDefault();
    if (saveButton.disabled || !selectedRow) return;
    saveButton.disabled = true;
    const payload = Object.fromEntries(new FormData(actionForm));
    try {
      const options = deleting ? {method:'DELETE'} : {
        method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)
      };
      const response = await fetch(`/api/completed-work/${selectedRow._id}`, options);
      if (!response.ok) throw new Error('Không thể lưu thay đổi.');
      actions.close();
      if (!deleting) monthInput.value = payload.workDate.slice(0, 7);
      await loadSummary();
      showToast(deleting ? 'Đã xóa lượt công việc.' : 'Đã lưu thay đổi.');
    } catch (error) {
      actions.querySelector('[role="alert"]').textContent = error.message;
    } finally {
      saveButton.disabled = false;
    }
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(form));
    if (currentUser?.role !== 'admin') delete payload.workDate;
    try {
      const response = await fetch('/api/completed-work', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Không thể lưu lượt hoàn thành.');
      monthInput.value = new Date(result.workDate).toLocaleDateString('sv-SE', {timeZone:'Asia/Ho_Chi_Minh'}).slice(0, 7);
      await loadSummary();
      if (typeof showToast === 'function') showToast('Đã ghi nhận công việc hoàn thành.');
    } catch (error) { if (typeof showToast === 'function') showToast(error.message); }
  });
  monthInput.addEventListener('change', loadSummary);
  exportButton.onclick = () => {
    const [year, month] = (monthInput.value || monthValue).split('-');
    exportFields.year.value = year;
    exportFields.month.value = month;
    picker.showModal();
  };
  picker.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const submit = picker.querySelector('.primary');
    if (submit.disabled) return;
    submit.disabled = true;
    exportButton.disabled = true;
    const selectedMonth = `${exportFields.year.value}-${exportFields.month.value}`;
    picker.close();
    try {
      const data = await readReport(selectedMonth);
      if (!window.ExcelJS) await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = '/node_modules/exceljs/dist/exceljs.min.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
      const book = new ExcelJS.Workbook();
      function sheet(name, headers, widths, moneyColumns) {
        const tab = book.addWorksheet(name, {views: [{state:'frozen', ySplit:1}]});
        tab.columns = headers.map((header, i) => ({header, width:widths[i]}));
        tab.getRow(1).font = {bold:true, color:{argb:'FFFFFFFF'}};
        tab.getRow(1).fill = {type:'pattern',pattern:'solid',fgColor:{argb:'FF286764'}};
        for (const index of moneyColumns) tab.getColumn(index).numFmt = '#,##0" đ"';
        return tab;
      }
      const totals = sheet('Tổng hợp', ['Nhân viên','Số lượt','Doanh thu','Hoa hồng'], [28,14,22,22], [3,4]);
      for (const g of data.groups) totals.addRow([g.name,g.count,g.revenue,g.commission]);
      const detail = sheet('Chi tiết', ['Ngày','Nhân viên','Dịch vụ','Doanh thu','Cách tính hoa hồng','Hoa hồng'], [17,26,54,20,65,20], [4,6]);
      for (const r of data.rows) {
        const formula = commissionFormula(r, rateFor(r)).split('<br>').join('\n');
        const row = detail.addRow([new Date(r.workDate).toLocaleDateString('vi-VN'),r.staffName,r.serviceName,r.amount,formula,payoutFor(r)]);
        row.getCell(5).alignment = {wrapText:true};
        row.height = 16 * formula.split('\n').length;
      }
      const bytes = await book.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([bytes], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = `Hoa-hong-${data.month}.xlsx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      showToast('Không xuất được tệp Excel. Vui lòng thử lại.');
    } finally {
      submit.disabled = false;
      exportButton.disabled = false;
    }
  };
  $('#workSpecies').addEventListener('change', renderServiceOptions);
  document.querySelector('[data-view="work-log"]').addEventListener('click', () => loadOptions().then(loadSummary));
  loadOptions().then(loadSummary);
})();
