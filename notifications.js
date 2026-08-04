function openNotifications() {
  const messages = [
    ...db.appointments.filter(item => item.status === 'pending').map(item => ({ icon: '◷', title: 'Lịch hẹn chờ xác nhận', detail: `${item.pet} · ${item.time} hôm nay`, type: 'pending' })),
    ...db.appointments.filter(item => item.status === 'in-progress').map(item => ({ icon: '✦', title: 'Đang chăm sóc thú cưng', detail: `${item.pet} · ${item.customer}`, type: 'in-progress' })),
    ...db.appointments.filter(item => item.status === 'confirmed').slice(0, 3).map(item => ({ icon: '✓', title: 'Lịch hẹn đã xác nhận', detail: `${item.pet} · ${item.time} hôm nay`, type: 'confirmed' }))
  ];
  $('#notificationList').innerHTML = messages.length ? messages.map(message => `<button class="notification-item" data-notification-filter="${message.type}"><span>${message.icon}</span><div><b>${message.title}</b><small>${message.detail}</small></div></button>`).join('') : '<div class="empty-search">Hiện không có thông báo mới.</div>';
  $('#notifications').classList.add('show');
  document.querySelectorAll('[data-notification-filter]').forEach(button => button.onclick = () => { $('#notifications').classList.remove('show'); document.querySelector(`[data-filter="${button.dataset.notificationFilter}"]`)?.click(); document.querySelector('[data-view="appointments"]')?.click(); });
}

$('#notificationButton').onclick = openNotifications;
$('#closeNotifications').onclick = () => $('#notifications').classList.remove('show');
$('#notifications').onclick = event => { if (event.target === $('#notifications')) $('#notifications').classList.remove('show'); };
