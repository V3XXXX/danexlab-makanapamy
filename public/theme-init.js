(function () {
  try {
    var stored = localStorage.getItem('danex.makanapamy.v1.theme');
    var theme = stored ? JSON.parse(stored) : null;
    if (theme !== 'light' && theme !== 'dark') {
      theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.dataset.theme = theme;
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
})();
