/* Конструктор пульта — LetMe/teens, урок 8 «Мій план спокою».
   Чистий JS без бібліотек. Усі тексти — у data/konstruktor.json.
   Дані нікуди не надсилаються: прогрес лише в localStorage. */
(() => {
  'use strict';

  const KEY = 'konstruktor-v1';
  const STEPS = ['start', 'intro', 's1', 's2', 's3', 's4', 's5', 'final'];
  const SUBS = { s2: 2, s4: 2 };
  const PLACES = ['school', 'home', 'online'];
  const BTN_X = { school: 110, home: 180, online: 250 };
  const BTN_Y = 306;
  const LED_X = [100, 140, 180, 220, 260];
  const LED_Y = 220;
  const NS = 'http://www.w3.org/2000/svg';
  const MONO = "'IBM Plex Mono', ui-monospace, monospace";
  const SANS = "'IBM Plex Sans', system-ui, sans-serif";
  const CUSTOM_GROUPS = ['triggers', 'bubbles', 'now', 'need', 'back'];

  let D = null;
  let S = null;
  const ui = {
    sound: false,
    phase: null,
    dmode: 'normal',
    glitch: false,
    place: 'school',
    customOpen: null,
    flipped: false,
    typed: new Set(),
    cache: {},
    prev: null,
    typeTimers: [],
    phaseTimer: 0,
    flipTimer: 0,
    sayForce: false,
    sayTimer: 0,
    panelKey: ''
  };

  /* ---------- helpers ---------- */
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (t, o) => String(t).replace(/\{(\w+)\}/g, (_, k) => (o[k] != null ? o[k] : ''));
  const idx = (st) => STEPS.indexOf(st);
  const chars = (s) => Array.from(s);
  const trunc = (s, n) => (chars(s).length > n ? chars(s).slice(0, n - 1).join('') + '…' : s);

  function fresh() {
    return {
      step: 'start', sub: 0, max: 0,
      color: null, name: '',
      sel: { emotions: [], triggers: [], bubbles: [], now: null, need: null, back: null },
      custom: { triggers: '', bubbles: '', now: '', need: '', back: '' },
      buttons: { school: null, home: null, online: null },
      program: { notice: null, press: null, auto: true },
      test: { idx: 0, done: [false, false, false] },
      testPassed: false,
      editing: false
    };
  }

  function load() {
    const f = fresh();
    try {
      const o = JSON.parse(localStorage.getItem(KEY));
      if (!o || idx(o.step) < 0) return f;
      return {
        ...f, ...o,
        sel: { ...f.sel, ...o.sel },
        custom: { ...f.custom, ...o.custom },
        buttons: { ...f.buttons, ...o.buttons },
        program: { ...f.program, ...o.program },
        test: { ...f.test, ...o.test }
      };
    } catch (e) {
      return f;
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* приватний режим — гра працює і без збереження */ }
  }

  function opt(g, id) {
    if (id == null) return null;
    if (id === 'custom') return S.custom[g] ? { id: 'custom', label: S.custom[g], emoji: '' } : null;
    return (D.options[g] || []).find((o) => o.id === id) || null;
  }
  const lab = (g, id) => (opt(g, id) || {}).label || '';
  const tech = (id) => D.options.techniques.find((t) => t.id === id) || null;
  const techLabel = (id) => { const t = tech(id); return t ? t.emoji + ' ' + t.label : ''; };
  const place = (p) => D.places.find((x) => x.id === p);
  const fits = (techId, p) => !!techId && !((tech(techId) || {}).notFor || []).includes(p);
  const col = () => D.colors.find((c) => c.id === S.color) || D.colors[0];
  const signalReady = () => !!(lab('now', S.sel.now) && lab('need', S.sel.need) && lab('back', S.sel.back));
  const isSel = (g, id) => (Array.isArray(S.sel[g]) ? S.sel[g].includes(id) : S.sel[g] === id);

  function signalText() {
    return fmt(D.signal.tpl, {
      now: lab('now', S.sel.now) || '…',
      need: lab('need', S.sel.need) || '…',
      back: lab('back', S.sel.back) || '…'
    });
  }
  function programText(rich) {
    const n = lab('bubbles', S.program.notice);
    const p = techLabel(S.program.press);
    const w = (v) => (rich ? (v ? '<b>' + esc(v) + '</b>' : '…') : (v || '…'));
    return fmt(rich ? esc(D.program.tpl) : D.program.tpl, { notice: w(n), press: w(p) });
  }

  /* ---------- sound (off by default) ---------- */
  let AC = null;
  function sfx(kind) {
    if (!ui.sound) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = AC.currentTime;
      const tone = (f, d, type, v, delay) => {
        const o = AC.createOscillator();
        const g = AC.createGain();
        o.type = type || 'triangle';
        o.frequency.value = f;
        g.gain.setValueAtTime(v || 0.05, t0 + (delay || 0));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + (delay || 0) + d);
        o.connect(g).connect(AC.destination);
        o.start(t0 + (delay || 0));
        o.stop(t0 + (delay || 0) + d + 0.03);
      };
      switch (kind) {
        case 'tap': tone(700, 0.06, 'triangle', 0.05); break;
        case 'install': tone(160, 0.09, 'square', 0.05); tone(1250, 0.05, 'triangle', 0.04, 0.1); tone(1500, 0.04, 'triangle', 0.03, 0.16); break;
        case 'type': tone(1500, 0.015, 'square', 0.012); break;
        case 'alert': tone(880, 0.12, 'sine', 0.05); tone(880, 0.12, 'sine', 0.05, 0.5); break;
        case 'ok': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.06, i * 0.09)); break;
        case 'err': tone(150, 0.25, 'sawtooth', 0.04); tone(110, 0.3, 'sawtooth', 0.04, 0.15); break;
        case 'flip': tone(330, 0.35, 'sine', 0.05); tone(660, 0.3, 'sine', 0.04, 0.3); break;
        default: break;
      }
    } catch (e) { /* звук не критичний */ }
  }

  /* ---------- toast ---------- */
  let toastTimer = 0;
  function toast(msg, ms) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 1800);
  }

  /* =====================================================================
     PULT (SVG)
     ===================================================================== */
  const isIn = {
    body: () => !!S.color,
    display: () => S.max >= 2,
    sensors: () => S.max >= 3,
    buttons: () => S.max >= 4,
    program: () => S.max >= 5,
    signal: () => S.max >= 5,
    stamp: () => !!S.testPassed
  };

  const DEFS = `
    <filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
    <radialGradient id="cap" cx=".35" cy=".3" r=".85">
      <stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
    <pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#2EE6C9" opacity=".08"/></pattern>
    <clipPath id="glass"><rect x="78" y="95" width="204" height="78" rx="7"/></clipPath>`;

  function screw(x, y, r) {
    r = r || 4;
    const a = (r - 1.6).toFixed(1);
    return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#0B0F1E" fill-opacity=".55"/><circle r="${(r - 1.1).toFixed(1)}" fill="#C9CEDD"/>` +
      `<g class="screw-x"><line x1="-${a}" y1="0" x2="${a}" y2="0" stroke="#4A5170" stroke-width="1.4"/><line x1="0" y1="-${a}" x2="0" y2="${a}" stroke="#4A5170" stroke-width="1.4"/></g></g>`;
  }
  const txt = (x, y, s, a) => `<text x="${x}" y="${y}" ${a || ''}>${s}</text>`;

  function pGhosts() {
    const g = `class="ghost" fill="${isIn.body() ? 'rgba(14,26,74,.45)' : 'none'}" stroke="#7FA6FF" stroke-width="2" stroke-dasharray="7 6"`;
    const lbl = (x, y, s) => txt(x, y, esc(s), `text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="600" letter-spacing="2" fill="${isIn.body() ? '#CFE0FF' : '#7FA6FF'}" opacity=".85"`);
    let h = '';
    if (!isIn.body()) {
      h += `<rect class="ghost" fill="none" stroke="#7FA6FF" stroke-width="2" x="50" y="46" width="260" height="380" rx="32"/><line class="ghost" stroke="#7FA6FF" stroke-width="2" x1="262" y1="44" x2="262" y2="21"/><circle class="ghost" fill="none" stroke="#7FA6FF" stroke-width="2" cx="262" cy="12" r="8"/>`;
    }
    if (!isIn.display()) h += `<rect ${g} x="70" y="88" width="220" height="92" rx="12"/>` + lbl(180, 138, D.pult.display);
    if (!isIn.sensors()) {
      h += `<rect ${g} x="66" y="204" width="228" height="32" rx="16"/>` + LED_X.map((x) => `<circle ${g} cx="${x}" cy="${LED_Y}" r="8"/>`).join('');
      h += lbl(180, 198, D.pult.sensors);
    }
    if (!isIn.program()) h += `<rect ${g} x="112" y="246" width="136" height="22" rx="6"/>` + lbl(180, 261, D.pult.programGhost);
    if (!isIn.buttons()) {
      h += PLACES.map((p) => `<circle ${g} cx="${BTN_X[p]}" cy="${BTN_Y}" r="28"/>` +
        txt(BTN_X[p], 358, place(p).emoji, 'text-anchor="middle" font-size="17" opacity=".5"')).join('');
    }
    if (!isIn.signal()) h += `<rect ${g} x="88" y="367" width="184" height="38" rx="19"/>` + lbl(180, 390, D.pult.signal);
    return h;
  }

  function pGlow(exp) {
    if (exp || !isIn.body()) return '';
    return `<rect x="46" y="42" width="268" height="388" rx="36" fill="none" stroke="#39E07A" stroke-width="12" filter="url(#blur)"/>`;
  }

  function pBody() {
    if (!isIn.body()) return '';
    const c = col();
    return `<rect x="57" y="54" width="260" height="380" rx="32" fill="#050A22" fill-opacity=".5"/>` +
      `<rect x="250" y="38" width="24" height="10" rx="3" fill="#14161F"/><rect x="259" y="16" width="6" height="26" rx="3" fill="#14161F"/>` +
      `<rect x="50" y="46" width="260" height="380" rx="32" fill="${c.hex}" stroke="#14161F" stroke-width="3"/>` +
      `<rect x="50" y="46" width="260" height="380" rx="32" fill="url(#sheen)"/>` +
      `<rect x="59" y="55" width="242" height="362" rx="25" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="2"/>` +
      screw(70, 66) + screw(290, 66) + screw(70, 406) + screw(290, 406);
  }

  function pAntled() {
    if (!isIn.body()) return '';
    const c = ui.glitch ? '#F0432E' : (S.testPassed ? '#39E07A' : '#2EE6C9');
    return `<circle cx="262" cy="12" r="13" fill="${c}" opacity=".4" filter="url(#blur)"/>` +
      `<circle class="core" cx="262" cy="12" r="7.5" fill="${c}" stroke="#14161F" stroke-width="2"/>` +
      `<circle cx="259.6" cy="9.6" r="2.2" fill="#fff" opacity=".8"/>`;
  }

  function pName() {
    const n = S.name.trim();
    if (!isIn.body() || !n) return '';
    const c = col();
    const t = esc(n.toUpperCase());
    const a = `text-anchor="middle" font-family="${MONO}" font-weight="700" font-size="13" letter-spacing="2"`;
    return txt(180, c.dark ? 75 : 77.3, t, `${a} fill="${c.dark ? '#000' : '#fff'}" fill-opacity=".35"`) + txt(180, 76.2, t, `${a} fill="${c.engrave}"`);
  }

  function pDisplay() {
    if (!isIn.display()) return '';
    return `<rect x="70" y="88" width="220" height="92" rx="12" fill="#14161F"/>` +
      `<rect x="78" y="95" width="204" height="78" rx="7" fill="#051030"/>` +
      `<rect x="78" y="95" width="204" height="78" rx="7" fill="url(#scan)"/>` +
      `<rect x="78" y="95" width="204" height="78" rx="7" fill="none" stroke="#2EE6C9" stroke-opacity=".35"/>` +
      screw(74, 91.5, 3.2) + screw(286, 91.5, 3.2) + screw(74, 176.5, 3.2) + screw(286, 176.5, 3.2);
  }

  function pDText(exp) {
    if (!isIn.display()) return '';
    const m = exp ? 'normal' : ui.dmode;
    const line = (y, s, extra) => txt(88, y, esc(s), `font-family="${MONO}" font-size="16" font-weight="600" fill="#2EE6C9" ${extra || ''}`);
    if (m === 'ok') {
      return txt(180, 147, '✓', `text-anchor="middle" font-family="${SANS}" font-size="46" font-weight="700" fill="#39E07A"`) +
        txt(180, 166, esc(D.pult.ok), `text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="700" letter-spacing="3" fill="#39E07A"`);
    }
    if (m === 'err') {
      return txt(180, 136, '⚠ ' + esc(D.pult.err), `text-anchor="middle" font-family="${MONO}" font-size="21" font-weight="700" fill="#F0432E"`) +
        txt(180, 158, esc(D.pult.errSub), `text-anchor="middle" font-family="${MONO}" font-size="10" font-weight="600" letter-spacing="2" fill="#F0432E"`);
    }
    if (m === 'alert') {
      const b = lab('bubbles', S.sel.bubbles[0]);
      return line(122, '📡 ' + D.pult.alert, 'data-type="1" fill="#FF9A3C"') + line(148, trunc(b, 19), 'data-type="1" fill="#FF9A3C"');
    }
    const em = S.sel.emotions.map((id) => opt('emotions', id)).filter(Boolean);
    if (!em.length) return txt(88, 140, '&gt; ', `font-family="${MONO}" font-size="16" fill="#2EE6C9"`) + txt(106, 140, '▌', `class="cursor" font-family="${MONO}" font-size="16" fill="#2EE6C9"`);
    return em.map((o, i) => line(118 + i * 23, o.emoji + ' ' + o.label, !exp && !ui.typed.has(o.id) ? `data-type="1" data-id="${o.id}"` : '')).join('');
  }

  function pDfx(exp) {
    if (exp || ui.dmode !== 'err' || !isIn.display()) return '';
    let h = '';
    for (let i = 0; i < 6; i++) {
      h += `<rect x="${i % 2 ? 60 : 92}" y="${97 + i * 13}" width="${150 + (i % 3) * 30}" height="${4 + (i % 3) * 2}" fill="${i % 2 ? '#2EE6C9' : '#F0432E'}" opacity=".5"/>`;
    }
    return `<g clip-path="url(#glass)"><g class="stripes">${h}</g></g>`;
  }

  function pSensors() {
    if (!isIn.sensors()) return '';
    const c = col();
    return txt(180, 199, esc(D.pult.sensors), `text-anchor="middle" font-family="${MONO}" font-size="9.5" font-weight="700" letter-spacing="3" fill="${c.ink}" fill-opacity=".8"`) +
      `<rect x="66" y="204" width="228" height="32" rx="16" fill="#14161F" fill-opacity=".88"/>` +
      `<line x1="240" y1="208" x2="240" y2="232" stroke="#46507A" stroke-width="1.5" stroke-dasharray="2 2"/>` +
      screw(78, 220, 3.2) + screw(282, 220, 3.2);
  }
  const ledLit = (i) => (i < 3 ? S.sel.triggers[i] : S.sel.bubbles[i - 3]);
  function pLed(i) {
    if (!isIn.sensors()) return '';
    const x = LED_X[i];
    const y = LED_Y;
    const c = i < 3 ? '#FFC629' : '#FF9A3C';
    let h = `<circle cx="${x}" cy="${y}" r="11" fill="#0B0F1E"/>`;
    if (ledLit(i)) {
      h += `<circle cx="${x}" cy="${y}" r="15" fill="${c}" opacity=".5" filter="url(#blur)"/><circle cx="${x}" cy="${y}" r="8" fill="${c}"/>` +
        `<circle cx="${x - 2.5}" cy="${y - 2.5}" r="2.4" fill="#fff" opacity=".85"/>`;
    } else {
      h += `<circle cx="${x}" cy="${y}" r="8" fill="#2A3150" stroke="#46507A" stroke-width="1.5"/>`;
    }
    return h;
  }

  function pProgram() {
    if (!isIn.program()) return '';
    const ok = !!(S.program.notice && S.program.press);
    const c = ok ? '#2EE6C9' : '#6B7391';
    return `<rect x="112" y="246" width="136" height="22" rx="6" fill="#14161F"/>` +
      (ok ? `<circle cx="124" cy="257" r="7" fill="#2EE6C9" opacity=".45" filter="url(#blur)"/>` : '') +
      `<circle cx="124" cy="257" r="3.6" fill="${c}"/>` +
      txt(187, 261, esc(D.pult.program), `text-anchor="middle" font-family="${MONO}" font-size="10" font-weight="700" letter-spacing="1.5" fill="${c}"`);
  }

  function pBtn(p) {
    if (!isIn.buttons()) return '';
    const x = BTN_X[p];
    const y = BTN_Y;
    const t = tech(S.buttons[p]);
    return `<circle cx="${x}" cy="${y + 4}" r="31" fill="#050A22" fill-opacity=".5"/><circle cx="${x}" cy="${y}" r="30" fill="#14161F"/>` +
      `<g class="cap"><circle cx="${x}" cy="${y}" r="25" fill="${t ? '#F3F4F7' : '#7C84A3'}"/><circle cx="${x}" cy="${y}" r="25" fill="url(#cap)"/>` +
      (t ? txt(x, y + 8.5, t.emoji, 'text-anchor="middle" font-size="24"')
        : txt(x, y + 6, '?', `text-anchor="middle" font-family="${MONO}" font-size="17" font-weight="700" fill="#14161F" fill-opacity=".55"`)) +
      `</g><circle class="hl" cx="${x}" cy="${y}" r="32.5" fill="none" stroke="#FFC629" stroke-width="4" opacity="0"/>` +
      txt(x, 358, place(p).emoji, 'text-anchor="middle" font-size="17"');
  }

  function pSignal() {
    if (!isIn.signal()) return '';
    const on = signalReady();
    return (on ? `<rect x="84" y="362" width="192" height="48" rx="24" fill="#F0432E" opacity=".6" filter="url(#blur)"/>` : '') +
      `<rect x="88" y="371" width="184" height="38" rx="19" fill="#050A22" fill-opacity=".5"/>` +
      `<rect x="88" y="367" width="184" height="38" rx="19" fill="${on ? '#F0432E' : '#5B6178'}" stroke="#14161F" stroke-width="3"/>` +
      `<rect x="98" y="371" width="164" height="9" rx="4.5" fill="#fff" opacity=".2"/>` +
      txt(180, 392, '📣 ' + esc(D.pult.signal), `text-anchor="middle" font-family="${MONO}" font-weight="700" font-size="15" letter-spacing="1.5" fill="${on ? '#FFFFFF' : '#BFC5D6'}"`);
  }

  function pStamp() {
    if (!isIn.stamp()) return '';
    return `<g transform="translate(44 12) rotate(-5)"><rect width="200" height="27" rx="5" fill="#0E1A4A" fill-opacity=".92" stroke="#39E07A" stroke-width="2.5"/>` +
      txt(100, 18, esc(D.pult.stamp), `text-anchor="middle" font-family="${MONO}" font-weight="700" font-size="11.5" fill="#39E07A"`) + '</g>';
  }

  function pCallouts(exp) {
    const cur = exp ? 0 : ({ s1: 1, s2: 2, s3: 3, s4: 4 }[S.step] || 0);
    const items = [[1, 134, 70], [2, 220, 66], [3, 306, 80], [4, 386, 88]];
    let h = items.map(([n, y, x2]) => {
      const done = S.max > n + 1;
      const isC = n === cur;
      const st = isC ? '#FFC629' : '#7FA6FF';
      return `<line x1="34" y1="${y}" x2="${x2}" y2="${y}" stroke="${st}" stroke-width="1.2" ${done || isC ? '' : 'stroke-dasharray="3 3"'}/>` +
        `<circle cx="${x2}" cy="${y}" r="2.4" fill="${st}"/>` +
        `<circle cx="24" cy="${y}" r="10" fill="${isC ? '#FFC629' : done ? '#7FA6FF' : '#0E1A4A'}" stroke="${st}" stroke-width="1.5"/>` +
        txt(24, y + 4, n, `text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="700" fill="${isC || done ? '#0E1A4A' : '#7FA6FF'}"`);
    }).join('');
    // розмірна лінія креслення
    h += `<g stroke="#7FA6FF" stroke-width="1" opacity=".7"><line x1="338" y1="46" x2="338" y2="426"/><line x1="332" y1="46" x2="344" y2="46"/><line x1="332" y1="426" x2="344" y2="426"/>` +
      `<path d="M338 46 l-3 8 h6z M338 426 l-3 -8 h6z" fill="#7FA6FF" stroke="none"/></g>` +
      txt(0, 0, esc(D.pult.height), `transform="translate(350 236) rotate(90)" text-anchor="middle" font-family="${MONO}" font-size="10" fill="#7FA6FF" opacity=".8"`);
    return h;
  }

  const LEAVES = {
    ghosts: pGhosts, glow: pGlow, body: pBody, name: pName, antled: pAntled,
    display: pDisplay, dtext: pDText, dfx: pDfx, sensors: pSensors,
    led0: () => pLed(0), led1: () => pLed(1), led2: () => pLed(2), led3: () => pLed(3), led4: () => pLed(4),
    program: pProgram,
    'btn-school': () => pBtn('school'), 'btn-home': () => pBtn('home'), 'btn-online': () => pBtn('online'),
    signal: pSignal, stamp: pStamp, callouts: pCallouts
  };

  function svgMarkup(exp) {
    const f = (k) => LEAVES[k](exp);
    const L = (k, cls, extra) => `<g id="L-${k}"${cls ? ` class="${cls}"` : ''}${extra || ''}>${f(k)}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440" ${exp ? 'width="720" height="880"' : 'id="pult" role="img"'}>` +
      `<defs>${DEFS}</defs>` +
      L('glow') +
      `<g id="W-body" class="part">${L('body')}${L('name')}${L('antled', 'antled')}</g>` +
      L('ghosts') +
      `<g id="W-display" class="part">${L('display')}${L('dtext')}${L('dfx')}</g>` +
      `<g id="W-sensors" class="part">${L('sensors')}${[0, 1, 2, 3, 4].map((i) => L('led' + i, 'led')).join('')}</g>` +
      `<g id="W-program" class="part">${L('program')}</g>` +
      `<g id="W-buttons" class="part">${PLACES.map((p) => L('btn-' + p, 'btn', ` data-place="${p}"`)).join('')}</g>` +
      `<g id="W-signal" class="part" data-signal="1">${L('signal')}</g>` +
      `<g id="W-stamp" class="part">${L('stamp')}</g>` +
      L('callouts') + '<g id="L-sparks"></g></svg>';
  }

  /* ---------- animation helpers ---------- */
  function anim(el, cls, ms) {
    if (typeof el === 'string') el = document.getElementById(el);
    if (!el) return;
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    clearTimeout(el['_t_' + cls]);
    el['_t_' + cls] = setTimeout(() => el.classList.remove(cls), ms || 900);
  }

  function sparks(points) {
    const g = document.getElementById('L-sparks');
    if (!g) return;
    points.forEach(([x, y]) => {
      let h = '';
      for (let i = 0; i < 9; i++) {
        const a = (Math.PI * 2 * i) / 9 + Math.random() * 0.5;
        const d = 14 + Math.random() * 16;
        h += `<circle class="spark" cx="${x}" cy="${y}" r="${(1.6 + Math.random() * 1.6).toFixed(1)}" fill="${i % 3 ? '#FFC629' : '#FFFFFF'}" style="--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px"/>`;
      }
      const el = document.createElementNS(NS, 'g');
      el.innerHTML = h;
      g.appendChild(el);
      setTimeout(() => el.remove(), 800);
    });
  }

  const SPARK_AT = {
    body: [[120, 426], [240, 426]],
    display: [[70, 134], [290, 134]],
    sensors: [[66, 220], [294, 220]],
    program: [[112, 257], [248, 257]],
    buttons: [[80, 306], [280, 306]],
    signal: [[88, 386], [272, 386]],
    stamp: [[60, 30], [236, 14]]
  };
  const INSTALL_DIR = { body: 'install', display: 'install', sensors: 'install-l', program: 'install', buttons: 'install-l', signal: 'install', stamp: 'install-l' };

  function installPart(part, delay) {
    setTimeout(() => {
      const el = document.getElementById('W-' + part);
      if (!el) return;
      anim(el, INSTALL_DIR[part], 900);
      setTimeout(() => {
        sparks(SPARK_AT[part]);
        sfx('install');
        anim(el, 'screwing', 800);
      }, 560);
      if (part === 'buttons') {
        PLACES.forEach((p, i) => setTimeout(() => anim('L-btn-' + p, 'press', 900), 900 + i * 260));
      }
    }, delay || 0);
  }

  const BOLT_COLORS = ['#FFC629', '#2EE6C9', '#F3F4F7', '#9B7BFF', '#FF9A3C'];
  function confetti(n) {
    const fx = $('#fx');
    if (!fx || !fx.animate) return;
    const r = fx.getBoundingClientRect();
    for (let i = 0; i < (n || 22); i++) {
      const s = document.createElement('span');
      s.className = 'bolt';
      const c = BOLT_COLORS[i % BOLT_COLORS.length];
      s.innerHTML = i % 2
        ? `<svg viewBox="0 0 20 20"><polygon points="10,1 18,5.5 18,14.5 10,19 2,14.5 2,5.5" fill="${c}" stroke="#14161F" stroke-width="1.5"/><circle cx="10" cy="10" r="3.5" fill="#0E1A4A"/></svg>`
        : `<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="${c}" stroke="#14161F" stroke-width="1.5"/><path d="M5 10h10M10 5v10" stroke="#14161F" stroke-width="2"/></svg>`;
      s.style.left = r.width / 2 + (Math.random() - 0.5) * 80 + 'px';
      s.style.top = r.height * 0.4 + 'px';
      fx.appendChild(s);
      const dx = (Math.random() - 0.5) * r.width * 0.95;
      const up = -40 - Math.random() * r.height * 0.3;
      const dy = r.height * (0.3 + Math.random() * 0.45);
      const rot = (Math.random() - 0.5) * 900;
      const a = s.animate([
        { transform: 'translate(0,0) rotate(0deg) scale(.5)', opacity: 1 },
        { transform: `translate(${dx * 0.55}px, ${up}px) rotate(${rot / 2}deg) scale(1)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(.9)`, opacity: 0 }
      ], { duration: 1500 + Math.random() * 600, easing: 'cubic-bezier(.25,.6,.4,1)' });
      a.onfinish = () => s.remove();
    }
  }

  function typewriter() {
    ui.typeTimers.forEach(clearInterval);
    ui.typeTimers = [];
    const els = document.querySelectorAll('#L-dtext [data-type]');
    let delay = 0;
    els.forEach((el) => {
      if (el.dataset.id) ui.typed.add(el.dataset.id);
      const full = chars(el.textContent);
      el.textContent = '';
      let i = 0;
      const start = setTimeout(() => {
        const t = setInterval(() => {
          i++;
          el.textContent = full.slice(0, i).join('');
          if (i % 2) sfx('type');
          if (i >= full.length) clearInterval(t);
        }, 45);
        ui.typeTimers.push(t);
      }, delay);
      ui.typeTimers.push(start);
      delay += full.length * 45 + 80;
    });
  }

  function snapshot() {
    return {
      inst: Object.fromEntries(Object.keys(isIn).map((k) => [k, isIn[k]()])),
      color: S.color,
      name: S.name,
      leds: [0, 1, 2, 3, 4].map((i) => !!ledLit(i)),
      btn: { ...S.buttons },
      prog: !!(S.program.notice && S.program.press),
      sig: signalReady()
    };
  }

  function updatePult() {
    const host = $('#pultHost');
    let dtextChanged = false;
    if (!host.firstChild) {
      if (!ui.prev) S.sel.emotions.forEach((id) => ui.typed.add(id));
      host.innerHTML = svgMarkup(false);
      Object.keys(LEAVES).forEach((k) => { ui.cache[k] = LEAVES[k](false); });
      dtextChanged = true;
    } else {
      Object.keys(LEAVES).forEach((k) => {
        const h = LEAVES[k](false);
        if (ui.cache[k] !== h) {
          ui.cache[k] = h;
          const el = document.getElementById('L-' + k);
          if (el) el.innerHTML = h;
          if (k === 'dtext') dtextChanged = true;
        }
      });
    }
    if (dtextChanged) typewriter();

    // постійні стани
    const svg = $('#pult');
    const testing = S.step === 's5';
    const sit = testing ? D.situations[S.test.idx] : null;
    svg.classList.toggle('okglow', testing && ui.phase === 'ok');
    svg.classList.toggle('tap-btns', S.step === 's3' || (testing && ui.phase === 'press'));
    const led3 = document.getElementById('L-led3');
    if (led3) led3.classList.toggle('alarm', testing && (ui.phase === 'press' || ui.phase === 'err'));
    PLACES.forEach((p) => {
      const el = document.getElementById('L-btn-' + p);
      if (!el) return;
      el.classList.toggle('sel', S.step === 's3' && ui.place === p);
      el.classList.toggle('pulse', testing && ui.phase === 'press' && sit && sit.place === p);
    });

    // одноразові анімації — порівняння зі знімком
    const snap = snapshot();
    const p = ui.prev;
    ui.prev = snap;
    if (!p) return;
    let d = 0;
    ['body', 'display', 'sensors', 'buttons', 'program', 'signal', 'stamp'].forEach((part) => {
      if (snap.inst[part] && !p.inst[part]) { installPart(part, d); d += 250; }
    });
    if (p.inst.body && snap.inst.body && p.color !== snap.color) { anim('W-body', 'pop', 600); sparks(SPARK_AT.body); }
    if (p.inst.sensors) {
      snap.leds.forEach((on, i) => { if (on && !p.leds[i]) anim('L-led' + i, 'pop', 600); });
    }
    if (p.inst.buttons) {
      PLACES.forEach((pl) => {
        if (snap.btn[pl] && snap.btn[pl] !== p.btn[pl]) { anim('L-btn-' + pl, 'press', 900); sparks([[BTN_X[pl], BTN_Y - 30]]); }
      });
    }
    if (p.inst.program && snap.prog && !p.prog) { anim('W-program', 'pop', 600); sparks(SPARK_AT.program); }
    if (p.inst.signal && snap.sig && !p.sig) { anim('W-signal', 'pop', 600); sparks(SPARK_AT.signal); sfx('install'); }
  }

  /* =====================================================================
     NAVIGATION
     ===================================================================== */
  function go(step, sub) {
    S.step = step;
    S.sub = sub || 0;
    S.max = Math.max(S.max, idx(step));
    if (step === 'final') S.editing = false;
    ui.customOpen = null;
    ui.sayForce = false;
    onEnter();
    save();
    render();
  }

  function onEnter() {
    clearTimeout(ui.phaseTimer);
    clearTimeout(ui.flipTimer);
    ui.glitch = false;
    ui.dmode = 'normal';
    ui.phase = null;
    if (S.step === 's3') {
      ui.place = PLACES.find((p) => !S.buttons[p]) || 'school';
    }
    if (S.step === 's4') {
      const n = S.program.notice;
      const valid = n && (n === 'custom' ? !!S.custom.bubbles : !!opt('bubbles', n));
      if (S.program.auto || !valid) {
        S.program.notice = S.sel.bubbles[0] || null;
        S.program.auto = true;
      }
    }
    if (S.step === 's5') {
      const t = S.test;
      if (t.done.every(Boolean)) {
        S.testPassed = true;
        ui.phase = 'passed';
      } else if (t.done[t.idx]) {
        ui.phase = 'ok';
        ui.dmode = 'ok';
      } else {
        startSituation();
      }
    }
    if (S.step === 'final') {
      ui.flipped = false;
      ui.flipTimer = setTimeout(() => {
        ui.flipped = true;
        renderStage();
        sfx('flip');
      }, 1100);
    }
  }

  function valid() {
    const s = S.sel;
    switch (S.step) {
      case 'intro': return !!S.color && !!S.name.trim();
      case 's1': return s.emotions.length >= 2 && s.emotions.length <= D.limits.emotions;
      case 's2': return S.sub === 0 ? s.triggers.length >= 1 : s.bubbles.length >= 1;
      case 's3': return PLACES.every((p) => !!S.buttons[p]);
      case 's4': return S.sub === 0 ? !!(lab('bubbles', S.program.notice) && S.program.press) : signalReady();
      default: return true;
    }
  }
  function needText() {
    const k = S.step === 's2' || S.step === 's4' ? S.step + (S.sub ? 'b' : 'a') : S.step;
    return D.need[k] || '';
  }
  const isLastSub = () => S.sub >= (SUBS[S.step] || 1) - 1;

  function next() {
    if (S.step === 'start') return go('intro');
    if (!valid()) return;
    if (!isLastSub()) return go(S.step, S.sub + 1);
    if (S.editing) return finishEdit();
    go(STEPS[idx(S.step) + 1]);
  }
  function back() {
    if (S.sub > 0) return go(S.step, S.sub - 1);
    const prev = STEPS[idx(S.step) - 1];
    if (!prev) return;
    go(prev, (SUBS[prev] || 1) - 1);
  }
  function resetTest() {
    S.testPassed = false;
    S.test = { idx: 0, done: [false, false, false] };
  }
  function finishEdit() {
    S.editing = false;
    const bad = PLACES.some((p) => !fits(S.buttons[p], p));
    if (bad || !S.testPassed) {
      resetTest();
      go('s5');
    } else {
      go('final');
    }
  }
  function editGoto(step) {
    closeOverlay();
    S.editing = S.max >= idx('final');
    if (step === 's5') resetTest();
    go(step);
  }

  /* ---------- test drive ---------- */
  function startSituation() {
    clearTimeout(ui.phaseTimer);
    ui.phase = 'show';
    ui.dmode = 'normal';
    ui.glitch = false;
    ui.phaseTimer = setTimeout(() => {
      ui.phase = 'press';
      ui.dmode = 'alert';
      sfx('alert');
      render();
    }, 1300);
  }
  function pressButton() {
    if (S.step !== 's5' || ui.phase !== 'press') return;
    const sit = D.situations[S.test.idx];
    const t = S.buttons[sit.place];
    anim('L-btn-' + sit.place, 'press', 900);
    if (fits(t, sit.place)) {
      ui.phase = 'ok';
      ui.dmode = 'ok';
      S.test.done[S.test.idx] = true;
      save();
      render();
      confetti(24);
      sfx('ok');
    } else {
      ui.phase = 'err';
      ui.dmode = 'err';
      ui.glitch = true;
      render();
      anim('pult', 'shake', 350);
      anim('L-antled', 'blink2', 2100);
      sfx('err');
    }
  }
  function replaceButton(id) {
    const sit = D.situations[S.test.idx];
    S.buttons[sit.place] = id;
    ui.phase = 'press';
    ui.dmode = 'alert';
    ui.glitch = false;
    save();
    render();
  }
  function testNext() {
    if (S.test.idx < 2) {
      S.test.idx++;
      save();
      startSituation();
      render();
      $('#panel').scrollTop = 0;
    } else {
      S.testPassed = true;
      ui.phase = 'passed';
      ui.dmode = 'normal';
      save();
      render();
      setTimeout(() => confetti(30), 700);
      sfx('ok');
    }
  }

  /* ---------- selections ---------- */
  function toggleMulti(g, id) {
    const arr = S.sel[g];
    const i = arr.indexOf(id);
    if (i >= 0) {
      arr.splice(i, 1);
      if (g === 'emotions') ui.typed.delete(id);
      return true;
    }
    if (arr.length >= D.limits[g]) {
      toast(fmt(D.ui.limit, { n: D.limits[g] }));
      return false;
    }
    arr.push(id);
    return true;
  }
  function pickSingle(g, id) {
    if (g === 'notice') { S.program.notice = id; S.program.auto = false; return; }
    if (g === 'press') { S.program.press = id; return; }
    S.sel[g] = id;
  }
  function customOk() {
    const g = ui.customOpen;
    const inp = $('#customIn');
    if (!g || !inp) return;
    const v = inp.value.trim().slice(0, 30);
    ui.customOpen = null;
    if (!v) return customRemove(g);
    S.custom[g] = v;
    if (Array.isArray(S.sel[g])) {
      if (!S.sel[g].includes('custom')) toggleMulti(g, 'custom');
    } else {
      S.sel[g] = 'custom';
    }
  }
  function customRemove(g) {
    g = g || ui.customOpen;
    ui.customOpen = null;
    if (!g) return;
    S.custom[g] = '';
    if (Array.isArray(S.sel[g])) S.sel[g] = S.sel[g].filter((x) => x !== 'custom');
    else if (S.sel[g] === 'custom') S.sel[g] = null;
    if (g === 'bubbles' && S.program.notice === 'custom') S.program.notice = S.sel.bubbles[0] || null;
  }

  /* =====================================================================
     RENDER
     ===================================================================== */
  function render() {
    renderTop();
    renderStage();
    renderPanel();
    renderActions();
    updatePult();
  }

  function renderTop() {
    const nodes = D.techMap.map((n, i) => {
      const si = idx(n.step);
      const done = S.max > si || S.step === 'final';
      const cur = S.step === n.step;
      const reach = S.step !== 'start' && S.max >= si;
      return (i ? `<i class="tm-line ${S.max > si - 1 && S.max >= si ? 'done' : ''}"></i>` : '') +
        `<button type="button" class="tm-node ${done ? 'done' : ''} ${cur ? 'current' : ''}" data-act="tm" data-id="${n.step}" ${reach && !cur ? '' : 'disabled'} aria-label="${esc((i + 1) + '. ' + n.label)}"${cur ? ' aria-current="step"' : ''}><span>${n.icon}</span><b>${i + 1}</b></button>`;
    }).join('');
    $('#techmap').innerHTML = nodes;
    const sb = $('#soundBtn');
    sb.textContent = ui.sound ? '🔊' : '🔇';
    sb.setAttribute('aria-pressed', String(ui.sound));
    sb.setAttribute('aria-label', ui.sound ? D.ui.soundOn : D.ui.soundOff);
    $('#menuBtn').setAttribute('aria-label', D.menu.title);
  }

  function stepNo() {
    const i = D.techMap.findIndex((n) => n.step === S.step);
    return i >= 0 ? i + 1 : 0;
  }

  function renderStage() {
    const n = S.name.trim();
    $('#tagModel').textContent = D.ui.model + ': ' + (n ? n.toUpperCase() : D.ui.noName);
    const no = stepNo();
    let st;
    let nm = '';
    if (S.step === 'start') st = D.ui.tagStart;
    else if (S.step === 'intro') { st = D.ui.tagIntro; nm = '▸ ' + D.intro.title.toUpperCase(); }
    else if (S.step === 'final') { st = D.ui.tagFinal; nm = '▸ ' + D.final.title.toUpperCase(); }
    else { st = fmt(D.ui.stepOf, { n: no }); nm = '▸ ' + D.techMap[no - 1].label.toUpperCase(); }
    $('#tagStep').textContent = st;
    $('#tagName').textContent = nm;
    $('#tagScale').textContent = D.ui.scale;

    const final = S.step === 'final';
    $('#app').classList.toggle('is-final', final);
    $('#card').classList.toggle('flipped', final && ui.flipped);
    $('#back').innerHTML = final ? backHTML() : '';

    const anySig = S.sel.now || S.sel.need || S.sel.back;
    const show = !final && ((S.step === 's4' && S.sub === 1 && anySig) || (S.step === 's5' && ui.phase === 'ok') || ui.sayForce);
    const say = $('#say');
    say.textContent = signalText();
    say.classList.toggle('show', !!show);
  }

  function planItems() {
    const P = D.plan;
    const em = S.sel.emotions.map((id) => opt('emotions', id)).filter(Boolean).map((o) => o.emoji + ' ' + o.label).join(', ');
    const tr = S.sel.triggers.map((id) => lab('triggers', id)).filter(Boolean).join(', ');
    const bb = S.sel.bubbles.map((id) => lab('bubbles', id)).filter(Boolean).join(', ');
    const bt = PLACES.map((p) => place(p).emoji + ' ' + (techLabel(S.buttons[p]) || '…')).join(' · ');
    return [
      { icon: P.feel.icon, parts: [[P.feel.label, em || '…']] },
      { icon: P.triggers.icon, parts: [[P.triggers.label, tr || '…'], [P.bubble, bb || '…']] },
      { icon: P.buttons.icon, parts: [[P.buttons.label, bt]] },
      { icon: P.program.icon, parts: [[P.program.label, programText(false)]] },
      { icon: P.signal.icon, parts: [[P.signal.label, signalText()]] }
    ];
  }

  function backHTML() {
    const c = col();
    return `<div class="plan" style="--c:${c.hex}"><div class="plan-head"><span class="mono">${esc(D.final.backTitle)}</span><b>${esc(S.name.trim())}</b></div>` +
      planItems().map((it) => `<div class="plan-item"><span class="pi-ic">${it.icon}</span><div>${it.parts.map(([l, v]) => `<b>${esc(l)}</b> ${esc(v)}`).join(' · ')}</div></div>`).join('') +
      (S.testPassed ? `<div class="plan-foot mono">${esc(D.pult.stamp)}</div>` : '') + '</div>';
  }

  /* ---------- panel pieces ---------- */
  function head(kicker, title, q, hint) {
    return `<div class="kicker">${esc(kicker)}</div><h2>${esc(title)}</h2>` +
      (q ? `<p class="q">${esc(q)}</p>` : '') + (hint ? `<p class="hint">${esc(hint)}</p>` : '');
  }
  const kick = () => fmt(D.ui.stepOf, { n: stepNo() }) + ' · ' + D.ui.detail + ' ' + stepNo();

  function chip(act, g, id, label, on, emoji, extraCls) {
    return `<button type="button" class="chip ${on ? 'on' : ''} ${extraCls || ''}" data-act="${act}" data-g="${g}" data-id="${esc(id)}" aria-pressed="${on}">` +
      (emoji ? `<span class="em">${emoji}</span>` : '') + `<span>${esc(label)}</span></button>`;
  }
  function customChip(g) {
    const has = !!S.custom[g];
    const short = g === 'now' || g === 'need' || g === 'back';
    const label = has ? S.custom[g] : (short ? D.ui.custom.ownShort : D.ui.custom.own);
    let h = chip('custom', g, 'custom', label, has && isSel(g, 'custom'), '✏️', 'chip-custom');
    if (ui.customOpen === g) {
      h += `<div class="custom-row"><input id="customIn" class="field" maxlength="30" autocomplete="off" enterkeyhint="done" placeholder="${esc(D.ui.custom.placeholder)}" value="${esc(S.custom[g])}">` +
        `<button type="button" class="small-btn" data-act="custom-ok">${esc(D.ui.custom.ok)}</button>` +
        (has ? `<button type="button" class="small-btn ghosty" data-act="custom-rm">${esc(D.ui.custom.remove)}</button>` : '') + '</div>';
    }
    return h;
  }
  function multiChips(g, withCustom) {
    return `<div class="chips">${D.options[g].map((o) => chip('toggle', g, o.id, o.label, isSel(g, o.id), o.emoji)).join('')}${withCustom ? customChip(g) : ''}</div>`;
  }
  function singleChips(g) {
    return `<div class="chips">${D.options[g].map((o) => chip('pick', g, o.id, o.label, S.sel[g] === o.id)).join('')}${customChip(g)}</div>`;
  }
  const counter = (g) => `<p class="count">${esc(fmt(D.ui.chosen, { n: S.sel[g].length, max: D.limits[g] }))}</p>`;

  const PANELS = {
    start() {
      return `<div class="kicker">${esc(D.start.kicker)}</div><h1>${esc(D.start.title)}</h1><p class="lead">${esc(D.start.subtitle)}</p>` +
        `<ul class="spec">${D.techMap.map((n, i) => `<li><i>${i + 1}</i><span>${n.icon}</span><span>${esc(n.label)}</span></li>`).join('')}</ul>`;
    },
    intro() {
      const I = D.intro;
      return head(I.kicker, I.title) +
        `<p class="q">${esc(I.colorQ)}</p><div class="swatches">${D.colors.map((c) =>
          `<button type="button" class="swatch ${S.color === c.id ? 'on' : ''}" style="--c:${c.hex}" data-act="color" data-id="${c.id}" aria-label="${esc(c.name)}" aria-pressed="${S.color === c.id}"></button>`).join('')}</div>` +
        `<p class="q">${esc(I.nameQ)}</p><div class="name-row"><input id="nameIn" class="field" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="${esc(I.namePlaceholder)}" value="${esc(S.name)}">` +
        `<span class="count" id="nameCount">${chars(S.name).length}/16</span></div>` +
        `<div class="chips" id="nameChips">${I.names.map((nm) => chip('namechip', 'name', nm, nm, S.name.trim() === nm)).join('')}</div>`;
    },
    s1() {
      const T = D.steps.s1;
      return head(kick(), T.title, T.q, T.hint) + multiChips('emotions', false) + counter('emotions');
    },
    s2() {
      const T = D.steps.s2;
      if (S.sub === 0) return head(kick(), T.title, T.qTriggers, T.hintTriggers) + multiChips('triggers', true) + counter('triggers');
      return head(kick(), T.title, T.qBubbles, T.hintBubbles) + multiChips('bubbles', true) + counter('bubbles');
    },
    s3() {
      const T = D.steps.s3;
      const pl = place(ui.place);
      return head(kick(), T.title, T.q, T.hint) +
        `<div class="places">${PLACES.map((p) => {
          const t = tech(S.buttons[p]);
          const x = place(p);
          return `<button type="button" class="place ${ui.place === p ? 'active' : ''} ${t ? 'set' : ''}" data-act="place" data-id="${p}" aria-pressed="${ui.place === p}">` +
            `<span class="pl-em">${x.emoji}</span><span class="pl-name">${esc(x.label)}</span><span class="pl-tech">${t ? t.emoji : '?'}</span></button>`;
        }).join('')}</div>` +
        `<p class="q">${esc(fmt(T.pick, { place: pl.emoji + ' ' + pl.label }))}</p>` +
        `<div class="chips">${D.options.techniques.map((t) => chip('tech', 'tech', t.id, t.label, S.buttons[ui.place] === t.id, t.emoji)).join('')}</div>`;
    },
    s4() {
      const T = D.steps.s4;
      if (S.sub === 0) {
        const mine = S.sel.bubbles.slice();
        const ids = mine.concat(D.options.bubbles.map((o) => o.id).filter((id) => !mine.includes(id)));
        const notice = ids.filter((id) => opt('bubbles', id)).map((id) => chip('pick', 'notice', id, lab('bubbles', id), S.program.notice === id)).join('');
        const techs = [];
        PLACES.forEach((p) => { if (S.buttons[p] && !techs.includes(S.buttons[p])) techs.push(S.buttons[p]); });
        if (S.program.press && !techs.includes(S.program.press)) techs.push(S.program.press);
        const press = techs.map((id) => { const t = tech(id); return chip('pick', 'press', id, t.label, S.program.press === id, t.emoji); }).join('');
        return head(kick(), T.title, T.programQ) +
          `<div class="phrase">${programText(true)}</div>` +
          `<p class="q">${esc(T.notice)}</p><div class="chips">${notice}</div>` +
          `<p class="q">${esc(T.press)}</p><div class="chips">${press}</div>`;
      }
      return head(kick(), T.signalQ, null, T.signalHint) +
        `<p class="formula">${esc(T.formula)}</p>` +
        D.signal.parts.map((p, i) => `<p class="q">${i + 1}. ${esc(p.label)}</p>${singleChips(p.key)}`).join('');
    },
    s5() {
      const T = D.steps.s5;
      const t = S.test;
      if (ui.phase === 'passed') {
        return head(fmt(D.ui.stepOf, { n: 5 }), T.title) +
          `<div class="passed">${esc(D.pult.stamp)}</div><p class="lead">${esc(T.passedText)}</p>` +
          `<button type="button" class="btn-primary btn-block btn-pulse" data-act="to-final">${esc(T.toFinal)}</button>`;
      }
      const sit = D.situations[t.idx];
      const pl = place(sit.place);
      const cur = tech(S.buttons[sit.place]);
      const bub = lab('bubbles', S.sel.bubbles[0]);
      let h = head(fmt(D.ui.stepOf, { n: 5 }) + ' · ' + fmt(T.sitOf, { n: t.idx + 1 }), T.title) +
        `<div class="dots">${[0, 1, 2].map((i) => `<i class="${t.done[i] ? 'done' : i === t.idx ? 'cur' : ''}"></i>`).join('')}</div>` +
        `<div class="sit"><div class="sit-place">${pl.emoji} ${esc(pl.label)}</div><p class="sit-text">${esc(sit.text)}</p></div>`;
      if (ui.phase === 'show') return h + `<p class="listen">${esc(T.listening)}</p>`;
      if (ui.phase !== 'ok') h += `<div class="alert">📡 ${esc(T.sensor)}<small>${esc(bub)}</small></div>`;
      if (ui.phase === 'press') {
        h += `<button type="button" class="btn-primary btn-block btn-pulse" data-act="press">${esc(T.press)}: ${pl.emoji} → ${cur ? cur.emoji + ' ' + esc(cur.label) : ''}</button>`;
      } else if (ui.phase === 'err') {
        const g = (sit.glitch && cur && sit.glitch[cur.id]) || T.glitchDefault;
        h += `<div class="glitch-box"><b>⚠ ${esc(T.glitchTitle)}</b><p>${esc(T.glitchLead + g)}</p></div>` +
          `<p class="q">${esc(T.chooseOther)}</p><div class="chips">${D.options.techniques.filter((x) => fits(x.id, sit.place) && (!cur || x.id !== cur.id))
            .map((x) => chip('replace', 'tech', x.id, x.label, false, x.emoji)).join('')}</div>`;
      } else if (ui.phase === 'ok') {
        h += `<div class="success-box"><b>✓ ${esc(T.okTitle)}</b><p>${esc(sit.success)}</p></div>` +
          (sit.tip ? `<div class="tip">${esc(T.onlineTip)}</div>` : '') +
          `<button type="button" class="btn-primary btn-block" data-act="test-next">${esc(t.idx < 2 ? T.next : T.finish)}</button>`;
      }
      return h;
    },
    final() {
      const F = D.final;
      return `<div class="final-grid">` +
        `<button type="button" class="btn-primary" data-act="save">${esc(F.save)}</button>` +
        `<button type="button" class="btn-sec" data-act="full">${esc(F.full)}</button>` +
        `<button type="button" class="btn-sec" data-act="flip">${esc(F.flip)}</button>` +
        `<button type="button" class="btn-sec" data-act="edit">${esc(F.edit)}</button></div>`;
    }
  };

  function renderPanel() {
    const p = $('#panel');
    const key = S.step + ':' + S.sub + ':' + (S.step === 's5' ? S.test.idx + ui.phase : '');
    const top = ui.panelKey === key ? p.scrollTop : 0;
    const active = document.activeElement;
    const keepName = active && active.id === 'nameIn' && ui.panelKey === key;
    if (keepName) return; // не перемальовуємо, поки дитина друкує назву
    p.innerHTML = PANELS[S.step]();
    const changed = ui.panelKey !== key;
    p.scrollTop = top;
    ui.panelKey = key;
    if (changed && S.step === 's5') {
      const target = p.querySelector('.glitch-box, .success-box, [data-act="press"]');
      if (target) setTimeout(() => target.scrollIntoView({ block: target.matches('[data-act]') ? 'end' : 'start', behavior: 'smooth' }), 350);
    }
    if (ui.customOpen) {
      const inp = $('#customIn');
      if (inp) {
        inp.focus({ preventScroll: true });
        inp.setSelectionRange(inp.value.length, inp.value.length);
        setTimeout(() => inp.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
      }
    }
  }

  function renderActions() {
    const a = $('#actions');
    if (S.step === 's5' || S.step === 'final') { a.innerHTML = ''; return; }
    if (S.step === 'start') {
      a.innerHTML = `<button type="button" class="btn-primary btn-pulse" data-act="next">${esc(D.start.button)}</button>`;
      return;
    }
    const ok = valid();
    const label = !ok ? needText() : (S.editing && isLastSub() ? D.ui.done : D.ui.next);
    a.innerHTML = `<button type="button" class="btn-sec" data-act="back" aria-label="${esc(D.ui.back)}">←</button>` +
      `<button type="button" class="btn-primary" data-act="next" ${ok ? '' : 'disabled'}>${esc(label)}</button>`;
  }

  /* ---------- overlays ---------- */
  function openOverlay(html) {
    const o = $('#overlay');
    o.innerHTML = html;
    o.classList.add('open');
  }
  function closeOverlay() {
    const o = $('#overlay');
    o.classList.remove('open');
    o.innerHTML = '';
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* ignore */ }
    }
  }
  function sheet(inner) {
    openOverlay(`<div class="backdrop" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true">${inner}</div>`);
  }
  function openMenu() {
    const M = D.menu;
    sheet(`<h3>${esc(M.title)}</h3>` +
      (S.max >= idx('s1') ? `<button type="button" class="btn-sec" data-act="edit">${esc(M.edit)}</button>` : '') +
      `<button type="button" class="btn-sec" data-act="restart">${esc(M.restart)}</button>` +
      `<button type="button" class="btn-sec" data-act="close">${esc(M.close)}</button>`);
  }
  function openEdit() {
    const M = D.menu;
    sheet(`<h3>${esc(M.editTitle)}</h3>` +
      M.editItems.filter((it) => S.max >= idx(it.step)).map((it) => `<button type="button" class="btn-sec" data-act="goto" data-id="${it.step}">${esc(it.label)}</button>`).join('') +
      `<button type="button" class="btn-sec" data-act="close">${esc(M.close)}</button>`);
  }
  function openRestart() {
    const M = D.menu;
    sheet(`<h3>${esc(M.confirmTitle)}</h3><p>${esc(M.confirmText)}</p>` +
      `<button type="button" class="btn-primary danger" data-act="restart-yes">${esc(M.confirmYes)}</button>` +
      `<button type="button" class="btn-sec" data-act="close">${esc(M.confirmNo)}</button>`);
  }
  function restart() {
    closeOverlay();
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    S = fresh();
    ui.prev = null;
    ui.typed = new Set();
    ui.cache = {};
    ui.glitch = false;
    ui.dmode = 'normal';
    ui.phase = null;
    clearTimeout(ui.phaseTimer);
    clearTimeout(ui.flipTimer);
    $('#pultHost').innerHTML = '';
    render();
    $('#panel').scrollTop = 0;
  }

  /* =====================================================================
     PNG CARD (canvas)
     ===================================================================== */
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    words.forEach((w) => {
      const tryL = cur ? cur + ' ' + w : w;
      if (ctx.measureText(tryL).width <= maxW || !cur) cur = tryL;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function loadImg(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
  }
  function corners(ctx, x, y, w, h) {
    ctx.strokeStyle = '#FFC629';
    ctx.lineWidth = 5;
    const s = 26;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * dy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + s * dx, cy);
      ctx.stroke();
    });
  }
  function drawBack(ctx, x, y, w, h) {
    const c = col();
    rr(ctx, x, y, w, h, 40);
    ctx.fillStyle = '#14161F';
    ctx.fill();
    ctx.lineWidth = 14;
    ctx.strokeStyle = c.hex;
    ctx.stroke();
    const pad = 48;
    const innerW = w - pad * 2;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFC629';
    ctx.font = `700 24px ${MONO}`;
    ctx.fillText(D.final.backTitle, x + pad, y + pad + 22);
    ctx.fillStyle = '#F3F4F7';
    ctx.font = `700 44px ${SANS}`;
    ctx.fillText(S.name.trim(), x + pad, y + pad + 76);
    ctx.strokeStyle = 'rgba(127,166,255,.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(x + pad, y + pad + 100);
    ctx.lineTo(x + w - pad, y + pad + 100);
    ctx.stroke();
    ctx.setLineDash([]);

    const items = planItems();
    const top = y + pad + 140;
    const avail = y + h - pad - 50 - top;
    let fs = 34;
    let layout = null;
    for (; fs >= 18; fs -= 2) {
      const lh = fs * 1.3;
      const hs = Math.round(fs * 0.78);
      let total = 0;
      const lay = items.map((it) => {
        const [first, ...rest] = it.parts;
        const body = first[1] + rest.map(([l, v]) => ' · ' + l + ' ' + v).join('');
        ctx.font = `500 ${fs}px ${SANS}`;
        const lines = wrap(ctx, body, innerW - 56);
        const hgt = hs * 1.4 + lines.length * lh + fs * 0.6;
        total += hgt;
        return { it, first, lines, hgt };
      });
      layout = { lay, lh, hs, fs };
      if (total <= avail) break;
    }
    let cy = top;
    layout.lay.forEach(({ it, first, lines, hgt }) => {
      ctx.font = `${layout.hs + 6}px ${SANS}`;
      ctx.fillStyle = '#F3F4F7';
      ctx.fillText(it.icon, x + pad, cy + layout.hs);
      ctx.font = `700 ${layout.hs}px ${MONO}`;
      ctx.fillStyle = '#2EE6C9';
      ctx.fillText(first[0].toUpperCase(), x + pad + 56, cy + layout.hs);
      ctx.font = `500 ${layout.fs}px ${SANS}`;
      ctx.fillStyle = '#F3F4F7';
      lines.forEach((ln, i) => ctx.fillText(ln, x + pad + 56, cy + layout.hs * 1.4 + (i + 1) * layout.lh - layout.lh * 0.25));
      cy += hgt;
    });
    if (S.testPassed) {
      ctx.save();
      ctx.translate(x + w - pad - 10, y + h - pad + 4);
      ctx.rotate(-0.06);
      ctx.font = `700 24px ${MONO}`;
      const tw = ctx.measureText(D.pult.stamp).width;
      ctx.strokeStyle = '#39E07A';
      ctx.lineWidth = 4;
      rr(ctx, -tw - 20, -34, tw + 28, 46, 8);
      ctx.stroke();
      ctx.fillStyle = '#39E07A';
      ctx.fillText(D.pult.stamp, -tw - 6, -2);
      ctx.restore();
    }
  }

  async function buildCanvas(vertical) {
    try { await document.fonts.ready; } catch (e) { /* ignore */ }
    const svg = svgMarkup(true);
    const img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    const pad = 60;
    const cardW = 820;
    const cardH = 1000;
    const top = 170;
    const W = vertical ? cardW + pad * 2 : cardW * 2 + pad * 3;
    const H = vertical ? top + cardH * 2 + pad * 2 : top + cardH + pad;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0E1A4A';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(127,166,255,.12)';
    ctx.lineWidth = 2;
    for (let gx = 0; gx <= W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = 0; gy <= H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

    ctx.fillStyle = '#7FA6FF';
    ctx.font = `600 ${vertical ? 20 : 24}px ${MONO}`;
    ctx.fillText(D.final.cardHeader, pad, 64);
    ctx.fillStyle = '#F3F4F7';
    ctx.font = `700 56px ${SANS}`;
    ctx.fillText(D.ui.model + ': ' + S.name.trim(), pad, 130);

    const fx = pad;
    const fy = top;
    const bx = vertical ? pad : pad * 2 + cardW;
    const by = vertical ? top + cardH + pad : top;
    // лицьовий бік
    ctx.strokeStyle = 'rgba(127,166,255,.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(fx, fy, cardW, cardH);
    corners(ctx, fx, fy, cardW, cardH);
    ctx.fillStyle = '#7FA6FF';
    ctx.font = `600 20px ${MONO}`;
    ctx.fillText(D.final.front, fx + 24, fy + 40);
    const ih = cardH - 90;
    const iw = ih * 360 / 440;
    ctx.drawImage(img, fx + (cardW - iw) / 2, fy + 60, iw, ih);
    // зворотний бік
    drawBack(ctx, bx, by, cardW, cardH);
    return cv;
  }

  function fileName() {
    const n = S.name.trim().replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '');
    return 'pult' + (n ? '-' + n : '') + '.png';
  }

  async function savePNG() {
    toast(D.final.saving, 3000);
    try {
      const cv = await buildCanvas(false);
      cv.toBlob((b) => {
        if (!b) { toast(D.final.saveError, 4000); return; }
        const url = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName();
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        toast(D.final.saved, 2500);
        sfx('ok');
      }, 'image/png');
    } catch (e) {
      toast(D.final.saveError, 4000);
    }
  }

  async function showFull() {
    openOverlay(`<div class="fs" id="fs"><div class="loading">${esc(D.final.saving)}</div><button type="button" class="btn-sec fs-close" data-act="close">${esc(D.final.close)}</button></div>`);
    const el = $('#fs');
    try {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch (e) { /* не всі браузери вміють — оверлей і так на весь екран */ }
    try {
      const vertical = window.innerHeight > window.innerWidth;
      const cv = await buildCanvas(vertical);
      const fs = $('#fs');
      if (!fs) return;
      const ld = fs.querySelector('.loading');
      const img = new Image();
      img.alt = S.name.trim();
      img.src = cv.toDataURL('image/png');
      if (ld) ld.replaceWith(img);
    } catch (e) {
      toast(D.final.saveError, 4000);
    }
  }

  /* =====================================================================
     EVENTS
     ===================================================================== */
  function onAct(act, el) {
    const id = el.dataset.id;
    const g = el.dataset.g;
    let tap = true;
    switch (act) {
      case 'next': next(); return;
      case 'back': back(); return;
      case 'tm': {
        if (S.max >= idx('final')) S.editing = true;
        go(id);
        return;
      }
      case 'color': S.color = id; break;
      case 'namechip': {
        S.name = id;
        save();
        render();
        anim('L-name', 'engrave', 800);
        sparks([[130, 72], [230, 72]]);
        sfx('tap');
        return;
      }
      case 'toggle': if (!toggleMulti(g, id)) tap = false; break;
      case 'pick': pickSingle(g, id); break;
      case 'custom': ui.customOpen = ui.customOpen === g ? null : g; break;
      case 'custom-ok': customOk(); break;
      case 'custom-rm': customRemove(); break;
      case 'place': ui.place = id; break;
      case 'tech': {
        S.buttons[ui.place] = id;
        const nextP = PLACES.find((p) => !S.buttons[p]);
        if (nextP) setTimeout(() => { ui.place = nextP; render(); }, 450);
        break;
      }
      case 'press': pressButton(); return;
      case 'replace': replaceButton(id); sfx('tap'); return;
      case 'test-next': testNext(); return;
      case 'to-final': go('final'); return;
      case 'flip':
        ui.flipped = !ui.flipped;
        renderStage();
        sfx('flip');
        return;
      case 'save': savePNG(); return;
      case 'full': showFull(); return;
      case 'edit': openEdit(); return;
      case 'goto': editGoto(id); return;
      case 'restart': openRestart(); return;
      case 'restart-yes': restart(); return;
      case 'close': closeOverlay(); return;
      default: return;
    }
    if (tap) sfx('tap');
    save();
    render();
  }

  function bind() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (el && !el.disabled) onAct(el.dataset.act, el);
    });

    $('#pultHost').addEventListener('click', (e) => {
      const b = e.target.closest('[data-place]');
      if (b) {
        const p = b.dataset.place;
        if (S.step === 's3') { ui.place = p; sfx('tap'); render(); return; }
        if (S.step === 's5' && ui.phase === 'press' && D.situations[S.test.idx].place === p) { pressButton(); return; }
      }
      const sg = e.target.closest('[data-signal]');
      if (sg && signalReady() && S.step !== 'final') {
        ui.sayForce = true;
        anim('W-signal', 'pop', 600);
        sfx('tap');
        renderStage();
        clearTimeout(ui.sayTimer);
        ui.sayTimer = setTimeout(() => { ui.sayForce = false; renderStage(); }, 3500);
      }
    });

    $('#panel').addEventListener('input', (e) => {
      if (e.target.id === 'nameIn') {
        const v = chars(e.target.value).slice(0, 16).join('');
        if (v !== e.target.value) e.target.value = v;
        S.name = v;
        $('#nameCount').textContent = chars(v).length + '/16';
        document.querySelectorAll('#nameChips .chip').forEach((c) => {
          const on = c.dataset.id === v.trim();
          c.classList.toggle('on', on);
          c.setAttribute('aria-pressed', String(on));
        });
        save();
        renderStage();
        renderActions();
        updatePult();
      }
    });
    $('#panel').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.target.id === 'customIn') { e.preventDefault(); onAct('custom-ok', e.target); }
      if (e.target.id === 'nameIn') { e.preventDefault(); e.target.blur(); }
    });
    $('#panel').addEventListener('focusout', (e) => {
      if (e.target.id === 'nameIn') setTimeout(() => { if (document.activeElement !== e.target) renderPanel(); }, 0);
    });

    $('#soundBtn').addEventListener('click', () => {
      ui.sound = !ui.sound;
      renderTop();
      sfx('tap');
    });
    $('#menuBtn').addEventListener('click', openMenu);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOverlay(); });
  }

  /* ---------- boot ---------- */
  fetch('data/konstruktor.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      D = d;
      document.title = D.meta.title;
      S = load();
      bind();
      onEnter();
      render();
    })
    .catch(() => {
      document.getElementById('app').innerHTML = '<p class="fatal">Не вдалося завантажити гру. Онови сторінку.</p>';
    });
})();
