function filterArea() {
  const area = document.getElementById('areaFilter').value;
  const sort = document.getElementById('sort').value;
  window.location = '/?area=' + area + '&sort=' + sort;
}
function sortBy() {
  const area = document.getElementById('areaFilter').value;
  const sort = document.getElementById('sort').value;
  window.location = '/?area=' + area + '&sort=' + sort;
}
function toggleTheme() {
  const body = document.body;
  body.classList.toggle('dark');
  body.classList.toggle('light');
}
function showModal(src) {
  document.getElementById('modalImg').src = src;
  document.getElementById('modal').style.display = 'flex';
}
function hideModal() {
  document.getElementById('modal').style.display = 'none';
}
setInterval(() => location.reload(), 15000);