const paginationConfigs = [
  { container: '#appointmentsTable', item: 'tr', pager: '#appointmentsPager', search: 'appointmentSearch' },
  { container: '#customersTable', item: 'tr', pager: '#customersPager', search: 'customerSearch' },
  { container: '#petsGrid', item: '.pet-card', pager: '#petsPager', search: 'petSearch' },
  { container: '#servicesGrid', item: '.service-card', pager: '#servicesPager', search: 'serviceSearch' },
  { container: '#paymentsTable', item: 'tr', pager: '#paymentsPager', search: 'paymentSearch' }
];
const pageState = new Map();

function updatePager(config, requestedPage = null) {
  const root = document.querySelector(config.container), pager = document.querySelector(config.pager);
  if (!root || !pager) return;
  const allItems = [...root.querySelectorAll(`:scope > ${config.item}`)];
  const matched = allItems.filter(item => item.dataset.searchMatch !== 'false');
  const perPage = 8, totalPages = Math.max(1, Math.ceil(matched.length / perPage));
  const current = Math.min(requestedPage || pageState.get(config.container) || 1, totalPages);
  pageState.set(config.container, current);
  allItems.forEach(item => item.style.display = 'none');
  matched.slice((current - 1) * perPage, current * perPage).forEach(item => item.style.display = '');
  if (matched.length <= perPage) { pager.innerHTML = matched.length ? `<span class="pager-info">${matched.length} mục</span>` : ''; return; }
  pager.innerHTML = `<span class="pager-info">${matched.length} mục · Trang ${current}/${totalPages}</span><button data-page="${current - 1}" ${current === 1 ? 'disabled' : ''}>‹</button>${Array.from({ length: totalPages }, (_, i) => `<button data-page="${i + 1}" class="${i + 1 === current ? 'active' : ''}">${i + 1}</button>`).join('')}<button data-page="${current + 1}" ${current === totalPages ? 'disabled' : ''}>›</button>`;
  pager.querySelectorAll('[data-page]').forEach(button => button.onclick = () => updatePager(config, Number(button.dataset.page)));
}

paginationConfigs.forEach(config => {
  const root = document.querySelector(config.container);
  if (root) new MutationObserver(() => updatePager(config, 1)).observe(root, { childList: true });
  const search = document.getElementById(config.search);
  if (search && config.search === 'customerSearch') search.addEventListener('input', () => setTimeout(() => updatePager(config, 1), 0));
  updatePager(config);
});
document.addEventListener('list-filtered', event => {
  const config = paginationConfigs.find(item => item.search === event.detail.inputId);
  if (config) updatePager(config, 1);
});
