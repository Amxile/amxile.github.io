// One language at a time. Runs before the first paint: ?lang= in the address, then the visitor's own last choice, then the
// browser's language. The choice is kept in data-l, apart from the lang attribute, which a browser's translator rewrites.
(function (root) {
  var KEY = 'bora.lang', here = null;
  function known(l) { return l === 'zh' || l === 'en' ? l : null; }
  function kept() { try { return known(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function keep(l) { try { localStorage.setItem(KEY, l); } catch (e) {} }
  function show(l) {
    here = l; root.setAttribute('data-l', l); root.lang = l === 'zh' ? 'zh-Hant' : 'en';
    [].forEach.call(document.querySelectorAll('.lang button'), function (b) { b.setAttribute('aria-pressed', String(b.value === l)); });
  }
  var asked = known(new URLSearchParams(location.search).get('lang'));
  if (asked) keep(asked);
  show(asked || kept() || (/^zh\b/i.test(navigator.language || '') ? 'zh' : 'en'));
  document.addEventListener('DOMContentLoaded', function () { show(here); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.lang button'); if (!b || b.value === here) return;
    keep(b.value); show(b.value);
    if (asked) { asked = null; var u = new URL(location.href); u.searchParams.delete('lang'); history.replaceState(null, '', u); }
    dispatchEvent(new Event('resize'));
  });
})(document.documentElement);
