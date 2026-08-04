function filterVisibleItems(inputId, selector) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.addEventListener('input', event => {
    const keyword = event.target.value.trim().toLocaleLowerCase('vi-VN');
    document.querySelectorAll(selector).forEach(item => {
      item.dataset.searchMatch = (!keyword || item.textContent.toLocaleLowerCase('vi-VN').includes(keyword)) ? 'true' : 'false';
    });
    document.dispatchEvent(new CustomEvent('list-filtered', { detail: { inputId } }));
  });
}

filterVisibleItems('appointmentSearch', '#appointmentsTable tr');
filterVisibleItems('petSearch', '#petsGrid .pet-card');
filterVisibleItems('serviceSearch', '#servicesGrid .service-card');
filterVisibleItems('paymentSearch', '#paymentsTable tr');
