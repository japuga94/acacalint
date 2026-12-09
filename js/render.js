/* ============================================================================
   ASEDIO INTEGRAL — render
   Campo de batalla en canvas: plano cartesiano, flota, trayectoria F(x),
   cohete, explosiones y mini-gráfica del área acumulada.
   ============================================================================ */
"use strict";

let scene = null, ctx = null;
let mini = null, mctx = null;
let view = { w:0, h:0, scale:1, ox:0, oy:0, dpr:1, focal:1000, cx:10, cy:6.5 };
const CAM = { yaw:0.24, pitch:0.13, dist:48 };
let bgGrad = null, seaGrad = null, hazeGrad = null;
let stars = [];
let miniW = 300, miniH = 104;

/* ------------------------------------------------------------------ CANVAS */
function initCanvas(){
  scene = document.getElementById("scene");
  ctx = scene.getContext("2d");
  mini = document.getElementById("miniGraph");
  mctx = mini.getContext("2d");

  resizeAll();
  window.addEventListener("resize", resizeAll);
  if(window.ResizeObserver){
    const ro = new ResizeObserver(() => resizeAll());
    ro.observe(document.getElementById("stage"));
  }
}

function resizeAll(){
  const stage = document.getElementById("stage");
  if(!stage || !scene) return;
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(320, rect.width);
  const h = Math.max(260, rect.height);

  scene.width = Math.round(w * dpr);
  scene.height = Math.round(h * dpr);
  scene.style.width = w + "px";
  scene.style.height = h + "px";

  const padL = 52, padR = 24, padT = 54, padB = 40;
  const scale = Math.min(
    (w - padL - padR) / (WORLD.xMax - WORLD.xMin),
    (h - padT - padB) / (WORLD.yMax - WORLD.yMin)
  );

  view = {
    w, h, dpr, scale,
    ox: padL + ((w - padL - padR) - (WORLD.xMax - WORLD.xMin) * scale) / 2,
    oy: padT + ((h - padT - padB) - (WORLD.yMax - WORLD.yMin) * scale) / 2 + WORLD.yMax * scale,
    cx: (WORLD.xMin + WORLD.xMax) / 2,
    cy: (WORLD.yMin + WORLD.yMax) / 2
  };

  // Cámara 3D: encuadre del plano y distancia focal
  const spanX = WORLD.xMax - WORLD.xMin;
  const spanY = WORLD.yMax - WORLD.yMin;
  const fit3d = Math.min((w - 120) / spanX, (h - 150) / spanY);
  view.scale3d = Math.max(8, fit3d * 1.05);
  view.focal = view.scale3d * CAM.dist;

  ctx = scene.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, "#03060f");
  bgGrad.addColorStop(0.45, "#071126");
  bgGrad.addColorStop(0.62, "#08182c");
  bgGrad.addColorStop(1, "#02050c");

  const seaTop = view.oy;
  seaGrad = ctx.createLinearGradient(0, seaTop, 0, h);
  seaGrad.addColorStop(0, "rgba(8,42,60,.55)");
  seaGrad.addColorStop(0.25, "rgba(4,22,38,.7)");
  seaGrad.addColorStop(1, "rgba(1,6,16,.95)");

  hazeGrad = ctx.createRadialGradient(w * 0.58, view.oy - 2, 10, w * 0.58, view.oy - 2, Math.max(280, w * 0.55));
  hazeGrad.addColorStop(0, "rgba(53,240,255,.10)");
  hazeGrad.addColorStop(0.5, "rgba(53,240,255,.03)");
  hazeGrad.addColorStop(1, "rgba(53,240,255,0)");

  stars = Array.from({ length: 90 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.72,
    r: Math.random() * 1.3 + 0.25,
    a: Math.random() * 0.7 + 0.15,
    ph: Math.random() * Math.PI * 2
  }));

  // Mini canvas
  const mw = Math.max(220, mini.clientWidth || 340);
  const mh = 104;
  miniW = mw; miniH = mh;
  mini.width = Math.round(mw * dpr);
  mini.height = Math.round(mh * dpr);
  mini.style.height = mh + "px";
  mctx = mini.getContext("2d");
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function worldToScreen(x, y, z){
  if(!state || !state.is3d){
    return { x: view.ox + x * view.scale, y: view.oy - y * view.scale, scale: view.scale };
  }

  // Proyección en perspectiva sobre un plano holográfico inclinado.
  // x: avance horizontal, y: altura, z: profundidad (0 = plano de juego).
  const now = performance.now();
  const yaw = CAM.yaw + Math.sin(now / 9000) * 0.022;
  const pitch = CAM.pitch + Math.sin(now / 12000) * 0.010;

  const dx = x - view.cx;
  const dy = y - view.cy;
  const dz = z || 0;

  const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
  const rx = dx * cyaw + dz * syaw;
  const rz = -dx * syaw + dz * cyaw;

  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const py = dy * cp - rz * sp;
  const pz = dy * sp + rz * cp;

  const depth = CAM.dist + pz;
  const f = view.focal / depth;

  return {
    x: view.w / 2 + rx * f,
    y: view.h / 2 - py * f,
    scale: f,
    depth: depth
  };
}

/* ------------------------------------------------------------------ DIBUJO */
function drawFrame(now){
  if(!ctx) return;
  const { w, h, dpr } = view;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.save();

  // sacudida de cámara
  if(state.shake > 0.2){
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  drawBackground(now);
  if(state.is3d) drawFloorGlow(now);
  else drawSea(now);
  drawGrid();
  drawLauncher(now);
  drawPreview(now);

  for(const t of state.targets) drawTarget(t, now);

  drawTrail(now);
  drawRocket(now);
  drawParticles();
  drawTexts();

  ctx.restore();

  // viñeta
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,.42)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

function drawBackground(now){
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, view.w, view.h);

  // nebulosas
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const neb1 = ctx.createRadialGradient(view.w * 0.72, view.h * 0.22, 10, view.w * 0.72, view.h * 0.22, view.w * 0.42);
  neb1.addColorStop(0, "rgba(120,40,200,.10)");
  neb1.addColorStop(0.55, "rgba(60,30,130,.045)");
  neb1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, view.w, view.h);
  const neb2 = ctx.createRadialGradient(view.w * 0.18, view.h * 0.55, 10, view.w * 0.18, view.h * 0.55, view.w * 0.35);
  neb2.addColorStop(0, "rgba(0,150,180,.07)");
  neb2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, view.w, view.oy);
  ctx.restore();

  const t = now / 1000;
  for(const s of stars){
    const a = s.a * (0.65 + 0.35 * Math.sin(t * 1.4 + s.ph));
    ctx.fillStyle = "rgba(190,225,255," + a.toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(s.x * view.w, s.y * view.h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPlanet(now);

  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, 0, view.w, view.oy);
}

function drawPlanet(now){
  const px = view.w * 0.13;
  const py = view.h * 0.30;
  const pr = Math.min(view.w, view.h) * 0.14;
  if(pr < 18) return;

  // halo
  const halo = ctx.createRadialGradient(px, py, pr * 0.8, px, py, pr * 2.1);
  halo.addColorStop(0, "rgba(80,140,255,.12)");
  halo.addColorStop(0.45, "rgba(60,110,220,.05)");
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, pr * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // esfera
  const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.45, pr * 0.08, px, py, pr);
  g.addColorStop(0, "#3a5f8f");
  g.addColorStop(0.42, "#1d3557");
  g.addColorStop(0.78, "#0d1a30");
  g.addColorStop(1, "#050b16");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();

  // bandas atmosféricas
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr * 0.995, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  for(let i = 0; i < 4; i++){
    ctx.strokeStyle = i % 2 ? "rgba(90,150,220,.35)" : "rgba(20,40,80,.5)";
    ctx.lineWidth = pr * (0.05 + i * 0.015);
    ctx.beginPath();
    ctx.ellipse(px, py - pr * 0.25 + i * pr * 0.24, pr * 1.02, pr * 0.16, -0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // anillo
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.26);
  ctx.strokeStyle = "rgba(120,180,255,.18)";
  ctx.lineWidth = Math.max(2, pr * 0.055);
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.55, pr * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(200,230,255,.10)";
  ctx.lineWidth = Math.max(1, pr * 0.02);
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.78, pr * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // brillo de borde
  ctx.strokeStyle = "rgba(140,200,255,.22)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(px, py, pr * 0.98, -2.4, 0.35);
  ctx.stroke();
}

function drawSea(now){
  const y0 = view.oy;
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, y0, view.w, view.h - y0);

  ctx.save();
  ctx.strokeStyle = "rgba(53,240,255,.10)";
  ctx.lineWidth = 1;
  for(let i = 0; i < 5; i++){
    const wy = -0.6 - i * 0.9;
    const y = worldToScreen(0, wy).y;
    if(y > view.h) continue;
    ctx.beginPath();
    for(let px = 0; px <= view.w; px += 14){
      const off = Math.sin(px * 0.018 + now / 1400 + i * 1.7) * 2.4;
      if(px === 0) ctx.moveTo(px, y + off);
      else ctx.lineTo(px, y + off);
    }
    ctx.stroke();
  }
  ctx.restore();

  // horizonte
  const g = ctx.createLinearGradient(0, y0 - 18, 0, y0 + 26);
  g.addColorStop(0, "rgba(53,240,255,0)");
  g.addColorStop(0.5, "rgba(53,240,255,.16)");
  g.addColorStop(1, "rgba(53,240,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y0 - 18, view.w, 44);
}

function drawFloorGlow(now){
  const c = worldToScreen((WORLD.xMin + WORLD.xMax) / 2, WORLD.yMin + 0.4);
  const g = ctx.createRadialGradient(c.x, c.y, 12, c.x, c.y, view.w * 0.55);
  g.addColorStop(0, "rgba(53,240,255,.11)");
  g.addColorStop(0.5, "rgba(53,240,255,.035)");
  g.addColorStop(1, "rgba(53,240,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, c.y - view.h * 0.5, view.w, view.h);
}

function drawGrid(){
  if(state.is3d){
    drawGrid3d();
    return;
  }

  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = "9px Consolas, monospace";
  ctx.textBaseline = "middle";

  for(let x = WORLD.xMin; x <= WORLD.xMax; x++){
    const p = worldToScreen(x, 0);
    const major = x % 5 === 0;
    ctx.strokeStyle = major ? "rgba(53,240,255,.18)" : "rgba(53,240,255,.055)";
    ctx.beginPath();
    ctx.moveTo(p.x, 40);
    ctx.lineTo(p.x, view.h - 20);
    ctx.stroke();
    if(major && x > 0){
      ctx.fillStyle = "rgba(170,205,235,.55)";
      ctx.textAlign = "center";
      ctx.fillText(String(x), p.x, p.y + 14);
    }
  }

  for(let y = WORLD.yMin; y <= WORLD.yMax; y++){
    const p = worldToScreen(0, y);
    if(p.y < 38 || p.y > view.h - 18) continue;
    const major = y % 5 === 0;
    ctx.strokeStyle = y === 0 ? "rgba(255,177,61,.55)" : major ? "rgba(53,240,255,.14)" : "rgba(53,240,255,.045)";
    ctx.lineWidth = y === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(view.ox, p.y);
    ctx.lineTo(view.w - 16, p.y);
    ctx.stroke();
    if(major && y !== 0){
      ctx.fillStyle = "rgba(170,205,235,.5)";
      ctx.textAlign = "right";
      ctx.fillText(String(y), view.ox - 8, p.y);
    }
  }

  // ejes
  const o = worldToScreen(0, 0);
  ctx.strokeStyle = "rgba(255,177,61,.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(view.ox, o.y);
  ctx.lineTo(view.w - 16, o.y);
  ctx.stroke();

  ctx.strokeStyle = "rgba(53,240,255,.45)";
  ctx.beginPath();
  ctx.moveTo(o.x, 40);
  ctx.lineTo(o.x, view.h - 20);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,210,130,.85)";
  ctx.textAlign = "left";
  ctx.font = "10px Consolas, monospace";
  ctx.fillText("F(x)", view.w - 42, o.y - 12);
  ctx.fillText("x", o.x + 10, view.h - 26);

  ctx.fillStyle = "rgba(140,170,210,.45)";
  ctx.textAlign = "left";
  ctx.fillText("(0,0)", o.x + 8, o.y - 12);
  ctx.restore();
}

function drawGrid3d(){
  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = "9px Consolas, monospace";
  ctx.textBaseline = "middle";

  // líneas de x constante (se alejan hacia el fondo)
  for(let x = WORLD.xMin; x <= WORLD.xMax; x++){
    const a = worldToScreen(x, WORLD.yMin);
    const b = worldToScreen(x, WORLD.yMax);
    const major = x % 5 === 0;
    ctx.strokeStyle = major ? "rgba(53,240,255,.20)" : "rgba(53,240,255,.075)";
    ctx.lineWidth = major ? 1.1 : 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if(major && x > 0){
      ctx.fillStyle = "rgba(170,205,235,.55)";
      ctx.textAlign = "center";
      ctx.fillText(String(x), a.x, a.y + 14);
    }
  }

  // líneas de y constante (perspectiva horizontal)
  for(let y = WORLD.yMin; y <= WORLD.yMax; y++){
    const a = worldToScreen(WORLD.xMin, y);
    const b = worldToScreen(WORLD.xMax, y);
    const major = y % 5 === 0;
    ctx.strokeStyle = y === 0 ? "rgba(255,177,61,.55)" : major ? "rgba(53,240,255,.15)" : "rgba(53,240,255,.05)";
    ctx.lineWidth = y === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if(major && y !== 0){
      ctx.fillStyle = "rgba(170,205,235,.5)";
      ctx.textAlign = "right";
      ctx.fillText(String(y), a.x - 8, a.y);
    }
  }

  // ejes resaltados
  const o = worldToScreen(0, 0);
  const ax1 = worldToScreen(WORLD.xMin, 0);
  const ax2 = worldToScreen(WORLD.xMax, 0);
  ctx.strokeStyle = "rgba(255,177,61,.8)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ax1.x, ax1.y);
  ctx.lineTo(ax2.x, ax2.y);
  ctx.stroke();

  const ay1 = worldToScreen(0, WORLD.yMin);
  const ay2 = worldToScreen(0, WORLD.yMax);
  ctx.strokeStyle = "rgba(53,240,255,.5)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ay1.x, ay1.y);
  ctx.lineTo(ay2.x, ay2.y);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,210,130,.85)";
  ctx.textAlign = "left";
  ctx.font = "10px Consolas, monospace";
  ctx.fillText("F(x)", ax2.x - 42, ax2.y - 12);
  ctx.fillText("x", ax1.x + 10, ax1.y + 14);
  ctx.fillStyle = "rgba(140,170,210,.45)";
  ctx.fillText("(0,0)", o.x + 8, o.y - 12);
  ctx.restore();
}

function drawLauncher(now){
  const p = worldToScreen(0, 0);
  const pulse = 0.5 + 0.5 * Math.sin(now / 520);
  const team = state.teams[state.turn] || state.teams[0];
  const rgb = team ? team.rgb : "53,240,255";

  ctx.save();

  // halo de energía
  const halo = ctx.createRadialGradient(p.x, p.y - 8, 2, p.x, p.y - 8, 54);
  halo.addColorStop(0, "rgba(" + rgb + ",.26)");
  halo.addColorStop(0.5, "rgba(" + rgb + ",.07)");
  halo.addColorStop(1, "rgba(" + rgb + ",0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 8, 54, 0, Math.PI * 2);
  ctx.fill();

  // anillos orbitales animados
  ctx.strokeStyle = "rgba(" + rgb + "," + (0.12 + pulse * 0.14).toFixed(3) + ")";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 2, 28 + pulse * 4, 9 + pulse * 1.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(" + rgb + ",.42)";
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 8]);
  ctx.lineDashOffset = -now / 55;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 2, 21, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // plataforma
  const pg = ctx.createLinearGradient(p.x - 18, p.y - 12, p.x + 18, p.y + 4);
  pg.addColorStop(0, "#20405f");
  pg.addColorStop(0.5, "#0e2138");
  pg.addColorStop(1, "#081525");
  ctx.fillStyle = pg;
  ctx.strokeStyle = "rgba(" + rgb + ",.5)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 18, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // torreta
  const tg = ctx.createLinearGradient(p.x - 9, p.y - 16, p.x + 9, p.y - 2);
  tg.addColorStop(0, "#2a4d70");
  tg.addColorStop(1, "#0d1b2e");
  ctx.fillStyle = tg;
  ctx.strokeStyle = "rgba(" + rgb + ",.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x - 10, p.y - 2);
  ctx.lineTo(p.x - 6.5, p.y - 15);
  ctx.lineTo(p.x + 6.5, p.y - 15);
  ctx.lineTo(p.x + 10, p.y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // luces de la torreta
  for(let i = 0; i < 3; i++){
    const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now / 320 + i * 2));
    ctx.fillStyle = "rgba(" + rgb + "," + a.toFixed(2) + ")";
    ctx.beginPath();
    ctx.arc(p.x - 6 + i * 6, p.y - 8, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // cañón orientado por la pendiente inicial f(0)
  let ang = -Math.PI / 3;
  if(state.parsed && state.parsed.ok && state.phase !== "menu"){
    let m = 0;
    try{ m = state.parsed.F(0.001) / 0.001; }catch(e){ m = 0; }
    if(Number.isFinite(m)) ang = Math.atan2(-m, 1);
  }
  ctx.translate(p.x, p.y - 13);
  ctx.rotate(ang);

  const bg = ctx.createLinearGradient(0, -4, 0, 4);
  bg.addColorStop(0, "#d8fbff");
  bg.addColorStop(0.5, "#8fd9e8");
  bg.addColorStop(1, "#2f6d82");
  ctx.fillStyle = bg;
  ctx.strokeStyle = "rgba(" + rgb + ",.9)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(19, -3);
  ctx.lineTo(25, 0);
  ctx.lineTo(19, 3);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillRect(21, -1.2, 3, 2.4);
  ctx.fillStyle = "rgba(" + rgb + ",.55)";
  ctx.fillRect(2, -4, 3, 8);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "rgba(140,175,215,.6)";
  ctx.font = "9px Consolas, monospace";
  ctx.textAlign = "center";
  ctx.fillText("LANZADOR " + (team ? team.short.toUpperCase() : ""), p.x, p.y + 21);
  ctx.restore();
}

function drawTarget(t, now){
  const p = worldToScreen(t.x, t.y);
  const base = clamp(p.scale * t.r * (state.is3d ? 1.12 : 1), 12, 34);
  const pulse = 1 + 0.06 * Math.sin(now / 300 + t.phase);
  const selected = state.selectedTarget === t.id;
  const bob = Math.sin(now / 650 + t.phase) * 1.7;

  // línea vertical hasta el eje
  const axis = worldToScreen(t.x, 0);
  ctx.save();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = selected ? "rgba(255,177,61,.5)" : "rgba(255,93,110,.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + base);
  ctx.lineTo(axis.x, axis.y);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.shadowColor = selected ? "rgba(255,177,61,.9)" : "rgba(255,93,110,.7)";
  ctx.shadowBlur = 13 + (selected ? 8 : 0);

  if(selected){
    ctx.strokeStyle = "rgba(255,177,61,.85)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, base + 9 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for(let i = 0; i < 4; i++){
      const a = Math.PI / 4 + i * Math.PI / 2 + now / 2400;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (base + 12), Math.sin(a) * (base + 12));
      ctx.lineTo(Math.cos(a) * (base + 18), Math.sin(a) * (base + 18));
      ctx.stroke();
    }
  }

  const col = t.kind === "core" ? "#ff7a5c" : t.kind === "sentinel" ? "#ffb13d" : "#ff5d6e";
  const s = base / 14;

  if(t.kind === "core") drawCoreShip(col, s, now, pulse);
  else if(t.kind === "sentinel") drawSentinelShip(col, s, now, pulse);
  else drawDroneShip(col, s, now, pulse);

  ctx.restore();

  // etiqueta de coordenadas
  const label = "(" + fmtX(t.x) + ", " + fmtY(t.y) + ")";
  ctx.save();
  ctx.font = "9.5px Consolas, monospace";
  ctx.textAlign = "center";
  const tw = ctx.measureText(label).width;
  const ly = p.y + bob - base - 12;
  ctx.fillStyle = "rgba(3,8,18,.78)";
  ctx.fillRect(p.x - tw / 2 - 4, ly - 7, tw + 8, 14);
  ctx.fillStyle = selected ? "#ffd98a" : "rgba(255,190,196,.9)";
  ctx.fillText(label, p.x, ly + 1);
  ctx.restore();
}

/* ------------------------------------------------------- naves enemigas */
function drawDroneShip(col, s, now, pulse){
  ctx.save();
  ctx.scale(s, s);

  // llama del motor
  const fl = 6 + Math.random() * 8;
  const fg = ctx.createLinearGradient(9, 0, 9 + fl, 0);
  fg.addColorStop(0, "rgba(255,235,180,.95)");
  fg.addColorStop(0.35, "rgba(255,150,60,.75)");
  fg.addColorStop(1, "rgba(255,60,30,0)");
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(9, -3.2);
  ctx.lineTo(9 + fl, 0);
  ctx.lineTo(9, 3.2);
  ctx.closePath();
  ctx.fill();

  // alas
  ctx.fillStyle = "rgba(43,22,42,.96)";
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-2, -5); ctx.lineTo(8, -13); ctx.lineTo(12, -4); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, 5); ctx.lineTo(8, 13); ctx.lineTo(12, 4); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // casco
  const hull = ctx.createLinearGradient(-20, -8, 14, 8);
  hull.addColorStop(0, "#4a2a3e");
  hull.addColorStop(0.5, "#221427");
  hull.addColorStop(1, "#0c0812");
  ctx.fillStyle = hull;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(-8, -5.5);
  ctx.lineTo(9, -7);
  ctx.lineTo(14, -3);
  ctx.lineTo(14, 3);
  ctx.lineTo(9, 7);
  ctx.lineTo(-8, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // cabina
  const cg = ctx.createRadialGradient(-7, -0.5, 0.4, -7, -0.5, 5.4);
  cg.addColorStop(0, "#ffffff");
  cg.addColorStop(0.35, col);
  cg.addColorStop(1, "rgba(10,0,10,0)");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(-7, 0, 5.4, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // detalles del fuselaje
  ctx.strokeStyle = "rgba(255,255,255,.2)";
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(9, -4.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-3, 4); ctx.lineTo(9, 4.6); ctx.stroke();

  // luces de punta de ala
  const blink = 0.5 + 0.5 * Math.sin(now / 220);
  ctx.fillStyle = "rgba(255,90,110," + (0.4 + blink * 0.6).toFixed(2) + ")";
  ctx.beginPath(); ctx.arc(8, -12.4, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, 12.4, 1.3, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function drawSentinelShip(col, s, now, pulse){
  ctx.save();
  ctx.scale(s * 1.05, s * 1.05);

  // dos motores
  for(const ey of [-4, 4]){
    const fl = 5 + Math.random() * 6;
    const fg = ctx.createLinearGradient(15, 0, 15 + fl, 0);
    fg.addColorStop(0, "rgba(255,240,190,.9)");
    fg.addColorStop(0.4, "rgba(255,160,60,.7)");
    fg.addColorStop(1, "rgba(255,70,30,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(15, ey - 2.4);
    ctx.lineTo(15 + fl, ey);
    ctx.lineTo(15, ey + 2.4);
    ctx.closePath();
    ctx.fill();
  }

  // casco alargado
  const hull = ctx.createLinearGradient(-22, -8, 20, 8);
  hull.addColorStop(0, "#4c3621");
  hull.addColorStop(0.5, "#261b11");
  hull.addColorStop(1, "#0d0a08");
  ctx.fillStyle = hull;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-23, 0);
  ctx.lineTo(-15, -5);
  ctx.lineTo(-2, -8);
  ctx.lineTo(14, -7);
  ctx.lineTo(21, -3);
  ctx.lineTo(23, 0);
  ctx.lineTo(21, 3);
  ctx.lineTo(14, 7);
  ctx.lineTo(-2, 8);
  ctx.lineTo(-15, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // franja central
  ctx.fillStyle = "rgba(255,255,255,.06)";
  ctx.fillRect(-14, -1.4, 32, 2.8);

  // puente de mando
  ctx.fillStyle = "#2c1f13";
  ctx.strokeStyle = col;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-2, -9);
  ctx.lineTo(5, -9);
  ctx.lineTo(7, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(1.5, -6.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // pods laterales
  for(const py of [-8.5, 8.5]){
    ctx.fillStyle = "rgba(55,38,22,.96)";
    ctx.strokeStyle = "rgba(255,177,61,.65)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(5, py, 5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // luces de proa
  const blink = 0.5 + 0.5 * Math.sin(now / 260);
  ctx.fillStyle = "rgba(255,210,140," + (0.35 + blink * 0.55).toFixed(2) + ")";
  ctx.beginPath(); ctx.arc(-16, 0, 1.5, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function drawCoreShip(col, s, now, pulse){
  ctx.save();
  ctx.scale(s * 1.15, s * 1.15);

  // anillo exterior giratorio
  ctx.save();
  ctx.rotate(now / 2600);
  ctx.strokeStyle = "rgba(255,140,110,.85)";
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for(let i = 0; i < 4; i++){
    const a = i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
    ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
    ctx.stroke();
  }
  ctx.restore();

  // discos de la nave madre
  const hull = ctx.createRadialGradient(-5, -5, 2, 0, 0, 16);
  hull.addColorStop(0, "#5c2c24");
  hull.addColorStop(0.6, "#2b1310");
  hull.addColorStop(1, "#100706");
  ctx.fillStyle = hull;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // domo de energía
  const dome = ctx.createRadialGradient(-3, -4, 1, 0, 0, 8);
  dome.addColorStop(0, "#fff0d0");
  dome.addColorStop(0.3, "#ffb36b");
  dome.addColorStop(0.7, "#ff6a4d");
  dome.addColorStop(1, "rgba(80,10,0,.2)");
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(0, 0, 7.5 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // nacelas
  for(let i = 0; i < 4; i++){
    ctx.save();
    ctx.rotate(i * Math.PI / 2 + Math.PI / 4);
    ctx.fillStyle = "#281111";
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(18, 0, 5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // luces de casco
  const blink = 0.5 + 0.5 * Math.sin(now / 300);
  ctx.fillStyle = "rgba(255,190,150," + (0.35 + blink * 0.55).toFixed(2) + ")";
  for(let i = 0; i < 3; i++){
    const a = now / 1200 + i * 2.1;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 11.5, Math.sin(a) * 11.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function sampleCurve(F, start, end, step){
  const pts = [];
  for(let x = start; x <= end; x += step){
    const y = F(x);
    if(Number.isFinite(y) && Math.abs(y) < 500) pts.push({ x, y });
  }
  return pts;
}

function drawPreview(now){
  if(!state.assist || !state.parsed || !state.parsed.ok) return;
  if(state.phase !== "aim" && state.phase !== "charging") return;

  const F = state.parsed.F;
  const start = state.parsed.hasLog ? 0.06 : 0;
  const pts = sampleCurve(F, start, WORLD.xMax, 0.1);
  if(pts.length < 2) return;

  const color = state.teams[state.turn].rgb;

  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -now / 90;
  ctx.strokeStyle = "rgba(" + color + ",.45)";
  ctx.lineWidth = 1.4;
  ctx.shadowColor = "rgba(" + color + ",.8)";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = worldToScreen(p.x, p.y);
    if(i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.restore();

  // marca de evaluación sobre el objetivo seleccionado
  const t = state.targets.find(x => x.id === state.selectedTarget);
  if(t){
    let y = NaN;
    try{ y = F(t.x); }catch(e){}
    if(Number.isFinite(y)){
      const p = worldToScreen(t.x, y);
      const good = Math.abs(y - t.y) < t.r;
      ctx.save();
      ctx.strokeStyle = good ? "rgba(141,255,90,.9)" : "rgba(255,93,110,.85)";
      ctx.fillStyle = good ? "rgba(141,255,90,.9)" : "rgba(255,93,110,.85)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 10, p.y); ctx.lineTo(p.x + 10, p.y);
      ctx.moveTo(p.x, p.y - 10); ctx.lineTo(p.x, p.y + 10);
      ctx.stroke();
      ctx.font = "9px Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText("F(" + fmtX(t.x) + ")=" + y.toFixed(1), p.x + 12, p.y - 8);
      ctx.restore();
    }
  }
}

function drawTrail(now){
  const trail = state.rocket ? state.rocket.trail : state.lastTrail;
  if(!trail || trail.length < 2) return;
  const color = state.rocket ? state.teams[state.rocket.team].rgb
                             : state.teams[state.lastTrailTeam].rgb;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  trail.forEach((p, i) => {
    const s = worldToScreen(p.x, p.y);
    if(i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.strokeStyle = "rgba(" + color + ",.14)";
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.strokeStyle = "rgba(" + color + ",.8)";
  ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(" + color + ",.9)";
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.restore();
}

function drawRocket(now){
  const r = state.rocket;
  if(!r) return;
  const p = worldToScreen(r.x, r.y);

  let ang = 0;
  if(state.parsed && state.parsed.ok){
    try{
      const x0 = Math.max(0.02, r.x - 0.035);
      const x1 = r.x + 0.035;
      const a = worldToScreen(x0, state.parsed.F(x0));
      const b = worldToScreen(x1, state.parsed.F(x1));
      if(Math.abs(b.x - a.x) > 1e-6) ang = Math.atan2(b.y - a.y, b.x - a.x);
    }catch(e){/* sin inclinación */}
  }

  const color = state.teams[r.team].color;
  const ref = state.is3d ? view.scale3d : view.scale;
  const sc = clamp((p.scale || ref) / ref, 0.8, 1.25);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  ctx.scale(1.12 * sc, 1.12 * sc);

  // llama exterior
  const flame = 14 + Math.random() * 10;
  const fg = ctx.createLinearGradient(-13, 0, -13 - flame, 0);
  fg.addColorStop(0, "rgba(255,255,255,.95)");
  fg.addColorStop(0.3, "rgba(255,200,90,.9)");
  fg.addColorStop(0.7, "rgba(255,110,40,.55)");
  fg.addColorStop(1, "rgba(255,60,30,0)");
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-11, -4);
  ctx.lineTo(-14 - flame, 0);
  ctx.lineTo(-11, 4);
  ctx.closePath();
  ctx.fill();

  // llama interior
  ctx.fillStyle = "rgba(255,255,240,.9)";
  ctx.beginPath();
  ctx.moveTo(-11, -1.8);
  ctx.lineTo(-15 - flame * 0.45, 0);
  ctx.lineTo(-11, 1.8);
  ctx.closePath();
  ctx.fill();

  // aletas
  ctx.fillStyle = "rgba(12,24,36,.96)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, -4.5);
  ctx.lineTo(-14, -9);
  ctx.lineTo(-12, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6, 4.5);
  ctx.lineTo(-14, 9);
  ctx.lineTo(-12, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // cuerpo metálico
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  const body = ctx.createLinearGradient(0, -6, 0, 6);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.32, "#dcecf8");
  body.addColorStop(0.62, color);
  body.addColorStop(1, "#071420");
  ctx.fillStyle = body;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(7, -5);
  ctx.lineTo(-10, -5);
  ctx.lineTo(-12, -2);
  ctx.lineTo(-12, 2);
  ctx.lineTo(-10, 5);
  ctx.lineTo(7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // punta
  ctx.fillStyle = "rgba(255,255,255,.95)";
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(8, -3.4);
  ctx.lineTo(8, 3.4);
  ctx.closePath();
  ctx.fill();

  // ventana / cabina
  ctx.fillStyle = "rgba(4,14,22,.92)";
  ctx.beginPath();
  ctx.ellipse(3, 0, 3.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(190,250,255,.9)";
  ctx.beginPath();
  ctx.arc(2.4, -0.8, 1, 0, Math.PI * 2);
  ctx.fill();

  // franja
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillRect(-10, -1.1, 3, 2.2);

  ctx.restore();
}

function drawParticles(){
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for(const p of state.particles){
    const s = worldToScreen(p.x, p.y);
    const a = clamp(p.life / p.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size * (0.4 + a * 0.9), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTexts(){
  ctx.save();
  ctx.textAlign = "center";
  for(const t of state.texts){
    const s = worldToScreen(t.x, t.y);
    const a = clamp(t.life / t.max, 0, 1);
    const rise = (1 - a) * 34;
    ctx.globalAlpha = a;
    ctx.font = "bold " + (t.size || 14) + "px Consolas, monospace";
    ctx.fillStyle = t.color;
    ctx.shadowColor = t.color;
    ctx.shadowBlur = 12;
    ctx.fillText(t.text, s.x, s.y - rise);
  }
  ctx.restore();
}

/* ------------------------------------------------------------- MINI GRÁFICA */
function renderMiniGraph(now){
  if(!mctx) return;
  const w = miniW, h = miniH;
  mctx.clearRect(0, 0, w, h);

  const padL = 14, padR = 10, padT = 10, padB = 16;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const X = (x) => padL + (x / WORLD.xMax) * plotW;

  // ejes
  const midY = padT + plotH / 2 + 4;
  mctx.strokeStyle = "rgba(120,150,190,.14)";
  mctx.lineWidth = 1;
  mctx.beginPath();
  mctx.moveTo(padL, padT);
  mctx.lineTo(padL, padT + plotH);
  mctx.stroke();

  const parsed = (state.parsed && state.parsed.ok) ? state.parsed : null;

  if(!parsed){
    mctx.fillStyle = "rgba(120,145,180,.5)";
    mctx.font = "9px Consolas, monospace";
    mctx.textAlign = "center";
    mctx.fillText("Escribe f(x) para ver el área", w / 2, midY);
    mctx.strokeStyle = "rgba(255,177,61,.3)";
    mctx.beginPath();
    mctx.moveTo(padL, midY);
    mctx.lineTo(w - padR, midY);
    mctx.stroke();
    return;
  }

  // rango vertical
  let maxAbs = 1;
  const samples = [];
  const start = parsed.hasLog ? 0.05 : 0;
  for(let x = start; x <= WORLD.xMax; x += 0.1){
    const y = parsed.F ? evalDerivative(parsed, x) : 0;
    if(Number.isFinite(y)){
      maxAbs = Math.max(maxAbs, Math.abs(y));
      samples.push({ x, y });
    }
  }
  maxAbs *= 1.15;
  const Y = (y) => midY - (y / maxAbs) * (plotH / 2);

  // eje cero
  mctx.strokeStyle = "rgba(255,177,61,.5)";
  mctx.beginPath();
  mctx.moveTo(padL, Y(0));
  mctx.lineTo(w - padR, Y(0));
  mctx.stroke();

  // rejilla vertical
  mctx.strokeStyle = "rgba(120,150,190,.10)";
  for(let x = 5; x < WORLD.xMax; x += 5){
    mctx.beginPath();
    mctx.moveTo(X(x), padT);
    mctx.lineTo(X(x), padT + plotH);
    mctx.stroke();
  }

  // determinar hasta dónde sombrear
  let shadeX = null;
  if(state.phase === "flying" && state.rocket) shadeX = state.rocket.x;
  else if(state.phase === "charging") shadeX = 0;
  else if(state.assist && state.selectedTarget !== null){
    const t = state.targets.find(t2 => t2.id === state.selectedTarget);
    if(t) shadeX = t.x;
  }
  shadeX = shadeX === null ? null : clamp(shadeX, start, WORLD.xMax);

  // área sombreada
  if(shadeX !== null && shadeX > start){
    mctx.beginPath();
    mctx.moveTo(X(start), Y(0));
    for(const s of samples){
      if(s.x > shadeX) break;
      mctx.lineTo(X(s.x), Y(s.y));
    }
    const lastY = evalDerivative(parsed, shadeX);
    mctx.lineTo(X(shadeX), Y(Number.isFinite(lastY) ? lastY : 0));
    mctx.lineTo(X(shadeX), Y(0));
    mctx.closePath();
    mctx.fillStyle = "rgba(53,240,255,.16)";
    mctx.fill();
    mctx.strokeStyle = "rgba(53,240,255,.15)";
    mctx.stroke();
  }

  // curva f
  mctx.beginPath();
  samples.forEach((s, i) => {
    if(i === 0) mctx.moveTo(X(s.x), Y(s.y));
    else mctx.lineTo(X(s.x), Y(s.y));
  });
  mctx.strokeStyle = "rgba(53,240,255,.9)";
  mctx.lineWidth = 1.6;
  mctx.shadowColor = "rgba(53,240,255,.7)";
  mctx.shadowBlur = 6;
  mctx.stroke();
  mctx.shadowBlur = 0;

  if(shadeX !== null){
    mctx.strokeStyle = "rgba(255,255,255,.45)";
    mctx.setLineDash([2, 3]);
    mctx.beginPath();
    mctx.moveTo(X(shadeX), padT);
    mctx.lineTo(X(shadeX), padT + plotH);
    mctx.stroke();
    mctx.setLineDash([]);
  }

  mctx.fillStyle = "rgba(120,145,180,.6)";
  mctx.font = "8px Consolas, monospace";
  mctx.textAlign = "left";
  mctx.fillText("f(t)", padL + 3, padT + 6);
  mctx.textAlign = "right";
  mctx.fillText("t", w - padR, Y(0) + 9);
}

function evalDerivative(parsed, x){
  // f(x) a partir de los términos (evita derivar numéricamente)
  let s = 0;
  for(const t of parsed.terms){
    if(t.n === -1) s += t.c / (Math.abs(x) || 1e-9);
    else s += t.c * Math.pow(x, t.n);
  }
  return s;
}

function updateAreaLabel(){
  const el = document.getElementById("areaLabel");
  if(!el) return;
  if(!state.parsed || !state.parsed.ok){ el.textContent = "—"; return; }
  if(state.phase === "flying" && state.rocket){
    el.textContent = "Área = " + state.parsed.F(state.rocket.x).toFixed(1);
    return;
  }
  if(state.assist && state.selectedTarget !== null){
    const t = state.targets.find(x => x.id === state.selectedTarget);
    if(t && state.assist){
      el.textContent = "Área hasta x=" + fmtX(t.x) + " = " + state.parsed.F(t.x).toFixed(1);
      return;
    }
  }
  el.textContent = "—";
}
