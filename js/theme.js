/* Подключается до стилей, чтобы тема применилась без вспышки */
(function () {
  var t = null;
  try { t = JSON.parse(localStorage.getItem('theme')); } catch (e) {}
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
})();
