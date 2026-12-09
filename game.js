/* ============================================================================
   ASEDIO INTEGRAL — lógica de partida
   Turnos, economía, validación, IA, registro y arranque.
   ============================================================================ */
"use strict";

const state = {
  mode: "2p",
  phase: "menu",          // menu | aim | charging | flying | resolved | ended
  turn: 0,
  round: 1,
  teams: [],
  targets: [],
  selectedTarget: null,
  selectedTech: null,
  formula: "",
  parsed: null,
  assist: true,
  sound: true,
  is3d: true,
  rocket: null,
  lastTrail: null,
  lastTrailTeam: 0,
  particles: [],
  texts: [],
  shake: 0,
  phaseUntil: 0,
  lastShot: null,
  log: [],
  last: 0,
  lastMini: 0,
  cpuTimer: null,
  bannerTimer: null,
  toastTimer: null,
  transferTimer: null
};

let el = {};

/* ------------------------------------------------------------------ ARRANQUE */
function init(){
  el = {
    round: document.getElementById("roundLabel"),
    teamCards: document.getElementById("teamCards"),
    cards: [],
    turnName: document.getElementById("turnName"),
    phaseLabel: document.getElementById("phaseLabel"),
    techRow: document.getElementById("techRow"),
    formula: document.getElementById("formula"),
    launchBtn: document.getElementById("launchBtn"),
    validation: document.getElementById("validation"),
    cost: document.getElementById("costLabel"),
    antiderivative: document.getElementById("antiderivative"),
    examples: document.getElementById("examples"),
    areaLabel: document.getElementById("areaLabel"),
    tip: document.getElementById("tipLine"),
    targetList: document.getElementById("targetList"),
    radar: document.getElementById("radar"),
    toast: document.getElementById("toast"),
    banner: document.getElementById("banner"),
    bannerMain: document.getElementById("bannerMain"),
    bannerSub: document.getElementById("bannerSub"),
    intro: document.getElementById("intro"),
    help: document.getElementById("help"),
    end: document.getElementById("end"),
    endEyebrow: document.getElementById("endEyebrow"),
    endTitle: document.getElementById("endTitle"),
    endWinner: document.getElementById("endWinner"),
    endReason: document.getElementById("endReason"),
    endStats: document.getElementById("endStats"),
    soundBtn: document.getElementById("soundBtn"),
    assistBtn: document.getElementById("assistBtn"),
    viewBtn: document.getElementById("viewBtn")
  };

  state.teams = makeTeams("4p");
  state.targets = generateTargets();
  state.parsed = null;

  initCanvas();
  buildTechCards();
  buildTeamCards();
  bindEvents();
  updateAll();
  renderMiniGraph(performance.now());

  state.last = performance.now();
  requestAnimationFrame(loop);
}

const TEAM_DEFS = [
  { name:"Escuadrón Azul",    short:"Azul",    color:"#35f0ff", rgb:"53,240,255" },
  { name:"Escuadrón Magenta", short:"Magenta", color:"#ff3df0", rgb:"255,61,240" },
  { name:"Escuadrón Verde",   short:"Verde",   color:"#8dff5a", rgb:"141,255,90" },
  { name:"Escuadrón Ámbar",   short:"Ámbar",   color:"#ffb13d", rgb:"255,177,61" }
];

function makeTeams(mode){
  const count = mode === "4p" ? 4 : 2;
  return TEAM_DEFS.slice(0, count).map((d, i) => ({
    ...d,
    name: mode === "cpu" && i === 1 ? "CPU · Magenta" : d.name,
    energy: INITIAL_ENERGY,
    hits: 0, shots: 0, perfect: 0,
    alive: true,
    cpu: mode === "cpu" && i === 1
  }));
}

function buildTeamCards(){
  el.teamCards.innerHTML = "";
  el.cards = state.teams.map((t) => {
    const card = document.createElement("div");
    card.className = "team-card";
    card.style.setProperty("--team-color", t.color);
    card.innerHTML =
      '<span class="team-dot"></span>' +
      '<span class="team-name"></span>' +
      '<span class="team-metric"><b class="t-energy">0</b> ⚡</span>' +
      '<span class="team-metric">Impactos <b class="t-hits">0</b></span>';
    card.querySelector(".team-name").textContent = t.short;
    el.teamCards.appendChild(card);
    return {
      card,
      energy: card.querySelector(".t-energy"),
      hits: card.querySelector(".t-hits")
    };
  });
}

function bindEvents(){
  document.getElementById("start4p").addEventListener("click", () => startBattle("4p"));
  document.getElementById("start2p").addEventListener("click", () => startBattle("2p"));
  document.getElementById("startCpu").addEventListener("click", () => startBattle("cpu"));
  document.getElementById("introHelp").addEventListener("click", openHelp);
  document.getElementById("helpBtn").addEventListener("click", openHelp);
  document.getElementById("endHelp").addEventListener("click", openHelp);
  document.getElementById("closeHelp").addEventListener("click", closeHelp);
  document.getElementById("playAgain").addEventListener("click", () => startBattle(state.mode));
  document.getElementById("downloadLog").addEventListener("click", downloadLog);
  document.getElementById("resetBtn").addEventListener("click", () => {
    if(state.phase === "menu") return;
    startBattle(state.mode);
  });

  el.soundBtn.addEventListener("click", () => {
    state.sound = !state.sound;
    soundEnabled = state.sound;
    el.soundBtn.textContent = state.sound ? "🔊" : "🔇";
    el.soundBtn.classList.toggle("off", !state.sound);
    if(state.sound) playSfx("click");
  });

  el.viewBtn.addEventListener("click", () => {
    state.is3d = !state.is3d;
    el.viewBtn.textContent = "Vista: " + (state.is3d ? "3D" : "2D");
    el.viewBtn.classList.toggle("off", !state.is3d);
    playSfx("click");
    showToast(state.is3d ? "Cámara 3D activada" : "Cámara 2D activada");
  });

  el.assistBtn.addEventListener("click", () => {
    state.assist = !state.assist;
    el.assistBtn.textContent = "Asistencia: " + (state.assist ? "ON" : "OFF");
    el.assistBtn.classList.toggle("off", !state.assist);
    playSfx("click");
    renderMiniGraph(performance.now());
    updateAreaLabel();
  });

  document.getElementById("radarToggle").addEventListener("click", () => {
    el.radar.classList.toggle("collapsed");
    document.getElementById("radarToggle").textContent = el.radar.classList.contains("collapsed") ? "+" : "−";
    playSfx("click");
  });

  el.formula.addEventListener("input", refreshFormula);
  el.formula.addEventListener("keydown", (e) => {
    if(e.key === "Enter" && !e.shiftKey){
      e.preventDefault();
      launch();
    }
  });
  el.launchBtn.addEventListener("click", () => launch());

  document.addEventListener("keydown", (e) => {
    if(e.key === "Escape"){
      if(!el.help.classList.contains("hidden")) closeHelp();
      return;
    }
    if(!el.help.classList.contains("hidden") || !el.intro.classList.contains("hidden")) return;
    if(e.target === el.formula) return;

    if(e.key >= "1" && e.key <= "6" && humanCanAct()){
      const tech = TECHS[Number(e.key) - 1];
      if(tech) selectTech(tech.id);
    }
  });

  scene.addEventListener("click", (e) => {
    if(state.phase !== "aim" && state.phase !== "menu") return;
    const rect = scene.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best = null, bd = Infinity;
    for(const t of state.targets){
      const s = worldToScreen(t.x, t.y);
      const d = Math.hypot(mx - s.x, my - s.y);
      if(d < Math.max(26, view.scale * t.r + 14) && d < bd){ bd = d; best = t; }
    }
    if(best) selectTarget(best.id);
  });

  scene.addEventListener("mousemove", (e) => {
    const rect = scene.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let near = false;
    for(const t of state.targets){
      const s = worldToScreen(t.x, t.y);
      if(Math.hypot(mx - s.x, my - s.y) < Math.max(26, view.scale * t.r + 14)){ near = true; break; }
    }
    scene.style.cursor = near ? "pointer" : "crosshair";
  });
}

/* ---------------------------------------------------------------- BUCLE */
function loop(now){
  const dt = Math.min(0.05, Math.max(0, (now - state.last) / 1000));
  state.last = now;

  update(dt, now);
  drawFrame(now);

  if(now - state.lastMini > 80){
    renderMiniGraph(now);
    updateAreaLabel();
    state.lastMini = now;
  }
  requestAnimationFrame(loop);
}

function update(dt, now){
  // partículas
  for(const p of state.particles){
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= (p.gravity || 0) * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter(p => p.life > 0);

  // textos flotantes
  for(const t of state.texts) t.life -= dt;
  state.texts = state.texts.filter(t => t.life > 0);

  // sacudida
  if(state.shake > 0) state.shake = Math.max(0, state.shake - dt * 38);

  if(state.phase === "charging" && now >= state.phaseUntil){
    startFlight(now);
    return;
  }

  if(state.phase === "flying"){
    updateFlight(dt, now);
    return;
  }

  if(state.phase === "resolved" && now >= state.phaseUntil){
    nextTurn(now);
  }
}

/* ---------------------------------------------------------------- PARTIDA */
function startBattle(mode){
  clearTimeout(state.cpuTimer);
  clearTimeout(state.transferTimer);

  state.mode = mode;
  state.phase = "aim";
  state.turn = 0;
  state.round = 1;
  state.teams = makeTeams(mode);
  state.targets = generateTargets();
  state.selectedTarget = null;
  state.selectedTech = null;
  state.formula = "";
  state.parsed = null;
  state.rocket = null;
  state.lastTrail = null;
  state.particles = [];
  state.texts = [];
  state.shake = 0;
  state.log = [];
  state.lastShot = null;

  el.formula.value = "";
  el.intro.classList.add("hidden");
  el.help.classList.add("hidden");
  el.end.classList.add("hidden");

  const narrow = window.innerWidth < 880;
  el.radar.classList.toggle("collapsed", narrow);
  document.getElementById("radarToggle").textContent = narrow ? "+" : "−";

  buildTeamCards();
  resizeAll();
  window.scrollTo({ top:0, behavior:"smooth" });
  updateAll();
  showToast("Turno: " + currentTeam().name);
  playSfx("turn");
  setTimeout(() => { if(humanCanAct()) el.formula.focus(); }, 120);
  if(currentTeam().cpu) scheduleCPU();
}

function currentTeam(){ return state.teams[state.turn]; }
function humanCanAct(){
  return state.phase === "aim" && !currentTeam().cpu;
}

function buildTechCards(){
  el.techRow.innerHTML = "";
  TECHS.forEach((t, i) => {
    const b = document.createElement("button");
    b.className = "tech-card";
    b.dataset.tech = t.id;
    b.style.setProperty("--tc", t.color);
    b.innerHTML = '<span class="tc-name">' + t.label +
      '</span><span class="tc-form">' + t.form +
      '</span><span class="tc-cost">' + fmt(t.cost) + " ⚡</span>";
    b.title = "Tecla " + (i + 1);
    b.addEventListener("click", () => selectTech(t.id));
    el.techRow.appendChild(b);
  });
}

function updateTechCards(){
  const team = currentTeam();
  [...el.techRow.children].forEach(card => {
    const tech = TECHS.find(t => t.id === card.dataset.tech);
    card.classList.toggle("selected", state.selectedTech === tech.id);
    card.classList.toggle("unaffordable", team.energy < tech.cost);
  });
}

function selectTech(id, fill, force){
  if(!force && !humanCanAct()) return;
  state.selectedTech = id;
  const tech = TECHS.find(t => t.id === id);
  if(!tech) return;

  if(fill !== false) setFormulaValue(tech.example);
  updateTechCards();
  renderExamples();
  playSfx("select");
  updateTip();
}

function setFormulaValue(value){
  state.formula = value;
  el.formula.value = value;
  state.parsed = value.trim() ? parseFormula(value) : null;
  updateFormulaUI();
  renderMiniGraph(performance.now());
  updateAreaLabel();
}

function refreshFormula(){
  state.formula = el.formula.value;
  state.parsed = state.formula.trim() ? parseFormula(state.formula) : null;
  updateFormulaUI();
  renderMiniGraph(performance.now());
  updateAreaLabel();
}

function typeCompatible(techId, type){ return techId === type; }

function updateFormulaUI(){
  const team = currentTeam();
  const tech = TECHS.find(t => t.id === state.selectedTech);
  const parsed = state.parsed;

  let valid = false;
  let message = "";
  let cls = "validation";

  if(!tech){
    message = "Elige una técnica de integración.";
    cls += " warn";
  }else if(!state.formula.trim()){
    message = "Escribe f(x). Ejemplo: 2x + 1";
    cls += " warn";
  }else if(!parsed || !parsed.ok){
    message = parsed ? parsed.error : "Función no válida.";
    cls += " bad";
  }else if(!typeCompatible(tech.id, parsed.type)){
    message = "La técnica " + tech.label + " espera " + tech.form + "; escribiste una función " + TYPE_LABEL[parsed.type] + ".";
    cls += " bad";
  }else if(team.energy < tech.cost){
    message = "Energía insuficiente: necesitas " + fmt(tech.cost) + " ⚡.";
    cls += " bad";
  }else{
    valid = true;
    message = "f(x) válida · F(x) calculada correctamente.";
    cls += " ok";
  }

  el.validation.textContent = message;
  el.validation.className = cls;
  el.formula.classList.toggle("invalid", !!(state.formula.trim() && parsed && !parsed.ok));

  el.cost.textContent = tech ? "Costo: " + fmt(tech.cost) + " ⚡" : "Costo: —";

  if(parsed && parsed.ok){
    el.antiderivative.innerHTML = parsed.antiHtml;
  }else{
    el.antiderivative.textContent = "—";
  }

  const can = humanCanAct();
  el.formula.disabled = !can;
  el.launchBtn.disabled = !(can && valid);
  el.phaseLabel.textContent = phaseText();
  el.phaseLabel.classList.toggle("busy", !can && state.phase !== "ended" && state.phase !== "menu");

  updateTip();
}

function updateTip(){
  if(!el.tip) return;
  const t = state.targets.find(x => x.id === state.selectedTarget);
  if(t){
    el.tip.innerHTML = "Objetivo fijado en <b>(" + fmtX(t.x) + ", " + fmtY(t.y) + ")</b>. " +
      "Necesitas que el área acumulada cumpla <b>F(" + fmtX(t.x) + ") = " + fmtY(t.y) + "</b>.";
    return;
  }
  const tech = TECHS.find(x => x.id === state.selectedTech);
  if(tech){
    el.tip.innerHTML = "<b>" + tech.label + ":</b> " + tech.tip;
    return;
  }
  el.tip.innerHTML = "La altura del cohete es el <b>área acumulada</b> bajo tu función. " +
    "Si necesitas F(5) = 5, una opción es f(x) = 1.";
}

function renderExamples(){
  const tech = TECHS.find(t => t.id === state.selectedTech);
  el.examples.innerHTML = "";
  if(!tech) return;
  tech.examples.forEach(ex => {
    const b = document.createElement("button");
    b.className = "ex-chip";
    b.textContent = ex;
    b.addEventListener("click", () => {
      setFormulaValue(ex);
      playSfx("click");
    });
    el.examples.appendChild(b);
  });
}

function renderRadar(){
  if(!el.targetList) return;
  if(!state.targets.length){
    el.targetList.innerHTML = '<div style="color:#8dff5a;font:10px Consolas;padding:8px;letter-spacing:.08em">FLOTA DESTRUIDA</div>';
    return;
  }
  el.targetList.innerHTML = "";
  state.targets.slice().sort((a, b) => a.x - b.x).forEach(t => {
    const b = document.createElement("button");
    b.className = "target-item" + (state.selectedTarget === t.id ? " selected" : "");
    const icon = t.kind === "core" ? "◉" : t.kind === "sentinel" ? "◈" : "⬢";
    b.innerHTML = '<span class="t-icon">' + icon + '</span>' +
      '<span class="t-coord">x=' + fmtX(t.x) + ' · F=<b>' + fmtY(t.y) + '</b></span>' +
      '<span class="t-hp">HP 1</span>';
    b.addEventListener("click", () => selectTarget(t.id));
    el.targetList.appendChild(b);
  });
}

function selectTarget(id){
  state.selectedTarget = (state.selectedTarget === id) ? null : id;
  renderRadar();
  updateTip();
  renderMiniGraph(performance.now());
  updateAreaLabel();
  playSfx("click");
}

function updateHUD(){
  el.round.textContent = state.round;
  const active = state.phase !== "menu" && state.phase !== "ended";

  state.teams.forEach((t, i) => {
    const ref = el.cards[i];
    if(!ref) return;
    ref.energy.textContent = fmt(t.energy);
    ref.hits.textContent = t.hits;
    ref.card.classList.toggle("active", active && state.turn === i);
    ref.card.classList.toggle("out", !t.alive);
  });

  const team = currentTeam();
  el.turnName.textContent = team.name;
  el.turnName.style.color = team.color;
  el.turnName.style.textShadow = "0 0 18px " + team.color + "66";
  document.documentElement.style.setProperty("--active", team.color);
  el.phaseLabel.textContent = phaseText();
}

function phaseText(){
  switch(state.phase){
    case "aim": return humanCanAct() ? "Apunta y lanza" : "CPU calculando…";
    case "charging": return "Integrando…";
    case "flying": return "En vuelo";
    case "resolved": return "Resolviendo";
    case "ended": return "Fin";
    default: return "En espera";
  }
}

function updateAll(){
  updateHUD();
  updateTechCards();
  renderRadar();
  renderExamples();
  updateFormulaUI();
  updateTip();
}

/* ---------------------------------------------------------------- DISPARO */
function launch(force){
  if(state.phase !== "aim") return;
  if(!force && !humanCanAct()) return;

  const tech = TECHS.find(t => t.id === state.selectedTech);
  if(!tech) return;
  if(!state.parsed || !state.parsed.ok) return;
  if(!typeCompatible(tech.id, state.parsed.type)) return;

  const team = currentTeam();
  if(team.energy < tech.cost){
    showToast("Energía insuficiente");
    return;
  }

  team.energy -= tech.cost;
  team.shots += 1;

  state.lastShot = {
    round: state.round,
    team: state.turn,
    tech: tech.label,
    formula: state.formula,
    anti: state.parsed.antiText,
    cost: tech.cost,
    target: null,
    result: "",
    energy: team.energy
  };

  state.phase = "charging";
  state.phaseUntil = performance.now() + 700;
  playSfx("charge");
  showBanner("INTEGRANDO", "F(x) = ∫ f(t) dt, desde 0 hasta x", tech.color, 700);
  updateHUD();
  updateFormulaUI();
}

function startFlight(now){
  if(!state.parsed || !state.parsed.ok){
    state.phase = "aim";
    return;
  }
  const startX = state.parsed.hasLog ? 0.4 : 0;
  let y0 = 0;
  try{ y0 = state.parsed.F(startX); }catch(e){ y0 = 0; }
  if(!Number.isFinite(y0)) y0 = 0;

  state.phase = "flying";
  state.rocket = {
    x: startX, y: y0, team: state.turn,
    trail: [{ x: startX, y: y0 }],
    born: now
  };
  state.shake = Math.max(state.shake, 2);
  playSfx("launch");
  hideBanner();
  updateHUD();
  updateFormulaUI();
}

function updateFlight(dt, now){
  const r = state.rocket;
  if(!r) return;
  if(!state.parsed || !state.parsed.ok){ resolveMiss("Función inválida"); return; }

  const total = ROCKET_SPEED * dt;
  const steps = Math.max(1, Math.ceil(total / 0.06));
  const dx = total / steps;

  for(let i = 0; i < steps; i++){
    r.x += dx;
    let y;
    try{ y = state.parsed.F(r.x); }catch(e){ y = NaN; }

    if(!Number.isFinite(y)){ resolveMiss("Fuera del dominio"); return; }
    r.y = y;
    r.trail.push({ x:r.x, y:r.y });
    if(r.trail.length > 700) r.trail.shift();

    // impacto
    for(const t of state.targets){
      const d = dist2(r.x, r.y, t.x, t.y);
      if(d < t.r + 0.12){
        resolveHit(t, d, now);
        return;
      }
    }

    if(r.x > WORLD.xMax + 2 || r.y < WORLD.yMin - 2 || r.y > WORLD.yMax + 4){
      resolveMiss("Fuera del campo");
      return;
    }
  }
}

function resolveHit(t, hitDist, now){
  const team = currentTeam();
  const perfect = hitDist < 0.35;
  const reward = HIT_REWARD + (perfect ? PERFECT_BONUS : 0);

  team.energy += reward;
  team.hits += 1;
  if(perfect) team.perfect += 1;

  const idx = state.targets.findIndex(x => x.id === t.id);
  if(idx >= 0) state.targets.splice(idx, 1);

  burst(t.x, t.y, perfect ? "#8dff5a" : "#ffb13d", perfect ? 46 : 34);
  state.texts.push({
    x:t.x, y:t.y + 0.7, text:"+" + fmt(reward) + " ⚡",
    color: perfect ? "#8dff5a" : "#ffd98a", life:1.4, max:1.4, size:15
  });
  if(perfect){
    state.texts.push({
      x:t.x, y:t.y + 1.6, text:"¡PERFECTO!", color:"#8dff5a",
      life:1.4, max:1.4, size:11
    });
  }

  state.shake = perfect ? 20 : 14;
  playSfx(perfect ? "perfect" : "hit");
  showBanner(perfect ? "¡IMPACTO PERFECTO!" : "¡IMPACTO!",
    "+" + fmt(reward) + " ⚡", perfect ? "#8dff5a" : "#ffb13d", 1200);

  if(state.lastShot){
    state.lastShot.result = perfect ? "IMPACTO PERFECTO" : "IMPACTO";
    state.lastShot.target = "(" + fmtX(t.x) + ", " + fmtY(t.y) + ")";
    state.lastShot.distance = hitDist;
    state.lastShot.reward = reward;
    state.log.push(state.lastShot);
    state.lastShot = null;
  }

  state.lastTrail = state.rocket ? state.rocket.trail : null;
  state.lastTrailTeam = state.turn;
  state.rocket = null;
  state.selectedTarget = null;
  state.phase = "resolved";
  state.phaseUntil = now + 1350;

  updateHUD();
  renderRadar();
  updateTip();
}

function resolveMiss(reason){
  const team = currentTeam();
  team.energy = Math.max(0, team.energy);

  if(state.lastShot){
    state.lastShot.result = "FALLO";
    state.lastShot.target = "—";
    state.lastShot.reason = reason || "";
    state.log.push(state.lastShot);
    state.lastShot = null;
  }

  if(state.rocket){
    state.texts.push({
      x:state.rocket.x, y:state.rocket.y + 0.5, text:"FALLO",
      color:"#ff5d6e", life:1.1, max:1.1, size:13
    });
  }

  playSfx("miss");
  showBanner("FALLO", reason || "La trayectoria no alcanzó la flota", "#ff5d6e", 1100);

  state.lastTrail = state.rocket ? state.rocket.trail : null;
  state.lastTrailTeam = state.turn;
  state.rocket = null;
  state.phase = "resolved";
  state.phaseUntil = performance.now() + 1000;

  updateHUD();
}

function nextTurn(now){
  if(state.phase === "ended") return;

  if(!state.targets.length){ endGame("fleet", -1); return; }

  // Avanza al siguiente escuadrón vivo y elimina a quien no pueda pagar un disparo.
  let guard = 0;
  let eliminated = [];
  do {
    state.turn = (state.turn + 1) % state.teams.length;
    if(state.turn === 0) state.round += 1;
    guard++;
    const t = state.teams[state.turn];
    if(t.alive && t.energy < MIN_COST){
      t.alive = false;
      eliminated.push(t.name);
    }
  } while(!state.teams[state.turn].alive && guard < 100);

  updateHUD();

  if(eliminated.length){
    showBanner("ELIMINADO", eliminated.join(" · ") + " sin energía", "#ff5d6e", 1500);
    playSfx("miss");
  }

  const alive = state.teams.filter(t => t.alive);
  if(alive.length <= 1){ endGame("last", -1); return; }

  state.phase = "aim";
  state.selectedTech = null;
  state.selectedTarget = null;
  state.formula = "";
  state.parsed = null;
  state.lastTrail = null;
  state.rocket = null;
  el.formula.value = "";
  state.phaseUntil = 0;

  updateAll();
  if(!eliminated.length) showToast("Turno: " + currentTeam().name);
  playSfx("turn");

  if(currentTeam().cpu){
    scheduleCPU();
  }else{
    setTimeout(() => { if(humanCanAct()) el.formula.focus(); }, 80);
  }
}

/* ---------------------------------------------------------------- IA */
function scheduleCPU(){
  clearTimeout(state.cpuTimer);
  state.cpuTimer = setTimeout(cpuTurn, 1100);
}

function cpuTurn(){
  if(state.phase !== "aim" || !currentTeam().cpu) return;
  const team = currentTeam();

  const affordable = state.targets.filter(t => {
    const tech = TECHS.find(x => x.id === t.solution.tech);
    return tech && tech.cost <= team.energy;
  });

  let techId, formula;

  if(affordable.length){
    const target = pick(affordable);
    techId = target.solution.tech;
    formula = target.solution.f;

    // 25 % de imprecisión controlada: la CPU también falla y gasta energía.
    if(Math.random() < 0.25){
      const tech = TECHS.find(x => x.id === techId);
      const alts = tech.examples.filter(x => x !== formula);
      if(alts.length) formula = pick(alts);
    }
  }else{
    techId = "constante";
    formula = pick(["1", "2", "3"]);
  }

  selectTech(techId, true, true);
  setFormulaValue(formula);
  updateAll();
  showToast("La CPU está calculando…");

  state.cpuTimer = setTimeout(() => {
    if(state.phase === "aim" && currentTeam().cpu) launch(true);
  }, 950);
}

/* ---------------------------------------------------------------- EFECTOS */
function burst(x, y, color, count){
  for(let i = 0; i < count; i++){
    const a = Math.random() * Math.PI * 2;
    const sp = 1.5 + Math.random() * 7;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.45 + Math.random() * 0.8,
      max: 1.25,
      size: 1 + Math.random() * 2.6,
      color: Math.random() < 0.4 ? "#fff2c4" : color,
      gravity: 2.5
    });
  }
}

function showToast(text){
  el.toast.textContent = text;
  el.toast.classList.remove("hidden");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 1700);
}

function showBanner(main, sub, color, duration){
  el.bannerMain.textContent = main;
  el.bannerMain.style.color = color;
  el.bannerMain.style.textShadow = "0 0 30px " + color;
  el.bannerSub.textContent = sub || "";
  el.banner.classList.remove("hidden");
  clearTimeout(state.bannerTimer);
  state.bannerTimer = setTimeout(hideBanner, duration || 1200);
}
function hideBanner(){ el.banner.classList.add("hidden"); }

/* ---------------------------------------------------------------- FIN */
function endGame(reason){
  if(state.phase === "ended") return;
  state.phase = "ended";
  clearTimeout(state.cpuTimer);
  state.rocket = null;
  state.selectedTarget = null;
  updateHUD();

  const alive = state.teams.map((t, i) => ({ t, i })).filter(x => x.t.alive);
  const pool = alive.length ? alive : state.teams.map((t, i) => ({ t, i }));

  let winner = -1;
  if(reason === "last" && alive.length === 1){
    winner = alive[0].i;
  }else{
    const maxHits = Math.max(...pool.map(x => x.t.hits));
    let best = pool.filter(x => x.t.hits === maxHits);
    if(best.length === 1) winner = best[0].i;
    else{
      const maxEnergy = Math.max(...best.map(x => x.t.energy));
      const eBest = best.filter(x => x.t.energy === maxEnergy);
      if(eBest.length === 1) winner = eBest[0].i;
    }
  }

  el.endEyebrow.textContent = "FIN DE LA BATALLA";
  if(winner === -1) el.endTitle.textContent = "EMPATE";
  else if(state.mode === "cpu") el.endTitle.textContent = winner === 0 ? "VICTORIA" : "DERROTA";
  else el.endTitle.textContent = "VICTORIA";
  el.endWinner.textContent = winner === -1 ? "Nadie domina el asedio" : state.teams[winner].name;
  el.endWinner.style.color = winner === -1 ? "#ffb13d" : state.teams[winner].color;

  if(reason === "fleet"){
    if(winner !== -1){
      const w = state.teams[winner];
      const others = pool.filter(x => x.i !== winner);
      const maxOtherHits = others.length ? Math.max(...others.map(x => x.t.hits)) : 0;
      if(w.hits > maxOtherHits){
        el.endReason.textContent = "La flota del Guardián fue destruida. " + w.name +
          " logró más impactos (" + w.hits + ").";
      }else{
        el.endReason.textContent = "La flota fue destruida con " + w.hits +
          " impactos en la cima. El desempate se definió por la energía restante.";
      }
    }else{
      el.endReason.textContent = "La flota fue destruida y los escuadrones terminaron igualados en impactos y energía.";
    }
  }else if(winner !== -1){
    el.endReason.textContent = state.teams[winner].name +
      " fue el último escuadrón con energía suficiente (más de " + fmt(MIN_COST) + " ⚡) para continuar el asedio.";
  }else{
    el.endReason.textContent = "Todos los escuadrones se quedaron sin energía para continuar el asedio.";
  }

  const acc = (t) => t.shots ? Math.round((t.hits / t.shots) * 100) : 0;
  el.endStats.innerHTML = state.teams.map(t => (
    '<div class="score-team" style="--tc:' + t.color + '">' +
      '<div class="st-name">' + t.name + '</div>' +
      '<div class="st-row"><span>Impactos</span><b>' + t.hits + '</b></div>' +
      '<div class="st-row"><span>Precisión</span><b>' + acc(t) + '%</b></div>' +
      '<div class="st-row"><span>Energía</span><b>' + fmt(t.energy) + ' ⚡</b></div>' +
      '<div class="st-row"><span>Estado</span><b>' + (t.alive ? "En pie" : "Eliminado") + '</b></div>' +
    '</div>'
  )).join("");

  el.end.classList.remove("hidden");

  if(state.mode === "cpu" && winner === 1) playSfx("lose");
  else playSfx("win");
}

/* ---------------------------------------------------------------- REGISTRO */
function downloadLog(){
  const rows = [[
    "Ronda", "Equipo", "Tecnica", "f(x)", "F(x)", "Costo", "Resultado", "Objetivo", "Energia restante"
  ]];
  for(const e of state.log){
    rows.push([
      e.round,
      state.teams[e.team].name,
      e.tech,
      e.formula,
      e.anti,
      e.cost,
      e.result,
      e.target,
      e.energy
    ]);
  }
  if(rows.length === 1) rows.push(["", "", "", "", "", "", "Sin disparos registrados", "", ""]);

  const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\r\n");
  const blob = new Blob(["\ufeff" + csv], { type:"text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "asedio-integral-registro.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 800);
  playSfx("click");
}

/* ---------------------------------------------------------------- MODALES */
function openHelp(){
  if(state.phase === "menu") el.help.classList.remove("hidden");
  else el.help.classList.remove("hidden");
  playSfx("click");
}
function closeHelp(){
  el.help.classList.add("hidden");
  playSfx("click");
  if(humanCanAct()) el.formula.focus();
}

/* ---------------------------------------------------------------- INIT */
init();
