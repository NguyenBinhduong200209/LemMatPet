const routeTitles = {
  dashboard: "Chào buổi sáng, Lan ✦",
  appointments: "Quản lý lịch hẹn",
  customers: "Khách hàng",
  pets: "Hồ sơ thú cưng",
  payments: "Thanh toán",
};

function navigateTo(view, updateUrl = true) {
  if (['audit', 'employees'].includes(view) && !document.body.classList.contains('is-admin')) {
    view = 'dashboard';
  }
  const nav = document.querySelector(`[data-view="${view}"]`);
  const section = document.getElementById(view);
  if (!nav || !section) return;
  document
    .querySelectorAll(".nav-item,.view")
    .forEach((item) => item.classList.remove("active"));
  nav.classList.add("active");
  section.classList.add("active");
  $("#pageTitle").textContent = routeTitles[view] || "Lem Mật Gấu";
  if (updateUrl && location.hash !== `#${view}`) location.hash = view;
}

document
  .querySelectorAll(".nav-item")
  .forEach(
    (button) => (button.onclick = () => navigateTo(button.dataset.view)),
  );
window.addEventListener("hashchange", () =>
  navigateTo(location.hash.slice(1) || "dashboard", false),
);
navigateTo(location.hash.slice(1) || "dashboard", false);
