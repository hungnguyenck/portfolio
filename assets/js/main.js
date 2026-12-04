/* One script for every page. Each feature checks that its elements exist, so it is safe on all pages. */
(function () {
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Views (themes): ember = Marketing, blue = Product, light = General ---------- */
  var VIEWS = ['ember', 'blue', 'light'];
  var btns = $$('.sw button');
  var layoutHooks = [];
  function setView(t) {
    if (VIEWS.indexOf(t) < 0) t = 'ember';
    root.setAttribute('data-theme', t);
    btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === t)); });
    try { localStorage.setItem('ck-theme2', t); } catch (e) {}
    layoutHooks.forEach(function (f) { f(t); });
  }
  var start = root.getAttribute('data-theme') || 'ember';
  try { start = localStorage.getItem('ck-theme2') || start; } catch (e) {}
  btns.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-t')); }); });
  function fromHash() { var m = { orange: 'ember', marketing: 'ember', blue: 'blue', product: 'blue', light: 'light', balanced: 'light', general: 'light' }[location.hash.slice(1)]; if (m) setView(m); }

  /* ---------- Tracking (GoatCounter events). Safe no-op when analytics is not configured. ---------- */
  function track(path, title) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, title: title || path, event: true }); } catch (err) {}
  }
  /* A project counts as "read" once per browser session, whether opened as a card popup on the home page or as its own page. */
  function trackProject(slug, title) {
    if (!slug) return;
    var k = 'ck-read-' + slug;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) {}
    track('project-' + slug, 'Project: ' + (title || slug));
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-track]'); if (!a) return;
    var n = a.getAttribute('data-track'); track('click-' + n, n);
  }, true);
  var pj = $('[data-project]');
  if (pj) { var fire = function () { trackProject(pj.getAttribute('data-project'), pj.getAttribute('data-title')); }; if (document.readyState === 'complete') fire(); else addEventListener('load', fire); }

  /* ---------- Hero: rotated "CK" fitted to the Hung / Nguyen stack ---------- */
  function fit() {
    var n = $('.nl'), c = $('.ck'), t = $('.ckt'); if (!n || !c || !t) return;
    c.style.fontSize = '100px';
    c.style.fontSize = (100 * n.offsetHeight / t.getBoundingClientRect().height) + 'px';
  }
  if ($('.ck')) { fit(); addEventListener('resize', fit); addEventListener('load', fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); }

  /* ---------- Intro: Full story / Summary ---------- */
  var seg = $$('.seg button');
  seg.forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-v');
      seg.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      [['tldr', 'p-tldr'], ['full', 'p-full']].forEach(function (p) {
        var el = document.getElementById(p[1]), on = p[0] === v;
        el.classList.toggle('on', on); el.setAttribute('aria-hidden', String(!on));
      });
    });
  });

  /* ---------- Work grid: cards + "More things I shipped" ordered per view ---------- */
  var grid = $('.bento'), more = $('.more'), moreBox = $('.bl');
  if (grid) {
    var N = +grid.getAttribute('data-n') || 5;
    var cards = $$('.bc', grid), items = more ? $$('li', more) : [];
    var ord = function (el, t) { var v = parseFloat(el.getAttribute('data-o-' + t)); return isNaN(v) ? 999 : v; };
    var sizeFeat = function () {
      var f = $('.bc:not([hidden])', grid), n = f && f.nextElementSibling;
      if (!f) return;
      f.style.removeProperty('--ms');
      if (!n || !n.classList.contains('bc') || matchMedia('(max-width:820px)').matches) return;
      var ff = $('.foot', f), nf = $('.foot', n); ff.style.alignSelf = 'start';
      var fh = ff.getBoundingClientRect().height; ff.style.alignSelf = '';
      var s = $('.top', n).getBoundingClientRect().height + n.getBoundingClientRect().width + nf.getBoundingClientRect().height - fh;
      f.style.setProperty('--ms', Math.min(s, f.clientWidth - 250) + 'px');
    };
    layoutHooks.push(function (t) {
      var sorted = cards.slice().sort(function (a, b) { return ord(a, t) - ord(b, t); });
      var top = {};
      sorted.forEach(function (c, i) { c.hidden = i >= N; if (i < N) top[c.getAttribute('data-slug')] = 1; grid.insertBefore(c, moreBox); });
      if (more) {
        items.slice().sort(function (a, b) { return ord(a, t) - ord(b, t); }).forEach(function (li) { li.hidden = !!top[li.getAttribute('data-slug')]; more.appendChild(li); });
        if (moreBox) moreBox.hidden = items.every(function (li) { return li.hidden; });
      }
      sizeFeat();
    });
    addEventListener('resize', sizeFeat); addEventListener('load', sizeFeat);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeFeat);
    cards.forEach(function (c) {
      var d = $('dialog', c); if (!d) return;
      c.addEventListener('click', function (e) { if (e.target.closest('dialog')) return; d.showModal(); root.style.overflow = 'hidden'; trackProject(c.getAttribute('data-slug'), c.getAttribute('data-title')); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      $('.x', d).addEventListener('click', function () { d.close(); });
      d.addEventListener('close', function () { root.style.overflow = ''; });
    });
  }

  /* ---------- Project sliders: drag, swipe, dots, auto-advance ---------- */
  var sliders = [];
  $$('.slider').forEach(function (s) {
    var t = $('.track', s), n = t.children.length, d = $('.dots', s), st = { vis: false, hold: false };
    [].forEach.call(t.children, function (im) { im.draggable = false; });
    if (n < 2) { s.classList.add('single'); return; }
    function cur() { return Math.round(t.scrollLeft / t.clientWidth); }
    function go(i) { t.scrollTo({ left: i * t.clientWidth, behavior: reduce ? 'auto' : 'smooth' }); }
    for (var i = 0; i < n; i++) (function (i) { var x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Image ' + (i + 1)); x.onclick = function () { go(i); }; d.appendChild(x); })(i);
    function upd() { [].forEach.call(d.children, function (x, k) { x.setAttribute('aria-current', String(k === cur())); }); }
    t.addEventListener('scroll', upd); upd();
    var down = false, x0 = 0, l0 = 0;
    t.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; x0 = e.clientX; l0 = t.scrollLeft; t.classList.add('drag'); t.setPointerCapture(e.pointerId); });
    t.addEventListener('pointermove', function (e) { if (down) t.scrollLeft = l0 - (e.clientX - x0); });
    function end() { if (!down) return; down = false; t.classList.remove('drag'); go(cur()); }
    t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
    s.addEventListener('mouseenter', function () { st.hold = true; }); s.addEventListener('mouseleave', function () { st.hold = false; });
    s.next = function () { go(cur() >= n - 1 ? 0 : cur() + 1); };
    sliders.push({ s: s, st: st });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { st.vis = es[0].isIntersecting; }, { threshold: .5 }).observe(s);
  });
  if (sliders.length && !reduce) setInterval(function () { if (document.hidden) return; sliders.forEach(function (o) { if (o.st.vis && !o.st.hold) o.s.next(); }); }, 5000);

  /* ---------- Card footer text: one line, scrolls sideways on hover / focus ---------- */
  if (!reduce) (function () {
    var touch = matchMedia('(hover:none)').matches, raf = new WeakMap();
    function stop(el) { var r = raf.get(el); if (r) { cancelAnimationFrame(r.id); clearTimeout(r.t); } raf.delete(el); el.classList.remove('run'); el.scrollLeft = 0; }
    function run(el) {
      if (raf.has(el) || el.scrollWidth <= el.clientWidth + 1) return;
      var max = el.scrollWidth - el.clientWidth, dir = 1, pos = 0, last = 0, st = { id: 0, t: 0 };
      raf.set(el, st); el.classList.add('run');
      function wait() { last = 0; st.t = setTimeout(function () { st.id = requestAnimationFrame(tick); }, 900); }
      function tick(ts) {
        if (!last) last = ts;
        pos += dir * (ts - last) * 0.04; last = ts;
        if (dir > 0 && pos >= max) { pos = max; dir = -1; el.scrollLeft = pos; return wait(); }
        if (dir < 0 && pos <= 0) { pos = 0; dir = 1; el.scrollLeft = 0; return wait(); }
        el.scrollLeft = pos; st.id = requestAnimationFrame(tick);
      }
      st.t = setTimeout(function () { st.id = requestAnimationFrame(tick); }, 350);
    }
    $$('.foot').forEach(function (f) {
      var els = $$('b,div>span', f), card = f.closest('.bc') || f;
      els.forEach(function (e) { e.classList.add('ov'); e.title = e.textContent; });
      card.addEventListener('mouseenter', function () { els.forEach(run); });
      card.addEventListener('mouseleave', function () { els.forEach(stop); });
      card.addEventListener('focusin', function () { els.forEach(run); });
      card.addEventListener('focusout', function () { els.forEach(stop); });
      if (touch && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (x) { els.forEach(x.isIntersecting ? run : stop); }); }, { threshold: .6 }).observe(f);
    });
  })();

  /* ---------- Skill chips: a chip whose text wraps is shrunk to its widest line, so no empty space is left on the right ---------- */
  (function () {
    var chips = $$('.sk .chips li'), t;
    if (!chips.length) return;
    function fit() {
      chips.forEach(function (li) { li.style.width = ''; li.classList.remove('wrap2'); });
      chips.forEach(function (li) {
        var cs = getComputedStyle(li), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        if (li.getBoundingClientRect().height <= lh * 1.6) return;
        var r = document.createRange(); r.selectNodeContents(li);
        var rs = [].slice.call(r.getClientRects()); if (!rs.length) return;
        var l = Math.min.apply(null, rs.map(function (x) { return x.left; })), rr = Math.max.apply(null, rs.map(function (x) { return x.right; }));
        var w = rr - l + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
        li.style.width = Math.ceil(w) + 2 + 'px'; li.classList.add('wrap2');
      });
    }
    function later() { clearTimeout(t); t = setTimeout(fit, 120); }
    fit(); addEventListener('resize', later); addEventListener('load', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  })();

  /* ---------- Avatar switch: slide to see the smiling photo; Siri pill + typing to go back ---------- */
  (function () {
    var fig = $('.hero-fig[data-anime]'); if (!fig) return;
    var btn = fig.querySelector('.siri-btn'), lbl = fig.querySelector('.siri-lbl'), txt = fig.querySelector('.siri-txt'), live = fig.querySelector('[role="status"]');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, busy = false;
    /* ---- sound (Web Audio, synthesized: no files). Only plays after the visitor presses the button ---- */
    var snd = fig.getAttribute('data-sound') !== 'off', AC = null, out = null, noise = null, wet = null;
    function ctx() {
      if (!snd) return null;
      if (!AC) {
        var C = window.AudioContext || window.webkitAudioContext; if (!C) { snd = false; return null; }
        AC = new C(); out = AC.createGain(); out.gain.value = .85;
        var d = AC.createDelay(.3); d.delayTime.value = .11; var fb = AC.createGain(), dl = AC.createGain(); fb.gain.value = .28; dl.gain.value = .35;
        out.connect(AC.destination); out.connect(d); d.connect(fb); fb.connect(d); d.connect(dl); dl.connect(AC.destination);
        wet = AC.createGain(); var d2 = AC.createDelay(.5); d2.delayTime.value = .19; var f2 = AC.createGain(), lp = AC.createBiquadFilter(); f2.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 3200;
        wet.connect(AC.destination); wet.connect(d2); d2.connect(lp); lp.connect(f2); f2.connect(d2); lp.connect(AC.destination);
        noise = AC.createBuffer(1, Math.floor(AC.sampleRate * .25), AC.sampleRate);
        var ch = noise.getChannelData(0); for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (AC.state === 'suspended') { var p = AC.resume(); if (p && p.catch) p.catch(function () {}); }
      return AC;
    }
    function tone(f0, f1, at, a, d, peak, type, dest) {
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + at;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
      o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + a + d + .05);
    }
    function burst(freq, q, at, d, peak, sweepTo) {
      var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime + at;
      s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + d);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + Math.min(.02, d / 3)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + d + .03);
    }
    /* a soft note made of a few partials [ratio, gain, decay multiplier], sent to the long-tail bus */
    function note(f, at, a, d, peak, parts) { parts.forEach(function (p) { tone(f * p[0], f * p[0], at, a, d * p[2], peak * p[1], 'sine', wet); }); }
    var WARM = [[1, 1, 1], [2, .32, .8], [3, .1, .5]];
    var S = {
      /* Siri "listening" chime: two quick rising notes with a soft sparkle */
      on: function () { if (!ctx()) return; tone(523, 784, 0, .02, .16, .30); tone(784, 1175, .11, .02, .24, .30); tone(1568, 2349, .12, .01, .30, .07, 'triangle'); },
      /* soft keyboard tick: noisy click + small low thump, slightly different every time */
      key: function (space) {
        if (!ctx()) return; var v = .85 + Math.random() * .3;
        burst((space ? 1500 : 2600) * v, 1.1, 0, .035, space ? .30 : .24);
        tone((space ? 120 : 170) * v, 70, 0, .004, .05, space ? .20 : .13);
      },
      /* "message sent" ding */
      send: function () { if (!ctx()) return; tone(880, 1320, 0, .008, .20, .20); tone(1760, 2637, .03, .006, .16, .05, 'triangle'); },
      /* short soft click when the slider reaches the end */
      unlock: function () { if (!ctx()) return; burst(3200, 1.4, 0, .03, .34); tone(240, 110, 0, .003, .07, .22); tone(1320, 1760, .025, .004, .12, .10, 'triangle'); },
      /* soft 4-note arpeggio notify (Samsung-like) when the new photo comes into focus */
      done: function () {
        if (!ctx()) return;
        note(783.99, 0, .02, .9, .18, WARM); note(987.77, .11, .02, .9, .18, WARM); note(1174.66, .22, .02, 1, .18, WARM);
        note(1567.98, .34, .025, 2, .2, WARM); note(3135.96, .36, .02, 1.6, .04, [[1, 1, 1]]);
      }
    };
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var sl = fig.querySelector('.slide'), th = fig.querySelector('.slide-th'), toRealQ = 'alright let me cool!';
    function aria(toAlt) {
      fig.querySelector('.ph-anime').setAttribute('aria-hidden', toAlt ? 'false' : 'true');
      fig.querySelector('.ph-real').setAttribute('aria-hidden', toAlt ? 'true' : 'false');
      if (live) live.textContent = toAlt ? 'Showing the smiling photo.' : 'Showing the original photo.';
    }
    function travel() { return Math.max(1, sl.clientWidth - th.offsetWidth - 2 * th.offsetLeft); }
    function setX(x) { var t = travel(); x = Math.max(0, Math.min(t, x)); sl.style.setProperty('--x', x); sl.style.setProperty('--p', (x / t).toFixed(3)); return x / t; }
    /* forward: slide to see me smile (like the old iPhone "slide to unlock") */
    async function toSmile() {
      if (busy) return; busy = true; S.unlock(); setX(1e6); track('click-slide-smile', 'slide-smile');
      await wait(reduce ? 0 : 140);
      fig.classList.add('is-busy'); fig.classList.add('is-anime'); aria(true); setTimeout(S.done, reduce ? 0 : 1350);
      await wait(reduce ? 0 : 2150); fig.classList.remove('is-busy'); setX(0); busy = false;
    }
    var startX = 0, startPos = 0, dragging = false, moved = false;
    th.addEventListener('pointerdown', function (e) { if (busy) return; ctx(); dragging = true; moved = false; startX = e.clientX; startPos = parseFloat(sl.style.getPropertyValue('--x') || '0'); sl.classList.add('drag'); try { th.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
    th.addEventListener('pointermove', function (e) { if (!dragging) return; var dx = e.clientX - startX; if (Math.abs(dx) > 3) moved = true; setX(startPos + dx); });
    function end(e) {
      if (!dragging) return; dragging = false; sl.classList.remove('drag');
      if (parseFloat(sl.style.getPropertyValue('--p') || '0') >= .82) toSmile();
      else { setX(0); if (!moved && e && e.type === 'pointerup') { th.classList.remove('nudge'); void th.offsetWidth; th.classList.add('nudge'); } }
    }
    th.addEventListener('pointerup', end); th.addEventListener('pointercancel', end);
    th.addEventListener('animationend', function () { th.classList.remove('nudge'); });
    th.addEventListener('keydown', function (e) { if (busy) return; if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); ctx(); toSmile(); } });
    th.addEventListener('click', function (e) { e.preventDefault(); });
    /* reverse: Siri pill, typing "alright let me cool!", then back to the original photo */
    async function back() {
      if (busy) return; busy = true;
      fig.classList.add('is-busy'); S.on();
      if (!reduce) {
        fig.classList.add('is-typing'); txt.textContent = ''; await wait(380);
        for (var i = 1; i <= toRealQ.length; i++) { txt.textContent = toRealQ.slice(0, i); txt.scrollLeft = txt.scrollWidth; S.key(toRealQ.charAt(i - 1) === ' '); await wait(60 + Math.random() * 50); }
        await wait(320); fig.classList.add('is-sent'); S.send(); await wait(200); fig.classList.remove('is-typing'); await wait(120);
      }
      fig.classList.remove('is-anime'); fig.classList.remove('is-sent'); aria(false); setTimeout(S.done, reduce ? 0 : 1350);
      await wait(reduce ? 0 : 2150); fig.classList.remove('is-busy'); busy = false;
    }
    btn.addEventListener('click', back);
  })();

  /* ---------- Fade-in on scroll ---------- */
  if ('IntersectionObserver' in window) {
    root.classList.add('js');
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .08 });
    $$('.rv').forEach(function (el) { io.observe(el); });
  }

  setView(start); fromHash(); addEventListener('hashchange', fromHash);
})();

/* Playlist nav link: on phones the hero player is hidden, so jump to the bottom section instead */
(function(){
  function go(e){
    var a=e.target.closest&&e.target.closest('a[href$="#music"]'); if(!a) return;
    var d=document.getElementById('music'), m=document.getElementById('music-m');
    if(m && (!d || d.offsetParent===null)){ e.preventDefault(); m.scrollIntoView({behavior:'smooth'}); }
  }
  document.addEventListener('click',go);
})();

/* Header A: highlight the menu item of the section being read */
(function(){
  var links=[].slice.call(document.querySelectorAll('.hd nav a')).filter(function(a){return a.hash&&a.pathname.replace(/\/$/,'')===location.pathname.replace(/\/$/,'')&&document.getElementById(a.hash.slice(1))});
  if(!links.length)return; var tick=false;
  function spy(){tick=false;var y=innerHeight*.4,cur=null;links.forEach(function(a){if(document.getElementById(a.hash.slice(1)).getBoundingClientRect().top<=y)cur=a});
    links.forEach(function(a){if(a===cur)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')})}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(spy)}},{passive:true});spy();
})();
