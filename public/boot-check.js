(function () {
  var errors = [], loaded = 0, started = Date.now();
  function clean(value) {
    return String(value).replace(/https?:\/\/[^\s)]+/g, '[app file]').slice(0, 350);
  }
  window.addEventListener('error', function (event) {
    if (event.target && event.target.tagName === 'SCRIPT') errors.push('An app file failed to download.');
    else if (event.message) errors.push(clean(event.message));
  }, true);
  window.addEventListener('unhandledrejection', function (event) {
    errors.push(clean(event.reason && event.reason.message || event.reason));
  });
  window.addEventListener('load', function (event) {
    if (event.target && event.target.tagName === 'SCRIPT') loaded++;
  }, true);
  var timer = setInterval(function () {
    var root = document.getElementById('root');
    if (root && root.querySelector('[data-motion-nav], [role="button"]')) { clearInterval(timer); return; }
    if (Date.now() - started < 15000) return;
    var panel = document.getElementById('startup-recovery');
    if (!panel) return;
    panel.hidden = false;
    var detail = document.getElementById('startup-details');
    if (!detail) {
      detail = document.createElement('pre'); detail.id = 'startup-details';
      detail.style.cssText = 'font:13px/1.6 system-ui;white-space:pre-wrap;overflow-wrap:anywhere;border-top:1px solid #444;padding-top:16px';
      panel.appendChild(detail);
    }
    var browser = navigator.userAgent.match(/(?:Chrome|SamsungBrowser)\/[\d.]+/g);
    var stage = root && root.textContent.trim();
    detail.textContent = 'Startup check 3\n' + (browser || ['Browser unknown']).join(' · ') + '\nApp files loaded: ' + loaded + '\n' +
      (errors.length ? 'Error: ' + errors.slice(-3).join('\n') : 'No browser error reported.') + '\nStage: ' + (stage ? clean(stage) : 'Interface has not mounted') +
      '\n\nPlease send a screenshot of these details.';
  }, 1000);
})();
