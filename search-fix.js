$('#globalSearchButton').onclick = () => {
  const currentSearch = document.querySelector('.view.active .search input');
  const keyword = currentSearch?.value?.trim() || '';
  $('#globalSearch').classList.add('show');
  $('#globalSearchInput').value = keyword;
  searchEverywhere(keyword);
  setTimeout(() => $('#globalSearchInput').focus(), 0);
};
