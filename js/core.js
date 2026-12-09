/* ============================================================================
   ASEDIO INTEGRAL — núcleo
   Constantes, motor matemático (antiderivadas exactas), generación de flota,
   utilidades y sonido sintetizado. Sin librerías externas.
   ============================================================================ */
"use strict";

/* --------------------------------------------------------------- CONSTANTES */
const WORLD = { xMin: 0, xMax: 20, yMin: -3, yMax: 16 };
const INITIAL_ENERGY = 8000;
const MIN_COST = 1200;
const HIT_REWARD = 2200;
const PERFECT_BONUS = 600;
const ROCKET_SPEED = 9.5;
const TARGET_COUNT = 6;

const TECHS = [
  { id:"constante", label:"Constante", form:"k", cost:1200, color:"#35f0ff",
    example:"2", examples:["1","2","3","5"],
    tip:"El área crece como una recta: F(x) = k·x." },
  { id:"lineal", label:"Lineal", form:"ax + b", cost:2000, color:"#8dff5a",
    example:"x", examples:["x","2x","x + 1","x/2","3x - 2"],
    tip:"La antiderivada es una parábola: F(x) = (a/2)x² + bx." },
  { id:"inversa", label:"Inversa", form:"a/x", cost:2400, color:"#ff3df0",
    example:"2/x", examples:["1/x","2/x","3/x","1/x + 1"],
    tip:"La antiderivada incluye un logaritmo: F(x) = a·ln|x|." },
  { id:"raiz", label:"Raíz", form:"a√x", cost:2600, color:"#b38bff",
    example:"2sqrt(x)", examples:["sqrt(x)","2sqrt(x)","3sqrt(x)","sqrt(x) + 1"],
    tip:"√x = x^(1/2), así que F(x) = (2a/3)x^(3/2)." },
  { id:"cuadratica", label:"Cuadrática", form:"ax² + bx + c", cost:3000, color:"#ffb13d",
    example:"x^2", examples:["x^2","x^2 + 1","x^2 + x","2x^2","x^2 - 2x + 3"],
    tip:"La antiderivada es cúbica: sube un grado y divide." },
  { id:"cubica", label:"Cúbica", form:"ax³ + …", cost:3800, color:"#ff7a5c",
    example:"x^3", examples:["x^3","x^3 + x","2x^3","x^3 - 2x"],
    tip:"La antiderivada sube a grado 4. Úsala para trayectorias muy curvas." }
];

const TYPE_LABEL = {
  constante:"constante",
  lineal:"lineal (ax + b)",
  cuadratica:"cuadrática",
  cubica:"cúbica",
  inversa:"inversa (a/x)",
  raiz:"con raíz (a√x)",
  mixta:"mixta no permitida",
  otra:"no soportada"
};

/* ------------------------------------------------------------------ UTILES */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (n) => Math.round(n).toLocaleString("es-CO");
const fmtX = (x) => Number.isInteger(x) ? String(x) : x.toFixed(1);
const fmtY = (y) => Math.abs(y - Math.round(y)) < 1e-6 ? String(Math.round(y)) : y.toFixed(2);
const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function shuffle(arr){
  const a = arr.slice();
  for(let i = a.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ==========================================================================
   MOTOR MATEMÁTICO
   Gramática admitida (por término):
     k            constante
     ax + b       polinomio de grado 1
     ax^2 + bx+c  polinomios hasta grado 3
     a/x          potencia -1  -> logaritmo
     a*sqrt(x)    potencia 1/2 -> raíz
   ========================================================================== */
const ALLOWED_POWERS = [-1, 0, 0.5, 1, 2, 3];

function normalizeExpr(raw){
  return String(raw || "")
    .toLowerCase()
    .replace(/[−–—]/g, "-")
    .replace(/√/g, "sqrt")
    .replace(/·/g, "*")
    .replace(/,/g, ".")
    .replace(/\s+/g, "");
}

function splitTerms(expr){
  const parts = [];
  let cur = "";
  let prev = "";
  for(let i = 0; i < expr.length; i++){
    const ch = expr[i];
    if((ch === "+" || ch === "-") && i > 0 && !"^*/+-(.".includes(prev)){
      parts.push(cur);
      cur = ch;
    }else{
      cur += ch;
    }
    prev = ch;
  }
  parts.push(cur);
  return parts.filter(p => p.length > 0);
}

function coefVal(str){
  if(str === undefined || str === "" || str === "+") return 1;
  if(str === "-") return -1;
  const v = parseFloat(str);
  return Number.isFinite(v) ? v : null;
}

function parseTerm(raw){
  let s = raw.trim();
  if(!s) return null;
  if(s[0] === "+") s = s.slice(1);

  let m;

  // a/x   (también a/(x))
  m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)?)\/(?:\(x\)|x)$/);
  if(m){
    const c = coefVal(m[1]);
    return c === null ? null : { c, n:-1 };
  }

  // x/k
  m = s.match(/^([+-]?)x\/(\d+\.?\d*)$/);
  if(m){
    const sg = m[1] === "-" ? -1 : 1;
    const d = parseFloat(m[2]);
    if(!d) return null;
    return { c: sg / d, n:1 };
  }

  // a·sqrt(x)
  m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)?)\*?sqrt\(x\)$/);
  if(m){
    const c = coefVal(m[1]);
    return c === null ? null : { c, n:0.5 };
  }

  // a·x^n  |  a·x  |  x^n  |  x
  m = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+)?)\*?x(?:\^([+-]?\d+\.?\d*))?$/);
  if(m){
    const c = coefVal(m[1]);
    const n = m[2] === undefined ? 1 : parseFloat(m[2]);
    if(c === null || !Number.isFinite(n)) return null;
    return { c, n };
  }

  // constante
  m = s.match(/^[+-]?(?:\d+\.?\d*|\.\d+)$/);
  if(m) return { c: parseFloat(s), n:0 };

  return null;
}

function detectType(terms){
  const active = terms.filter(t => Math.abs(t.c) > 1e-12);
  if(!active.length) return "constante";
  const ns = active.map(t => t.n);
  const hasLog = ns.includes(-1);
  const hasSqrt = ns.includes(0.5);
  const hasPos = ns.some(n => n > 0 && Number.isInteger(n));

  if(hasLog) return (hasSqrt || hasPos) ? "mixta" : "inversa";
  if(hasSqrt) return hasPos ? "mixta" : "raiz";

  const max = Math.max(...ns);
  if(max === 0) return "constante";
  if(max === 1) return "lineal";
  if(max === 2) return "cuadratica";
  if(max === 3) return "cubica";
  return "otra";
}

/* Formato de coeficientes: enteros, fracciones simples o decimal corto. */
function fracOf(v){
  for(let d = 2; d <= 12; d++){
    const n = v * d;
    if(Math.abs(n - Math.round(n)) < 1e-7) return { n: Math.round(n), d };
  }
  return null;
}
function fmtNum(v){
  if(Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  const fr = fracOf(Math.abs(v));
  if(fr && Math.abs(fr.n) <= 99) return (v < 0 ? "-" : "") + fr.n + "/" + fr.d;
  return v.toFixed(3).replace(/\.?0+$/, "");
}
function termHtml(c, n){
  const a = Math.abs(c);
  if(n === 0) return fmtNum(a);

  let varPart;
  if(n === "log") varPart = "ln|x|";
  else if(n === 0.5) varPart = "√x";
  else if(n === 1) varPart = "x";
  else varPart = "x<sup>" + fmtNum(n) + "</sup>";

  if(Math.abs(a - 1) < 1e-9) return varPart;

  if(Math.abs(a - Math.round(a)) < 1e-9) return fmtNum(a) + varPart;

  const fr = fracOf(a);
  if(fr){
    if(fr.n === 1) return varPart + "/" + fr.d;
    return "(" + fr.n + "/" + fr.d + ")" + varPart;
  }
  return fmtNum(a) + varPart;
}

function termText(c, n){
  const a = Math.abs(c);
  if(n === 0) return fmtNum(a);
  let v;
  if(n === "log") v = "ln|x|";
  else if(n === 0.5) v = "sqrt(x)";
  else if(n === 1) v = "x";
  else v = "x^" + fmtNum(n);
  if(Math.abs(a - 1) < 1e-9) return v;
  if(Math.abs(a - Math.round(a)) < 1e-9) return fmtNum(a) + v;
  return fmtNum(a) + "*" + v;
}

function integrate(terms){
  const anti = [];
  for(const t of terms){
    if(Math.abs(t.c) < 1e-12) continue;
    if(t.n === -1) anti.push({ c:t.c, n:"log" });
    else{
      const n2 = t.n + 1;
      anti.push({ c: t.c / n2, n:n2 });
    }
  }

  let html = "";
  let text = "";
  let first = true;
  for(const a of anti){
    const sign = a.c < 0 ? "−" : (first ? "" : "+");
    const spacer = first ? "" : " ";
    html += spacer + sign + (sign ? " " : "") + termHtml(Math.abs(a.c), a.n);
    text += (first ? (a.c < 0 ? "-" : "") : (a.c < 0 ? " - " : " + ")) + termText(Math.abs(a.c), a.n);
    first = false;
  }
  if(!html) html = "0";
  if(!text) text = "0";

  const F = (x) => {
    let s = 0;
    for(const t of terms){
      if(t.n === -1) s += t.c * Math.log(Math.abs(x) || 1e-12);
      else s += (t.c / (t.n + 1)) * Math.pow(x, t.n + 1);
    }
    return s;
  };

  return { F, html, text, hasLog: terms.some(t => t.n === -1) };
}

function parseFormula(raw){
  const expr = normalizeExpr(raw);
  if(!expr) return { ok:false, error:"Escribe una función f(x)." };
  if(/[^0-9a-z+\-*/^().]/.test(expr)){
    return { ok:false, error:"Hay caracteres no válidos. Usa números, x, + − * / ^ ( ) y sqrt." };
  }
  if(/[a-wyz]/.test(expr.replace(/sqrt/g, "").replace(/x/g, ""))){
    return { ok:false, error:"Solo se admite la variable x (y sqrt)." };
  }

  const rawTerms = splitTerms(expr);
  const terms = [];
  for(const rt of rawTerms){
    const t = parseTerm(rt);
    if(!t){
      return { ok:false, error:'No pude interpretar "' + rt + '". Usa formas como 3, 2x, x^2, 1/x o sqrt(x).' };
    }
    if(!ALLOWED_POWERS.includes(t.n)){
      return { ok:false, error:"Potencia no soportada. Usa exponentes 0, 1, 2, 3, 1/x o sqrt(x)." };
    }
    if(!Number.isFinite(t.c)){
      return { ok:false, error:"Coeficiente no válido." };
    }
    terms.push(t);
  }
  if(!terms.length) return { ok:false, error:"Escribe una función f(x)." };

  const type = detectType(terms);
  const anti = integrate(terms);
  return {
    ok:true, terms, type, F:anti.F, antiHtml:anti.html, antiText:anti.text,
    hasLog:anti.hasLog
  };
}

/* ==========================================================================
   FLOTA DEL GUARDIÁN
   Cada nave se genera a partir de una solución conocida: así existe siempre
   al menos una f(x) sencilla que pasa exactamente por sus coordenadas.
   ========================================================================== */
const SOLUTION_POOL = [
  { tech:"constante",  f:"1" },
  { tech:"constante",  f:"2" },
  { tech:"constante",  f:"3" },
  { tech:"lineal",     f:"x" },
  { tech:"lineal",     f:"2x" },
  { tech:"lineal",     f:"3x" },
  { tech:"lineal",     f:"x + 1" },
  { tech:"lineal",     f:"x/2" },
  { tech:"cuadratica", f:"x^2" },
  { tech:"cuadratica", f:"x^2 + 1" },
  { tech:"inversa",    f:"1/x" },
  { tech:"inversa",    f:"2/x" },
  { tech:"raiz",       f:"sqrt(x)" },
  { tech:"raiz",       f:"2sqrt(x)" }
];

function evalSolution(f, x){
  const p = parseFormula(f);
  return p.ok ? p.F(x) : null;
}

const TARGET_KINDS = ["drone","sentinel","drone","core","sentinel","drone"];

function makeTarget(solution, x, kind, id){
  const y = evalSolution(solution.f, x);
  if(y === null || !Number.isFinite(y)) return null;
  const r = kind === "core" ? 1.25 : kind === "sentinel" ? 1.0 : 0.9;
  return {
    id, x, y, r, kind, solution, alive:true,
    phase: Math.random() * Math.PI * 2,
    born: performance.now()
  };
}

function generateTargets(){
  const targets = [];
  let nextId = 1;

  // Nave de bienvenida: (4, 8) se resuelve con f(x) = x.
  const seed = makeTarget({ tech:"lineal", f:"x" }, 4, "drone", nextId++);
  if(seed) targets.push(seed);

  const tryFill = (maxAttempts, minDx, minDist) => {
    const pool = shuffle(SOLUTION_POOL);
    let attempts = 0;
    while(targets.length < TARGET_COUNT && attempts < maxAttempts){
      attempts++;
      const sol = pick(pool);
      const x = 3 + Math.floor(Math.random() * 14); // 3 .. 16
      const y = evalSolution(sol.f, x);
      if(y === null || !Number.isFinite(y)) continue;
      if(y < 2.2 || y > 14.2) continue;
      if(targets.some(t => Math.abs(t.x - x) < minDx || dist2(t.x, t.y, x, y) < minDist)) continue;
      const kind = TARGET_KINDS[targets.length % TARGET_KINDS.length];
      const t = makeTarget(sol, x, kind, nextId++);
      if(t) targets.push(t);
    }
  };

  tryFill(900, 1.2, 3.0);
  tryFill(1400, 0.8, 2.2);

  // Relleno de seguridad con posiciones verificadas entre sí.
  const fallback = [
    { f:"1",   tech:"constante", x:7,  kind:"sentinel" },
    { f:"2/x", tech:"inversa",   x:10, kind:"drone" },
    { f:"1",   tech:"constante", x:12, kind:"sentinel" },
    { f:"x",   tech:"lineal",    x:5,  kind:"core" },
    { f:"1/x", tech:"inversa",   x:14, kind:"drone" },
    { f:"1",   tech:"constante", x:16, kind:"sentinel" }
  ];
  for(const fb of fallback){
    if(targets.length >= TARGET_COUNT) break;
    const y = evalSolution(fb.f, fb.x);
    if(y === null || y < 2.2 || y > 14.2) continue;
    if(targets.some(t => Math.abs(t.x - fb.x) < 0.9 || dist2(t.x, t.y, fb.x, y) < 2.0)) continue;
    const t = makeTarget({ tech:fb.tech, f:fb.f }, fb.x, fb.kind, nextId++);
    if(t) targets.push(t);
  }

  return targets.slice(0, TARGET_COUNT);
}

/* ==========================================================================
   SONIDO SINTETIZADO (WebAudio)
   ========================================================================== */
let soundEnabled = true;
let actx = null;

function audioCtx(){
  if(!soundEnabled) return null;
  try{
    if(!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if(actx.state === "suspended") actx.resume();
    return actx;
  }catch(e){ return null; }
}

function tone(freq, dur, type, vol, delay, slideTo){
  const ctx = audioCtx();
  if(!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if(slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.03);
}

function noiseBurst(dur, vol, freq){
  const ctx = audioCtx();
  if(!ctx) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for(let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(freq || 1200, ctx.currentTime);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(filter); filter.connect(g); g.connect(ctx.destination);
  src.start();
}

const SFX = {
  click(){ tone(520, 0.05, "triangle", 0.05); },
  select(){ tone(700, 0.06, "sine", 0.05); tone(980, 0.07, "sine", 0.035, 0.05); },
  turn(){ tone(392, 0.1, "sine", 0.06); tone(587, 0.14, "sine", 0.05, 0.1); },
  charge(){ tone(180, 0.62, "sawtooth", 0.045, 0, 760); },
  launch(){ noiseBurst(0.35, 0.14, 2400); tone(280, 0.28, "sawtooth", 0.04, 0, 90); },
  hit(){
    tone(880, 0.12, "sine", 0.09);
    tone(1320, 0.18, "sine", 0.07, 0.08);
    tone(1760, 0.25, "sine", 0.05, 0.17);
    noiseBurst(0.25, 0.16, 900);
  },
  perfect(){
    tone(1046, 0.1, "sine", 0.08);
    tone(1318, 0.12, "sine", 0.07, 0.08);
    tone(1568, 0.2, "sine", 0.06, 0.16);
  },
  miss(){
    tone(240, 0.18, "triangle", 0.06, 0, 150);
    tone(150, 0.3, "triangle", 0.05, 0.12, 90);
  },
  win(){
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.32, "sine", 0.07, i * 0.1));
  },
  lose(){
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.38, "triangle", 0.07, i * 0.12));
  }
};

function playSfx(name){
  if(!soundEnabled) return;
  const fn = SFX[name];
  if(fn) fn();
}
