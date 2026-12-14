/* ============================================
   宇宙科技风 · 交互脚本 v2
   - 星空：引力吸附 / 甩动散射 / 点击冲击波 / 双击超新星
          长按黑洞吸星 / 流星 / 点星星爆开 / 彩蛋
   - 光标 / 打字机 / 滚动动效
   - 游戏：星际收集者（收集星尘 · 躲避小行星 · 金色彗星）
============================================ */
(function () {
  "use strict";

  /* ---------- 工具 ---------- */
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;
  const dist2 = (ax, ay, bx, by) => {
    const dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  };
  const $ = (s) => document.querySelector(s);
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ============================================
     自定义光标
  ============================================ */
  const dot = $(".cursor-dot");
  const ring = $(".cursor-ring");
  let cmx = 0, cmy = 0, crx = 0, cry = 0;

  if (finePointer && dot && ring) {
    window.addEventListener("mousemove", (e) => {
      cmx = e.clientX; cmy = e.clientY;
      dot.style.transform = `translate(${cmx}px, ${cmy}px) translate(-50%, -50%)`;
    });
    (function ringLoop() {
      crx += (cmx - crx) * 0.14;
      cry += (cmy - cry) * 0.14;
      ring.style.transform = `translate(${crx}px, ${cry}px) translate(-50%, -50%)`;
      requestAnimationFrame(ringLoop);
    })();
    const hov = "a, button, .glass";
    document.addEventListener("mouseover", (e) => {
      if (e.target.closest(hov)) ring.classList.add("is-hover");
    });
    document.addEventListener("mouseout", (e) => {
      if (e.target.closest(hov)) ring.classList.remove("is-hover");
    });
  }

  /* ============================================
     星空画布：吸星 / 散星 / 冲击波 / 超新星 / 黑洞
  ============================================ */
  const sky = $("#starfield");
  const sctx = sky.getContext("2d");
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  let W = 0, H = 0;
  let stars = [], parts = [], rings = [], meteors = [];
  let meteTimer = rand(4, 8);
  let absorbed = 0;

  const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0 };
  let lastMoveT = 0, lastDirX = 0, lastDirT = 0, lastShakeT = 0;
  let vortex = false;

  function makeStar(edge) {
    let x, y;
    if (edge === "left") { x = -10; y = rand(0, H); }
    else if (edge === "right") { x = W + 10; y = rand(0, H); }
    else if (edge === "top") { x = rand(0, W); y = -10; }
    else if (edge === "bottom") { x = rand(0, W); y = H + 10; }
    else { x = rand(0, W); y = rand(0, H); }
    const baseR = rand(0.5, 1.9);
    return {
      x, y,
      vx: rand(-14, 14), vy: rand(-14, 14),
      r: baseR, baseR,
      tw: Math.random() * TAU,
      ts: rand(1.5, 4),
      cap: false, grow: 0
    };
  }

  function respawn(st) {
    const edge = ["left", "right", "top", "bottom"][(Math.random() * 4) | 0];
    const n = makeStar(edge);
    n.r = 0.6; n.grow = 0.8;
    Object.assign(st, n);
  }

  function buildStars() {
    const count = clamp(Math.round((W * H) / 9000), 90, 260);
    stars = Array.from({ length: count }, () => makeStar());
  }

  /* ---------- 特效 ---------- */
  function burst(x, y, n, color, spd, life) {
    for (let i = 0; i < n && parts.length < 300; i++) {
      const a = Math.random() * TAU;
      const s = rand(spd * 0.3, spd);
      parts.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(life * 0.5, life), t: life,
        color, size: rand(1.2, 3)
      });
    }
  }

  function shockwave(x, y, power, radius) {
    rings.push({ x, y, r: 8, v: radius * 3.2, max: radius, a: 0.85, power });
    for (const st of stars) {
      if (st.cap) continue;
      const d = Math.sqrt(dist2(st.x, st.y, x, y));
      if (d < radius && d > 0.01) {
        const f = (1 - d / radius) * power;
        st.vx += ((st.x - x) / d) * f;
        st.vy += ((st.y - y) / d) * f;
      }
    }
  }

  function supernova(x, y) {
    shockwave(x, y, 24, 640);
    burst(x, y, 70, "#4de3ff", 620, 1.1);
    burst(x, y, 50, "#b16cff", 460, 1.4);
    document.body.classList.add("is-shaking");
    setTimeout(() => document.body.classList.remove("is-shaking"), 450);
  }

  function shakeAt(x, y, power) {
    lastShakeT = performance.now();
    shockwave(x, y, power * 2.2, 300 + power * 14);
    burst(x, y, 14, "#4de3ff", 300 + power * 12, 0.8);
    document.body.classList.add("is-shaking");
    setTimeout(() => document.body.classList.remove("is-shaking"), 320);
  }

  function spawnMeteor() {
    if (meteors.length >= 3) return;
    const fromLeft = Math.random() < 0.5;
    meteors.push({
      x: fromLeft ? rand(-0.1, 0.2) * W : rand(0.8, 1.1) * W,
      y: rand(-40, H * 0.35),
      vx: (fromLeft ? 1 : -1) * rand(260, 430),
      vy: rand(140, 260),
      life: 3
    });
  }

  /* ---------- 更新 ---------- */
  function updateSky(dt) {
    const magnet = vortex ? 390 : 170;
    const absorb = vortex ? 60 : 26;

    for (const st of stars) {
      if (st.grow > 0) {
        st.grow -= dt;
        st.r = Math.min(st.baseR, st.r + st.baseR * dt * 1.4);
      }

      if (!st.cap) {
        const d = Math.sqrt(dist2(st.x, st.y, mouse.x, mouse.y));
        if (d < absorb) {
          st.cap = true;
          absorbed++;
          if (absorbed >= 15) {
            absorbed = 0;
            burst(mouse.x, mouse.y, 10, "#fff", 180, 0.6);
          }
        } else if (d < magnet) {
          const f = (1 - d / magnet) * (vortex ? 5200 : 2600) * dt;
          st.vx += ((mouse.x - st.x) / d) * f;
          st.vy += ((mouse.y - st.y) / d) * f;
        }
        st.vx *= 1 - 0.5 * dt;
        st.vy *= 1 - 0.5 * dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
      } else {
        // 螺旋吸入黑洞
        const dx = mouse.x - st.x, dy = mouse.y - st.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const sp = 1 - Math.exp(-16 * dt);
        const tan = (-dy / d) * 40 * dt;
        st.x += dx * sp + tan;
        st.y += dy * sp + (dx / d) * 40 * dt;
        st.r -= st.r * 3.2 * dt + 0.4 * dt;
        if (st.r <= 0.6) respawn(st);
      }

      if (!st.cap) {
        if (st.x < -30) st.x = W + 30; else if (st.x > W + 30) st.x = -30;
        if (st.y < -30) st.y = H + 30; else if (st.y > H + 30) st.y = -30;
      }
    }

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - 1.8 * dt; p.vy *= 1 - 1.8 * dt;
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += r.v * dt;
      r.a -= 1.4 * dt;
      if (r.a <= 0 || r.r > r.max) rings.splice(i, 1);
    }

    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.life -= dt;
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.life <= 0 || m.x < -300 || m.x > W + 300 || m.y > H + 200) meteors.splice(i, 1);
    }

    meteTimer -= dt;
    if (meteTimer <= 0) { spawnMeteor(); meteTimer = rand(7, 15); }
  }

  /* ---------- 绘制 ---------- */
  function drawSky(t) {
    sctx.clearRect(0, 0, W, H);

    for (const st of stars) {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * st.ts + st.tw));
      sctx.globalAlpha = tw * 0.22;
      sctx.fillStyle = "#8fa8ff";
      sctx.beginPath(); sctx.arc(st.x, st.y, st.r * 3.2, 0, TAU); sctx.fill();
      sctx.globalAlpha = tw;
      sctx.fillStyle = "#e8eeff";
      sctx.beginPath(); sctx.arc(st.x, st.y, st.r, 0, TAU); sctx.fill();
    }
    sctx.globalAlpha = 1;

    // 星座连线
    const link = 130;
    sctx.lineWidth = 0.7;
    for (let i = 0; i < stars.length; i++) {
      const a = stars[i];
      if (a.cap) continue;
      for (let j = i + 1; j < stars.length; j++) {
        const b = stars[j];
        if (b.cap) continue;
        const d2 = dist2(a.x, a.y, b.x, b.y);
        if (d2 < link * link) {
          sctx.strokeStyle = `rgba(108,140,255,${((1 - Math.sqrt(d2) / link) * 0.2).toFixed(3)})`;
          sctx.beginPath(); sctx.moveTo(a.x, a.y); sctx.lineTo(b.x, b.y); sctx.stroke();
        }
      }
    }

    // 流星
    for (const m of meteors) {
      const g = sctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.35, m.y - m.vy * 0.35);
      g.addColorStop(0, "rgba(220,240,255,0.9)");
      g.addColorStop(1, "rgba(108,140,255,0)");
      sctx.strokeStyle = g;
      sctx.lineWidth = 2;
      sctx.beginPath();
      sctx.moveTo(m.x, m.y);
      sctx.lineTo(m.x - m.vx * 0.35, m.y - m.vy * 0.35);
      sctx.stroke();
      sctx.fillStyle = "rgba(255,255,255,0.95)";
      sctx.beginPath(); sctx.arc(m.x, m.y, 2, 0, TAU); sctx.fill();
    }

    // 粒子
    for (const p of parts) {
      sctx.globalAlpha = clamp(p.life / p.t, 0, 1);
      sctx.fillStyle = p.color;
      sctx.beginPath(); sctx.arc(p.x, p.y, p.size, 0, TAU); sctx.fill();
    }
    sctx.globalAlpha = 1;

    // 冲击波环
    for (const r of rings) {
      sctx.globalAlpha = clamp(r.a, 0, 1);
      sctx.strokeStyle = r.power > 18 ? "#b16cff" : "#4de3ff";
      sctx.lineWidth = 1.6;
      sctx.beginPath(); sctx.arc(r.x, r.y, r.r, 0, TAU); sctx.stroke();
      sctx.globalAlpha = r.a * 0.25;
      sctx.beginPath(); sctx.arc(r.x, r.y, r.r * 0.7, 0, TAU); sctx.stroke();
    }
    sctx.globalAlpha = 1;
  }

  let lastT = performance.now();
  function skyLoop(t) {
    const dt = clamp((t - lastT) / 1000, 0, 0.05);
    lastT = t;
    updateSky(dt);
    drawSky(t / 1000);
    requestAnimationFrame(skyLoop);
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    sky.width = W * DPR; sky.height = H * DPR;
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildStars();
  }
  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(skyLoop);

  /* ---------- 鼠标交互 ---------- */
  if (finePointer) {
    window.addEventListener("mousemove", (e) => {
      const x = e.clientX, y = e.clientY;
      const now = performance.now();
      const dt = Math.max(1, now - lastMoveT);
      const vx = ((x - mouse.x) * 1000) / dt;
      const vy = ((y - mouse.y) * 1000) / dt;
      const speed = Math.hypot(vx, vy);

      mouse.vx = vx; mouse.vy = vy;
      mouse.x = x; mouse.y = y;

      // 抖鼠标散开：方向急转 或 高速掠过
      const dirX = Math.sign(vx);
      if (dirX !== 0 && dirX !== lastDirX) {
        if (now - lastDirT < 95 && Math.abs(vx) > 900 && now - lastShakeT > 220) {
          shakeAt(x, y, 9 + Math.min(14, speed * 0.004));
        }
        lastDirX = dirX; lastDirT = now;
      }
      if (speed > 2400 && now - lastShakeT > 220) {
        shakeAt(x, y, 10 + Math.min(16, speed * 0.003));
      }

      // 高速光标尾迹
      if (speed > 1500 && parts.length < 240) {
        parts.push({
          x, y,
          vx: -vx * 0.06, vy: -vy * 0.06,
          life: 0.5, t: 0.5,
          color: "#4de3ff", size: rand(1, 2.2)
        });
      }

      lastMoveT = now;
    });

    window.addEventListener("mousedown", (e) => {
      if (e.button === 0) {
        vortex = true;
        if (ring) ring.classList.add("is-vortex");
      }
    });
    window.addEventListener("mouseup", () => {
      vortex = false;
      if (ring) ring.classList.remove("is-vortex");
      lastDirX = 0;
    });

    window.addEventListener("click", (e) => {
      if (e.target.closest("#gameCanvas")) return;
      const x = e.clientX, y = e.clientY;
      // 点中星星 → 星星爆开
      for (const st of stars) {
        if (st.cap) continue;
        if (dist2(st.x, st.y, x, y) < 400) {
          burst(st.x, st.y, 9, "#ffd27a", 260, 0.7);
          respawn(st);
          return;
        }
      }
      shockwave(x, y, 8, 220);
      burst(x, y, 8, "#6c8cff", 200, 0.6);
    });

    window.addEventListener("dblclick", (e) => supernova(e.clientX, e.clientY));
  }

  /* ============================================
     彩蛋与提示
  ============================================ */
  function toast(msg, ms) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), ms || 2600);
  }

  const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  let kIdx = 0;
  window.addEventListener("keydown", (e) => {
    if (e.target.matches("input,textarea")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
    if (k === KONAMI[kIdx]) {
      kIdx++;
      if (kIdx === KONAMI.length) { kIdx = 0; konami(); }
    } else {
      kIdx = k === KONAMI[0] ? 1 : 0;
    }
    if (k === "s") spawnMeteor();
  });

  function konami() {
    supernova(W / 2, H / 2);
    for (let i = 0; i < 80; i++) stars.push(makeStar());
    if (stars.length > 320) stars = stars.slice(0, 320);
    toast("✦ 隐藏彩蛋 · 星光大爆发 ✦");
    setTimeout(() => supernova(rand(W * 0.2, W * 0.8), rand(H * 0.2, H * 0.6)), 600);
  }

  /* ============================================
     打字机
  ============================================ */
  const phrases = ["全栈工程师", "AI 应用开发者", "创意开发者", "数字造梦者"];
  const typeEl = $("#typewriter");
  let pi = 0, ci = 0, deleting = false;

  function type() {
    const word = phrases[pi];
    ci += deleting ? -1 : 1;
    typeEl.textContent = word.slice(0, ci);
    let delay = deleting ? 45 : 95;
    if (!deleting && ci === word.length) { delay = 2100; deleting = true; }
    else if (deleting && ci === 0) { deleting = false; pi = (pi + 1) % phrases.length; delay = 450; }
    setTimeout(type, delay);
  }
  if (typeEl) type();

  /* ---------- 滚动进度 & 导航高亮 ---------- */
  const progress = $(".scroll-progress");
  const sections = ["hero", "about", "skills", "projects", "game", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const navLinks = document.querySelectorAll(".nav__link");

  function updateProgress() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
  }
  function highlightNav() {
    const pos = window.scrollY + window.innerHeight * 0.4;
    let current = 0;
    sections.forEach((sec, i) => { if (sec.offsetTop <= pos) current = i; });
    navLinks.forEach((link, i) => link.classList.toggle("is-active", i === current));
  }
  window.addEventListener("scroll", () => { updateProgress(); highlightNav(); }, { passive: true });
  updateProgress(); highlightNav();

  /* ---------- 移动端菜单 ---------- */
  const toggle = $("#navToggle");
  const navMenu = $("#navLinks");
  toggle.addEventListener("click", () => {
    toggle.classList.toggle("is-open");
    navMenu.classList.toggle("is-open");
  });
  navLinks.forEach((link) =>
    link.addEventListener("click", () => {
      toggle.classList.remove("is-open");
      navMenu.classList.remove("is-open");
    })
  );

  /* ---------- 滚动入场动画 ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          el.style.transitionDelay = Array.from(el.parentElement.children).indexOf(el) * 0.1 + "s";
          el.classList.add("is-visible");
          io.unobserve(el);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealEls.forEach((el) => io.observe(el));

  /* ---------- 数字滚动 ---------- */
  const counters = document.querySelectorAll("[data-count]");
  const cio = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = +el.dataset.count;
        const dur = 1600;
        const start = performance.now();
        (function tick(now) {
          const p = Math.min((now - start) / dur, 1);
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(tick);
        })(start);
        cio.unobserve(el);
      });
    },
    { threshold: 0.6 }
  );
  counters.forEach((el) => cio.observe(el));

  /* ---------- 卡片 3D 倾斜（游戏卡片除外） ---------- */
  if (finePointer) {
    document.querySelectorAll(".glass:not(.game)").forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform =
          `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) translateY(-6px)`;
      });
      card.addEventListener("mouseleave", () => { card.style.transform = ""; });
    });
  }

  /* ============================================
     游戏：星际收集者
  ============================================ */
  (function gameInit() {
    const gcanvas = $("#gameCanvas");
    const gctx = gcanvas.getContext("2d");
    const stage = gcanvas.parentElement;
    const overlay = $("#gameOverlay");
    const gTitle = $("#gameTitle");
    const gText = $("#gameText");
    const gBtn = $("#gameStart");
    const scoreEl = $("#gameScore");
    const bestEl = $("#gameBest");
    const livesEl = $("#gameLives");
    const muteBtn = $("#gameMute");

    let gw = 0, gh = 0, gLast = 0;
    let muted = localStorage.getItem("stardust-mute") === "1";
    let AC = null;

    const G = {
      state: "idle",
      score: 0,
      best: +(localStorage.getItem("stardust-best") || 0),
      lives: 3, level: 1, inv: 0, boost: false, t: 0,
      ship: { x: 0, y: 0, tx: 0, ty: 0, ang: 0, px: 0, py: 0 },
      stars: [], asters: [], parts: [], floats: [], comets: [],
      tAster: 1, tComet: 7
    };

    bestEl.textContent = G.best;
    muteBtn.textContent = muted ? "🔇" : "🔊";

    /* 音效 */
    function ac() {
      if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }
      if (AC && AC.state === "suspended") AC.resume().catch(() => {});
      return AC;
    }
    function blip(f0, f1, dur, type, vol) {
      if (muted) return;
      const a = ac(); if (!a) return;
      try {
        const o = a.createOscillator(), g = a.createGain();
        o.type = type || "sine";
        o.frequency.setValueAtTime(f0, a.currentTime);
        o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 || f0), a.currentTime + dur);
        g.gain.setValueAtTime(vol || 0.08, a.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
        o.connect(g).connect(a.destination);
        o.start(); o.stop(a.currentTime + dur + 0.02);
      } catch (_) {}
    }

    function resizeGame() {
      const r = stage.getBoundingClientRect();
      gw = Math.max(280, r.width); gh = Math.max(240, r.height);
      gcanvas.width = gw * DPR; gcanvas.height = gh * DPR;
      gctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (!G.ship.x) { G.ship.x = gw / 2; G.ship.y = gh * 0.72; }
      G.ship.tx = clamp(G.ship.tx || G.ship.x, 8, gw - 8);
      G.ship.ty = clamp(G.ship.ty || G.ship.y, 8, gh - 8);
    }
    resizeGame();
    window.addEventListener("resize", resizeGame);

    function spawnStar() {
      const m = 40;
      G.stars.push({ x: rand(m, gw - m), y: rand(m, gh - m), r: rand(4, 7), ph: Math.random() * TAU, tw: rand(3, 6) });
    }
    function spawnAster() {
      const r = rand(13, 22) + Math.min(10, G.level * 0.8);
      const n = 9 + ((Math.random() * 4) | 0);
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(rand(0.72, 1.28));
      G.asters.push({
        x: rand(30, gw - 30), y: -40,
        vx: rand(-46, 46), vy: rand(95, 150) + G.level * 13,
        r, rot: Math.random() * TAU, vr: rand(-1.4, 1.4), pts, n
      });
    }
    function spawnComet() {
      G.comets.push({ x: -60, y: rand(gh * 0.15, gh * 0.55), vx: rand(380, 540), vy: rand(-30, 30), r: 7, trail: [] });
    }

    function resetGame() {
      G.score = 0; G.lives = 3; G.level = 1;
      G.stars = []; G.asters = []; G.parts = []; G.floats = []; G.comets = [];
      G.tAster = 0.6; G.tComet = 7; G.inv = 0; G.t = 0;
      G.ship.x = G.ship.tx = gw / 2;
      G.ship.y = G.ship.ty = gh * 0.72;
      G.ship.ang = 0;
      for (let i = 0; i < 6; i++) spawnStar();
      scoreEl.textContent = "0";
      livesEl.textContent = "❤❤❤";
    }

    function showOverlay(title, text, btn) {
      gTitle.textContent = title;
      gText.innerHTML = text;
      gBtn.textContent = btn;
      overlay.classList.remove("is-hidden");
    }
    function hideOverlay() { overlay.classList.add("is-hidden"); }

    function startGame() {
      ac();
      resetGame();
      G.state = "playing";
      hideOverlay();
      gLast = performance.now();
      requestAnimationFrame(gLoop);
    }
    function pauseGame() {
      if (G.state !== "playing") return;
      G.state = "paused";
      showOverlay("⏸ 已暂停", "飞船正在星港待命", "继续游戏");
    }
    function resumeGame() {
      ac();
      G.state = "playing";
      hideOverlay();
      gLast = performance.now();
      requestAnimationFrame(gLoop);
    }
    function gameOver() {
      G.state = "over";
      blip(400, 90, 0.7, "sawtooth", 0.1);
      const newBest = G.score > G.best;
      if (newBest) {
        G.best = G.score;
        localStorage.setItem("stardust-best", G.best);
        bestEl.textContent = G.best;
      }
      showOverlay(
        "🚀 飞船坠毁",
        `本次得分 <b>${G.score}</b><br/>历史最佳 <b>${G.best}</b>${newBest ? "<br/>✦ 新纪录 ✦" : ""}`,
        "再来一局"
      );
      burstGame(G.ship.x, G.ship.y, 46, "#b16cff", 420, 1.2);
      burstGame(G.ship.x, G.ship.y, 26, "#4de3ff", 300, 0.9);
    }

    function burstGame(x, y, n, color, spd, life) {
      for (let i = 0; i < n && G.parts.length < 260; i++) {
        const a = Math.random() * TAU, s = rand(spd * 0.3, spd);
        G.parts.push({
          x, y,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: rand(life * 0.5, life), t: life,
          color, size: rand(1.5, 3.5)
        });
      }
    }

    function hit() {
      G.lives--;
      livesEl.textContent = "❤".repeat(G.lives) + "🤍".repeat(3 - G.lives);
      blip(150, 60, 0.3, "sawtooth", 0.12);
      burstGame(G.ship.x, G.ship.y, 34, "#ff9f6c", 380, 0.9);
      G.inv = 1.8;
      if (G.lives <= 0) gameOver();
    }

    function collect(x, y, val, color) {
      G.score += val;
      scoreEl.textContent = G.score;
      G.floats.push({ x, y, text: "+" + val, color, life: 0.9, t: 0.9 });
      const lvl = 1 + Math.floor(G.score / 150);
      if (lvl > G.level) {
        G.level = lvl;
        toast(`✦ 进入第 ${lvl} 层星域 ✦`);
        blip(523, 784, 0.25, "triangle", 0.09);
      }
      if (val >= 50) blip(660, 990, 0.3, "sine", 0.1);
      else blip(880, 1320, 0.09, "sine", 0.07);
    }

    function updateGame(dt) {
      G.t += dt;
      const sh = G.ship;

      const k = Math.min(1, dt * (G.boost ? 13 : 8));
      sh.px = sh.x; sh.py = sh.y;
      sh.x += (sh.tx - sh.x) * k;
      sh.y += (sh.ty - sh.y) * k;
      const mvx = sh.x - sh.px, mvy = sh.y - sh.py;
      if (Math.hypot(mvx, mvy) > 1) {
        let d = Math.atan2(mvy, mvx) - sh.ang;
        while (d > Math.PI) d -= TAU;
        while (d < -Math.PI) d += TAU;
        sh.ang += d * Math.min(1, dt * 12);
      }
      if (G.inv > 0) G.inv -= dt;

      G.tAster -= dt;
      if (G.tAster <= 0) {
        spawnAster();
        G.tAster = Math.max(0.32, 0.95 - G.level * 0.06) * rand(0.8, 1.25);
      }
      G.tComet -= dt;
      if (G.tComet <= 0) { spawnComet(); G.tComet = rand(8, 13); }

      for (let i = G.stars.length - 1; i >= 0; i--) {
        const s = G.stars[i];
        const rr = s.r + 13;
        if (dist2(s.x, s.y, sh.x, sh.y) < rr * rr) {
          G.stars.splice(i, 1);
          spawnStar();
          collect(s.x, s.y, 10, "#4de3ff");
          burstGame(s.x, s.y, 12, "#ffe9a3", 260, 0.6);
        }
      }

      for (let i = G.asters.length - 1; i >= 0; i--) {
        const a = G.asters[i];
        a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
        if (a.y > gh + 60 || a.x < -80 || a.x > gw + 80) { G.asters.splice(i, 1); continue; }
        const rr = a.r * 0.85 + 11;
        if (G.inv <= 0 && dist2(a.x, a.y, sh.x, sh.y) < rr * rr) {
          G.asters.splice(i, 1);
          hit();
          if (G.state !== "playing") return;
        }
      }

      for (let i = G.comets.length - 1; i >= 0; i--) {
        const c = G.comets[i];
        c.trail.push({ x: c.x, y: c.y, life: 0.5, t: 0.5 });
        c.x += c.vx * dt; c.y += c.vy * dt;
        const rr = c.r + 16;
        if (dist2(c.x, c.y, sh.x, sh.y) < rr * rr) {
          G.comets.splice(i, 1);
          collect(c.x, c.y, 50, "#ffd27a");
          burstGame(c.x, c.y, 30, "#ffd27a", 420, 1);
          continue;
        }
        if (c.x > gw + 120) G.comets.splice(i, 1);
      }
      for (const c of G.comets)
        for (let j = c.trail.length - 1; j >= 0; j--) {
          c.trail[j].life -= dt;
          if (c.trail[j].life <= 0) c.trail.splice(j, 1);
        }

      for (let i = G.parts.length - 1; i >= 0; i--) {
        const p = G.parts[i];
        p.life -= dt;
        if (p.life <= 0) { G.parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.6 * dt;
      }
      for (let i = G.floats.length - 1; i >= 0; i--) {
        const f = G.floats[i];
        f.life -= dt; f.y -= 34 * dt;
        if (f.life <= 0) G.floats.splice(i, 1);
      }
    }

    function drawShip() {
      const sh = G.ship;
      const blink = G.inv > 0 && Math.sin(G.t * 26) > 0;
      gctx.save();
      gctx.translate(sh.x, sh.y);
      gctx.rotate(sh.ang);
      gctx.globalAlpha = blink ? 0.3 : 1;

      const fl = G.boost ? rand(14, 22) : rand(7, 12);
      const fg = gctx.createLinearGradient(-10, 0, -10 - fl, 0);
      fg.addColorStop(0, "rgba(77,227,255,0.95)");
      fg.addColorStop(1, "rgba(77,227,255,0)");
      gctx.fillStyle = fg;
      gctx.beginPath();
      gctx.moveTo(-8, -4.5); gctx.lineTo(-10 - fl, 0); gctx.lineTo(-8, 4.5);
      gctx.closePath(); gctx.fill();

      const bg = gctx.createLinearGradient(-12, 0, 16, 0);
      bg.addColorStop(0, "#3d5cff");
      bg.addColorStop(1, "#4de3ff");
      gctx.fillStyle = bg;
      gctx.beginPath();
      gctx.moveTo(16, 0); gctx.lineTo(-10, 8); gctx.lineTo(-5, 0); gctx.lineTo(-10, -8);
      gctx.closePath(); gctx.fill();
      gctx.strokeStyle = "rgba(255,255,255,0.65)";
      gctx.lineWidth = 1;
      gctx.stroke();

      gctx.fillStyle = "#eaffff";
      gctx.beginPath(); gctx.arc(4, 0, 2.6, 0, TAU); gctx.fill();

      if (G.inv > 0) {
        gctx.globalAlpha = 0.25 + 0.15 * Math.sin(G.t * 14);
        gctx.strokeStyle = "#4de3ff";
        gctx.lineWidth = 1.5;
        gctx.beginPath(); gctx.arc(0, 0, 22, 0, TAU); gctx.stroke();
      }
      gctx.restore();
    }

    function drawGame() {
      gctx.clearRect(0, 0, gw, gh);

      for (const s of G.stars) {
        const tw = 0.6 + 0.4 * Math.sin(G.t * s.tw + s.ph);
        gctx.save();
        gctx.translate(s.x, s.y);
        gctx.globalAlpha = tw;
        gctx.fillStyle = "#ffe9a3";
        gctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + Math.PI / 4;
          gctx.moveTo(0, 0);
          gctx.lineTo(Math.cos(a) * s.r * 1.9, Math.sin(a) * s.r * 1.9);
          gctx.lineTo(Math.cos(a + Math.PI / 4) * s.r * 0.8, Math.sin(a + Math.PI / 4) * s.r * 0.8);
          gctx.lineTo(Math.cos(a + Math.PI / 2) * s.r * 0.8, Math.sin(a + Math.PI / 2) * s.r * 0.8);
        }
        gctx.closePath(); gctx.fill();
        gctx.globalAlpha = tw * 0.35;
        gctx.beginPath(); gctx.arc(0, 0, s.r * 2.6, 0, TAU); gctx.fill();
        gctx.restore();
      }
      gctx.globalAlpha = 1;

      for (const a of G.asters) {
        gctx.save();
        gctx.translate(a.x, a.y);
        gctx.rotate(a.rot);
        const g = gctx.createLinearGradient(-a.r, -a.r, a.r, a.r);
        g.addColorStop(0, "#8b93a8");
        g.addColorStop(1, "#3a4157");
        gctx.fillStyle = g;
        gctx.beginPath();
        for (let i = 0; i < a.n; i++) {
          const ang = (i / a.n) * TAU;
          const rr = a.r * a.pts[i];
          if (i === 0) gctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else gctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        gctx.closePath(); gctx.fill();
        gctx.strokeStyle = "rgba(255,255,255,0.18)";
        gctx.lineWidth = 1.2;
        gctx.stroke();
        gctx.restore();
      }

      for (const c of G.comets) {
        for (const tr of c.trail) {
          gctx.globalAlpha = clamp(tr.life / tr.t, 0, 1) * 0.5;
          gctx.fillStyle = "#ffd27a";
          gctx.beginPath(); gctx.arc(tr.x, tr.y, 3.4, 0, TAU); gctx.fill();
        }
        gctx.globalAlpha = 1;
        const g = gctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 2.6);
        g.addColorStop(0, "rgba(255,240,200,1)");
        g.addColorStop(0.4, "rgba(255,210,122,0.9)");
        g.addColorStop(1, "rgba(255,180,60,0)");
        gctx.fillStyle = g;
        gctx.beginPath(); gctx.arc(c.x, c.y, c.r * 2.6, 0, TAU); gctx.fill();
      }

      drawShip();

      for (const p of G.parts) {
        gctx.globalAlpha = clamp(p.life / p.t, 0, 1);
        gctx.fillStyle = p.color;
        gctx.beginPath(); gctx.arc(p.x, p.y, p.size, 0, TAU); gctx.fill();
      }
      gctx.globalAlpha = 1;

      gctx.font = "700 15px 'Space Grotesk', sans-serif";
      for (const f of G.floats) {
        gctx.globalAlpha = clamp(f.life / f.t, 0, 1);
        gctx.fillStyle = f.color;
        gctx.fillText(f.text, f.x, f.y);
      }
      gctx.globalAlpha = 1;
    }

    function gLoop(t) {
      if (G.state !== "playing") return;
      const dt = clamp((t - gLast) / 1000, 0, 0.05);
      gLast = t;
      updateGame(dt);
      if (G.state !== "playing") return;
      drawGame();
      requestAnimationFrame(gLoop);
    }

    gBtn.addEventListener("click", () => {
      if (G.state === "paused") resumeGame();
      else startGame();
    });

    gcanvas.addEventListener("mousemove", (e) => {
      const r = gcanvas.getBoundingClientRect();
      G.ship.tx = clamp(e.clientX - r.left, 8, gw - 8);
      G.ship.ty = clamp(e.clientY - r.top, 8, gh - 8);
    });
    gcanvas.addEventListener("mousedown", (e) => {
      if (e.button === 0) G.boost = true;
    });
    window.addEventListener("mouseup", () => { G.boost = false; });

    muteBtn.addEventListener("click", () => {
      muted = !muted;
      localStorage.setItem("stardust-mute", muted ? "1" : "0");
      muteBtn.textContent = muted ? "🔇" : "🔊";
    });

    const gio = new IntersectionObserver(
      (entries) => entries.forEach((en) => { if (!en.isIntersecting) pauseGame(); }),
      { threshold: 0.25 }
    );
    gio.observe(stage);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) pauseGame();
    });

    if (G.best > 0) {
      showOverlay(
        "🕹 星际收集者",
        "移动鼠标操控飞船，收集 ✦ 星尘得分<br/>躲避小行星，抓住金色彗星 +50<br/>长按鼠标 = 引擎加速<br/><br/>历史最佳 <b>" + G.best + "</b>",
        "开始游戏"
      );
    }
  })();

  /* ---------- 年份 ---------- */
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
})();
