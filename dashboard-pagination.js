const dashboardTimeline = document.getElementById("todayAppointments");
const dashboardPager = document.getElementById("dashboardAppointmentsPager");
let dashboardPage = 1;

function renderDashboardPager(page = 1) {
  const rows = [...dashboardTimeline.querySelectorAll(".appointment-row")];
  const perPage = 10,
    pages = Math.max(1, Math.ceil(rows.length / perPage));
  dashboardPage = Math.min(page, pages);
  rows.forEach(
    (row, index) =>
      (row.style.display =
        index >= (dashboardPage - 1) * perPage &&
        index < dashboardPage * perPage
          ? ""
          : "none"),
  );
  if (rows.length <= perPage) {
    dashboardPager.innerHTML = "";
    return;
  }
  dashboardPager.innerHTML = `<span class="pager-info">${rows.length} lịch · Trang ${dashboardPage}/${pages}</span><button data-dashboard-page="${dashboardPage - 1}" ${dashboardPage === 1 ? "disabled" : ""}>‹</button><button data-dashboard-page="${dashboardPage + 1}" ${dashboardPage === pages ? "disabled" : ""}>›</button>`;
  dashboardPager
    .querySelectorAll("[data-dashboard-page]")
    .forEach(
      (button) =>
        (button.onclick = () =>
          renderDashboardPager(Number(button.dataset.dashboardPage))),
    );
}

new MutationObserver(() => renderDashboardPager(1)).observe(dashboardTimeline, {
  childList: true,
});
renderDashboardPager();
