/* The screen at the top of an instrument's page: one clip for each mode. They follow one another until the visitor picks
   one; then that one repeats. Silent until SOUND is pressed. Nothing plays off the screen, or by itself for visitors who
   ask for less motion. */
(() => {
  const root = document.getElementById('screen'); if (!root) return;
  const vids = [...root.querySelectorAll('video')], tabs = [...root.querySelectorAll('.modes [data-m]')], caps = [...root.querySelectorAll('figcaption')];
  const snd = root.querySelector('.snd'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let at = 0, picked = false, seen = false, loud = false;
  const play = () => { if (seen && (!calm.matches || picked)) vids[at].play().catch(() => {}); };
  function show(i) {
    vids[at].pause(); at = i;
    vids.forEach((v, k) => { v.hidden = k !== i; v.muted = !loud; });
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); caps.forEach((c, k) => { c.hidden = k !== i; });
    if (vids[i].readyState) vids[i].currentTime = 0;
    vids[(i + 1) % vids.length].preload = 'auto';
    play();
  }
  function sound(on) {
    loud = on; vids.forEach(v => { v.muted = !on; });
    snd.setAttribute('aria-pressed', on);
    snd.querySelector('span[lang=en] i').textContent = on ? 'ON' : 'OFF'; snd.querySelector('span[lang|=zh] i').textContent = on ? '開' : '關';
    if (on) { picked = true; play(); }
  }
  tabs.forEach((b, i) => b.addEventListener('click', () => { picked = true; show(i); }));
  vids.forEach((v, i) => {
    v.volume = .5; v.addEventListener('click', () => sound(!loud));
    v.addEventListener('ended', () => { if (i !== at) return; if (picked) { v.currentTime = 0; play(); } else show((at + 1) % vids.length); });
  });
  snd.addEventListener('click', () => sound(!loud));
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; seen ? play() : vids[at].pause(); }, { threshold: .25 }).observe(root.querySelector('.tubes'));
})();
