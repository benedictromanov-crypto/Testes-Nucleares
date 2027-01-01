// Indices espelhados de game/state.blood
const S = {T:0,OVER:2,CAUSE:3,SCORE:4,SHIFT:5,ROD_SET:6,PUMP1:7,PUMP2:8,FEED:9,TURB:10,BORON_CMD:11,RELIEF:12,ECCS:13,SCRAM:14,
ROD:15,N:16,RHO:18,XENON:20,DECAY:21,TFUEL:22,TCOOL:23,PRESS:24,WATER:25,SGPRESS:26,SGLEVEL:27,BORON:28,TANK:29,VOID:30,FLOW:31,
MWE:32,DEMAND:33,CORE:34,H2:35,CONT:36,RELEASE:37,HP:38,REPAIR:44,REPAIR_T:45,EVENT:46,EVENT_SEQ:47,STUCK_RELIEF:50,STUCK_RODS:51,
MODE:52,FOCUS:53,THOUGHT:54,BARRIERS:55,SQUADS:56,INFECTED:58,WINDX:59,WINDY:60,POP:64,INF:448,WALL:832};
const W = 24, H = 16, PLANT = 196, LEN = 1600;
const $ = (q) => document.querySelector(q);
const $$ = (q) => [...document.querySelectorAll(q)];

const EVENTS = ['', 'Bomba 1 engasgou: sujeira no rotor.', 'Bomba 2 engasgou: alguém deixou um pandeiro na sucção.',
  'Bomba de alimentação do gerador de vapor quebrou!', 'Válvula de alívio TRAVADA ABERTA!', 'Mecanismo das barras emperrado!',
  'Turbina vibrando fora do compasso.', 'Roda de samba na sala de controle: o agente perdeu foco.', '',
  'EXPLOSÃO DE HIDROGÊNIO! A contenção rachou.', 'O NÚCLEO EXPLODIU.'];
const THOUGHTS = ['Tudo em ordem. Dá até para ouvir um cavaquinho ao longe.', 'Núcleo quente demais: SCRAM agora.',
  'Falta água no núcleo: ligar o resfriamento de emergência.', 'Pressão alta: abrir o alívio com cuidado.',
  'Reator desligado: esperar esfriar antes de religar.', 'Equipamento danificado: mandar a manutenção.',
  'Gerador de vapor secando: aumentar a alimentação.', 'Há zumbis na cidade: posicionar a equipe de fones.',
  'Potência fora da demanda: ajustar barras e turbina.'];
const PARTS = ['Bomba primária 1', 'Bomba primária 2', 'Alimentação (GV)', 'Turbina', 'Válvula de alívio', 'Barras'];
const SLIDERS = [[0, 'Barras retiradas', S.ROD_SET], [1, 'Bomba 1', S.PUMP1], [2, 'Bomba 2', S.PUMP2], [3, 'Alimentação do GV', S.FEED], [4, 'Válvula da turbina', S.TURB]];
// nome, leitura, formato, fracao da barra, nivel (0 ok, 1 atencao, 2 perigo)
const GAUGES = [
  ['Potência do núcleo', S.N, v => (v * 100).toFixed(0) + '%', v => v / 2, v => v > 1.25 ? 2 : v > 1.1 ? 1 : 0],
  ['Reatividade', S.RHO, v => (v * 1e5).toFixed(0) + ' pcm', v => .5 + v * 100, v => v > .004 ? 2 : v > .001 ? 1 : 0],
  ['Temp. combustível', S.TFUEL, v => v.toFixed(0) + ' °C', v => v / 2800, v => v > 1200 ? 2 : v > 1050 ? 1 : 0],
  ['Temp. refrigerante', S.TCOOL, v => v.toFixed(0) + ' °C', v => v / 400, v => v > 335 ? 2 : v > 318 ? 1 : 0],
  ['Pressão primária', S.PRESS, v => v.toFixed(0) + ' bar', v => v / 220, v => v > 178 ? 2 : v > 168 ? 1 : 0],
  ['Água no núcleo', S.WATER, v => (v * 100).toFixed(0) + '%', v => v, v => v < .7 ? 2 : v < .9 ? 1 : 0],
  ['Vazios (fervura)', S.VOID, v => (v * 100).toFixed(0) + '%', v => v, v => v > .05 ? 2 : v > 0 ? 1 : 0],
  ['Nível do GV', S.SGLEVEL, v => (v * 100).toFixed(0) + '%', v => v, v => v < .15 ? 2 : v < .3 ? 1 : 0],
  ['Xenônio', S.XENON, v => v.toFixed(2), v => v / 2, v => v > 1.4 ? 1 : 0],
  ['Boro', S.BORON, v => v.toFixed(0) + ' ppm', v => v / 2000, () => 0],
  ['Tanque de emergência', S.TANK, v => (v * 100).toFixed(0) + '%', v => v, v => v < .2 ? 2 : v < .5 ? 1 : 0],
  ['Dano do núcleo', S.CORE, v => v.toFixed(0) + '%', v => v / 100, v => v > 20 ? 2 : v > 0 ? 1 : 0],
  ['Contenção', S.CONT, v => v.toFixed(0) + '%', v => v / 100, v => v < 60 ? 2 : v < 100 ? 1 : 0],
];
const COLORS = ['var(--ok)', 'var(--warn)', 'var(--bad)'];

let wasm, ptr, s, speed = 1, tool = 'wall', running = false, seq = 0, lastThought = -1, muted = false, acc = 0, last = 0;
const cmd = (id, v) => { wasm.r_cmd(ptr, LEN, id, v); view(); paint(); };
const view = () => { s = new Float64Array(wasm.memory.buffer, ptr, LEN); };

async function boot() {
  const bytes = Uint8Array.from(atob(WASM_BASE64), c => c.charCodeAt(0));
  const { instance } = await WebAssembly.instantiate(bytes, {});
  wasm = instance.exports;
  wasm.__wasm_call_ctors?.();
  ptr = wasm.blood_alloc(LEN * 8, 16) >>> 0;
  build();
  reset();
  requestAnimationFrame(frame);
}

function reset() {
  wasm.r_reset(ptr, LEN, (Math.random() * 2e9) >>> 0);
  view(); seq = 0; lastThought = -1; $('#log').innerHTML = '';
  log('Turno 1 começou. A rede pede 1000 MW.');
  paint();
}

function log(text, cls = '') {
  const p = document.createElement('p');
  const t = s ? s[S.T] : 0;
  p.className = cls;
  p.textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} ${text}`;
  $('#log').prepend(p);
  while ($('#log').children.length > 60) $('#log').lastChild.remove();
}

function build() {
  $('#gauges').innerHTML = GAUGES.map((g, i) => `<div class="g"><div><span>${g[0]}</span><span id="gv${i}"></span></div><div class="bar"><i id="gb${i}"></i></div></div>`).join('') +
    '<div class="g"><div><span>Energia / demanda</span><span id="mw"></span></div></div>';
  $('#sliders').innerHTML = SLIDERS.map(([id, name]) => `<label>${name}<span id="sv${id}"></span><input type="range" min="0" max="100" id="sl${id}"></label>`).join('');
  SLIDERS.forEach(([id]) => $('#sl' + id).oninput = e => cmd(id, e.target.value / 100));
  $('#parts').innerHTML = PARTS.map((n, i) => `<div class="part"><span id="pn${i}">${n}</span><div class="bar"><i id="hp${i}"></i></div><button data-fix="${i}">🔧</button></div>`).join('');
  $$('[data-fix]').forEach(b => b.onclick = () => cmd(9, +b.dataset.fix));
  $$('[data-speed]').forEach(b => b.onclick = () => { speed = +b.dataset.speed; $$('[data-speed]').forEach(x => x.classList.toggle('on', x === b)); });
  $$('[data-boron]').forEach(b => b.onclick = () => cmd(5, +b.dataset.boron));
  $$('[data-mode]').forEach(b => b.onclick = () => cmd(12, +b.dataset.mode));
  $('#scram').onclick = () => cmd(8, s[S.SCRAM] > .5 ? 0 : 1);
  $('#relief').onclick = () => cmd(6, s[S.RELIEF] > .5 ? 0 : 1);
  $('#eccs').onclick = () => cmd(7, s[S.ECCS] > .5 ? 0 : 1);
  const pick = t => { tool = t; $('#toolWall').classList.toggle('on', t === 'wall'); $('#toolSquad').classList.toggle('on', t === 'squad'); };
  $('#toolWall').onclick = () => pick('wall');
  $('#toolSquad').onclick = () => pick('squad');
  $('#city').onclick = e => {
    const r = e.target.getBoundingClientRect();
    const x = Math.min(W - 1, Math.floor((e.clientX - r.left) / r.width * W));
    const y = Math.min(H - 1, Math.floor((e.clientY - r.top) / r.height * H));
    cmd(tool === 'wall' ? 10 : 11, y * W + x);
  };
  $('#start').onclick = () => {
    if (s[S.OVER] > 0) reset();
    $('#overlay').classList.add('hide'); running = true; audioStart();
  };
  $('#restart').onclick = () => { reset(); running = true; };
  $('#mute').onclick = () => { muted = !muted; $('#mute').textContent = muted ? '🔇 Mudo' : '🔊 Som'; };
  addEventListener('keydown', e => { if (e.code === 'Space' && running) { e.preventDefault(); $('#scram').click(); } });
}

function frame(now) {
  const dt = Math.min(.25, (now - last) / 1000 || 0);
  last = now;
  if (running && s[S.OVER] === 0) {
    acc += dt * speed * 10;
    const ticks = Math.floor(acc);
    if (ticks > 0) {
      const shift = s[S.SHIFT];
      wasm.r_step(ptr, LEN, ticks); acc -= ticks; view();
      if (s[S.SHIFT] !== shift) log(`Turno ${s[S.SHIFT] + 1}! A demanda vai mudar.`);
    }
    if (s[S.EVENT_SEQ] !== seq) { seq = s[S.EVENT_SEQ]; log(EVENTS[s[S.EVENT]], 'bad'); }
    if (s[S.MODE] > 0 && s[S.THOUGHT] !== lastThought) { lastThought = s[S.THOUGHT]; log('Agente: ' + THOUGHTS[lastThought], 'ai'); }
    if (s[S.OVER] > 0) finish();
  }
  paint();
  drawPlant(now / 1000);
  drawCity(now / 1000);
  requestAnimationFrame(frame);
}

function paint() {
  GAUGES.forEach(([, i, fmt, frac, level], k) => {
    $('#gv' + k).textContent = fmt(s[i]);
    const bar = $('#gb' + k);
    bar.style.width = Math.max(0, Math.min(1, frac(s[i]))) * 100 + '%';
    bar.style.background = COLORS[level(s[i])];
  });
  $('#mw').textContent = `${s[S.MWE].toFixed(0)} / ${s[S.DEMAND].toFixed(0)} MW`;
  SLIDERS.forEach(([id, , i]) => {
    const el = $('#sl' + id);
    if (document.activeElement !== el) el.value = Math.round(s[i] * 100);
    $('#sv' + id).textContent = id === 0 ? `${(s[S.ROD] * 100).toFixed(0)}% → ${(s[i] * 100).toFixed(0)}%` : (s[i] * 100).toFixed(0) + '%';
  });
  $('#scram').classList.toggle('on', s[S.SCRAM] > .5);
  $('#scram').textContent = s[S.SCRAM] > .5 ? 'SCRAM ATIVO — religar' : 'SCRAM (espaço)';
  $('#relief').classList.toggle('on', s[S.RELIEF] > .5);
  $('#eccs').classList.toggle('on', s[S.ECCS] > .5);
  $$('[data-boron]').forEach(b => b.classList.toggle('on', +b.dataset.boron === s[S.BORON_CMD]));
  $$('[data-mode]').forEach(b => b.classList.toggle('on', +b.dataset.mode === s[S.MODE]));
  $('#focus').style.width = s[S.FOCUS] + '%';
  $('#focusv').textContent = s[S.FOCUS].toFixed(0) + '%';
  $('#thought').textContent = s[S.MODE] > 0 ? '💭 ' + THOUGHTS[s[S.THOUGHT]] : 'Você está no comando.';
  PARTS.forEach((name, i) => {
    const hp = s[S.HP + i], bar = $('#hp' + i);
    bar.style.width = hp + '%';
    bar.style.background = COLORS[hp < 35 ? 2 : hp < 65 ? 1 : 0];
    const stuck = (i === 4 && s[S.STUCK_RELIEF] > .5) || (i === 5 && s[S.STUCK_RODS] > .5);
    const fixing = s[S.REPAIR] === i + 1;
    $('#pn' + i).textContent = name + (fixing ? ` (${Math.max(0, s[S.REPAIR_T]).toFixed(0)}s)` : stuck ? ' ⚠ travada' : '');
  });
  $('#shift').textContent = s[S.SHIFT] + 1;
  $('#clock').textContent = `${Math.floor(s[S.T] / 60)}:${String(Math.floor(s[S.T] % 60)).padStart(2, '0')}`;
  $('#score').textContent = s[S.SCORE].toFixed(0);
  $('#inf').textContent = (s[S.INFECTED] * 100).toFixed(1) + '%';
  $('#nwall').textContent = s[S.BARRIERS];
  $('#nsquad').textContent = s[S.SQUADS];
  const dirs = { '-1,-1': '↖', '0,-1': '↑', '1,-1': '↗', '-1,0': '←', '0,0': '•', '1,0': '→', '-1,1': '↙', '0,1': '↓', '1,1': '↘' };
  $('#wind').textContent = 'vento ' + dirs[`${s[S.WINDX]},${s[S.WINDY]}`];
}

function finish() {
  running = false;
  const won = s[S.OVER] === 1;
  $('#title').textContent = won ? '🏆 A cidade sobreviveu!' : s[S.CAUSE] === 2 ? '💥 O reator explodiu' : '🕺 A cidade virou uma roda de pagode';
  $('#text').innerHTML = `<p>Pontos: <b>${s[S.SCORE].toFixed(0)}</b><br>Zumbis pagodeiros: <b>${(s[S.INFECTED] * 100).toFixed(1)}%</b><br>Dano do núcleo: <b>${s[S.CORE].toFixed(0)}%</b></p>`;
  $('#start').textContent = 'Jogar de novo';
  $('#overlay').classList.remove('hide');
}

function box(g, x, y, w, h, fill, label) {
  g.fillStyle = fill; g.strokeStyle = '#8296a8'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.stroke();
  g.fillStyle = '#e6eef5'; g.font = '13px monospace'; g.textAlign = 'center'; g.fillText(label, x + w / 2, y + h + 16);
}

function pipe(g, pts, color, flow, t) {
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.strokeStyle = color; g.lineWidth = 9; g.stroke();
  g.setLineDash([6, 16]); g.lineDashOffset = -t * 70 * flow; g.strokeStyle = '#ffffffaa'; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
}

function drawPlant(t) {
  const g = $('#plant').getContext('2d');
  g.clearRect(0, 0, 760, 330);
  const hot = Math.max(0, Math.min(1, (s[S.TFUEL] - 400) / 1400));
  // contencao
  g.strokeStyle = s[S.CONT] > 60 ? '#5b7488' : '#ff4d5e'; g.lineWidth = 6;
  g.setLineDash(s[S.CONT] < 100 ? [30, (100 - s[S.CONT]) / 3] : []);
  g.beginPath(); g.moveTo(20, 305); g.lineTo(20, 110); g.ellipse(210, 110, 190, 102, 0, Math.PI, Math.PI * 2); g.lineTo(400, 305); g.closePath(); g.stroke(); g.setLineDash([]);
  pipe(g, [[150, 130], [270, 130], [270, 110]], '#b8452f', s[S.FLOW], t);
  pipe(g, [[270, 240], [220, 270], [150, 240]], '#2d6fb0', s[S.FLOW], t);
  // vaso
  box(g, 60, 80, 90, 190, '#14202c', 'REATOR');
  g.fillStyle = s[S.VOID] > .02 ? '#7fd8ff55' : '#3aa0ff55';
  g.fillRect(62, 82 + 186 * (1 - s[S.WATER]), 86, 186 * s[S.WATER]);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = s[S.CORE] > 50 ? '#ff4d5e' : `rgb(${80 + 175 * hot},${180 - 120 * hot},${90 - 60 * hot})`;
    const slump = s[S.CORE] / 100 * (20 + 9 * Math.sin(i * 7));
    g.fillRect(70 + i * 15, 160 + slump, 9, 90 - slump);
    g.fillStyle = '#c9d4de';
    g.fillRect(71 + i * 15, 70, 7, 20 + (1 - s[S.ROD]) * 150);
  }
  g.shadowColor = '#55ccff'; g.shadowBlur = 40 * s[S.N];
  g.fillStyle = `rgba(110,200,255,${Math.min(.5, s[S.N] * .25)})`; g.fillRect(68, 158, 74, 94); g.shadowBlur = 0;
  for (let i = 0; i < s[S.VOID] * 40; i++) {
    g.fillStyle = '#ffffffbb'; g.beginPath(); g.arc(68 + (i * 37) % 74, 255 - ((t * 60 + i * 23) % 150), 3, 0, 7); g.fill();
  }
  // gerador de vapor
  box(g, 270, 80, 90, 180, '#14202c', 'GER. VAPOR');
  g.fillStyle = '#3aa0ff88'; g.fillRect(272, 82 + 176 * (1 - s[S.SGLEVEL]), 86, 176 * s[S.SGLEVEL]);
  const steam = s[S.MWE] / 1000;
  pipe(g, [[315, 80], [315, 45], [510, 45], [510, 120]], '#8a98a5', steam, t);
  box(g, 465, 120, 100, 80, '#223140', 'TURBINA');
  g.save(); g.translate(515, 160); g.rotate(t * 8 * steam); g.strokeStyle = '#ffc043'; g.lineWidth = 5;
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.stroke(); } g.restore();
  box(g, 600, 135, 90, 50, '#223140', 'GERADOR');
  g.fillStyle = '#ffc043'; g.font = 'bold 18px monospace'; g.fillText(s[S.MWE].toFixed(0) + ' MW', 645, 166);
  pipe(g, [[515, 216], [515, 285], [370, 285], [370, 240], [360, 240]], '#2d6fb0', s[S.FEED] * (s[S.HP + 2] > 0), t);
  if (s[S.RELIEF] > .5 || s[S.STUCK_RELIEF] > .5) {
    for (let i = 0; i < 12; i++) { const p = (t * 1.5 + i / 12) % 1; g.fillStyle = `rgba(230,240,250,${1 - p})`; g.beginPath(); g.arc(180 + p * 40, 130 - p * 80, 4 + p * 12, 0, 7); g.fill(); }
  }
  if (s[S.RELEASE] > .001) {
    for (let i = 0; i < 14; i++) { const p = (t * .35 + i / 14) % 1; g.font = '20px serif'; g.globalAlpha = 1 - p; g.fillStyle = '#d36bff'; g.fillText('♪', 210 + p * 330 + 20 * Math.sin(p * 9 + i), 100 - p * 90 + i * 3); }
    g.globalAlpha = 1;
  }
  const danger = s[S.TFUEL] > 1200 || s[S.N] > 1.25 || s[S.CORE] > 20 || s[S.PRESS] > 178;
  if (danger && Math.floor(t * 3) % 2) { g.fillStyle = '#ff4d5e'; g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.fillText('⚠ PERIGO', 650, 60); }
}

function dancer(g, x, y, t, phase) {
  const beat = Math.sin(t * 10 + phase), sway = beat * 3;
  g.strokeStyle = '#8dff9a'; g.lineWidth = 2; g.beginPath();
  g.moveTo(x + sway, y - 4); g.lineTo(x - sway * .5, y + 4);
  g.lineTo(x - 4 - sway, y + 10); g.moveTo(x - sway * .5, y + 4); g.lineTo(x + 4, y + 10);
  g.moveTo(x - 6, y - beat * 4 - 1); g.lineTo(x + sway * .6, y - 1); g.lineTo(x + 6, y + beat * 4 - 1);
  g.stroke(); g.fillStyle = '#8dff9a'; g.beginPath(); g.arc(x + sway, y - 8, 3, 0, 7); g.fill();
}

function drawCity(t) {
  const g = $('#city').getContext('2d');
  for (let i = 0; i < W * H; i++) {
    const x = (i % W) * 32, y = Math.floor(i / W) * 32, pop = s[S.POP + i], inf = s[S.INF + i];
    g.fillStyle = pop === 0 ? '#12324d' : '#0f1720'; g.fillRect(x, y, 32, 32);
    if (pop > 0) {
      g.fillStyle = '#33475a';
      g.fillRect(x + 4, y + 18 - pop * 12, 10, 8 + pop * 12); g.fillRect(x + 18, y + 22 - pop * 8, 10, 4 + pop * 8);
      g.fillStyle = '#ffd96688'; g.fillRect(x + 7, y + 20, 3, 3);
      if (inf > .03) { g.fillStyle = `rgba(190,70,255,${inf * .6})`; g.fillRect(x, y, 32, 32); }
      if (inf > .25) dancer(g, x + 16, y + 17, t, i);
    }
    if (s[S.WALL + i] > .5) { g.fillStyle = '#ffc043'; g.fillRect(x + 2, y + 2, 28, 28); g.fillStyle = '#222'; for (let k = 6; k < 28; k += 8) g.fillRect(x + k, y + 2, 4, 28); }
  }
  const px = (PLANT % W) * 32, py = Math.floor(PLANT / W) * 32;
  g.fillStyle = '#c9d4de'; g.beginPath(); g.moveTo(px + 6, py + 30); g.quadraticCurveTo(px + 14, py + 16, px + 9, py + 2); g.lineTo(px + 24, py + 2); g.quadraticCurveTo(px + 19, py + 16, px + 27, py + 30); g.fill();
  g.fillStyle = '#111'; g.font = '14px serif'; g.textAlign = 'center'; g.fillText('☢', px + 16, py + 22);
}

// Pagode sintetizado na hora (composicao propria): surdo, pandeiro e cavaquinho.
let ac, noise, step = 0, nextNote = 0;
function audioStart() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  noise = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  nextNote = ac.currentTime + .1;
  setInterval(schedule, 60);
}
function tone(freq, at, dur, vol, type) {
  const o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  a.gain.setValueAtTime(vol, at); a.gain.exponentialRampToValueAtTime(.001, at + dur);
  o.connect(a).connect(ac.destination); o.start(at); o.stop(at + dur);
}
function schedule() {
  while (nextNote < ac.currentTime + .2) {
    const inf = s[S.INFECTED], level = muted || !running || speed === 0 ? 0 : Math.min(1, .15 + inf * 3);
    const k = step % 16, chord = [[262, 330, 440], [294, 349, 440], [247, 349, 392], [262, 330, 392]][Math.floor(step / 16) % 4];
    if (level > 0) {
      if (k % 4 === 0) tone(k % 8 === 4 ? 70 : 95, nextNote, k % 8 === 4 ? .4 : .18, .35 * level, 'sine');
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
      src.buffer = noise; f.type = 'highpass'; f.frequency.value = 6000;
      a.gain.setValueAtTime((k % 4 === 3 ? .2 : .07) * level, nextNote); a.gain.exponentialRampToValueAtTime(.001, nextNote + .05);
      src.connect(f).connect(a).connect(ac.destination); src.start(nextNote); src.stop(nextNote + .06);
      if ([0, 3, 6, 8, 10, 11, 14].includes(k)) chord.forEach((n, i) => tone(n * 2, nextNote + i * .012, .12, .045 * level, 'triangle'));
    }
    step++; nextNote += 60 / 100 / 4;
  }
}

boot().catch(e => { $('#text').textContent = 'Não foi possível carregar o simulador: ' + e.message; });
