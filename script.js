/* ============================================
   宇宙科技风 · 交互脚本
   - 星空粒子画布（闪烁 + 星座连线 + 鼠标引力）
   - 自定义光标
   - 打字机效果
   - 滚动进度 / 导航高亮 / 移动端菜单
   - 滚动入场动画 + 数字滚动
   - 卡片 3D 倾斜
============================================ */

(function () {
  "use strict";

  /* ---------- 星空画布 ---------- */
  const canvas = document.getElementById("starfield");
  const ctx = canvas.getContext("2d");

  let stars = [];
  let w = 0;
  let h = 0;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const mouse = { x: -9999, y: -9999 };

  function resize() {
    w = canvas.width = Math.floor(window.innerWidth * DPR);
    h = canvas.height = Math.floor(window.innerHeight * DPR);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";

    const count = Math.min(220, Math.floor((w * h) / (DPR * DPR * 9000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: (Math.random() * 1.3 + 0.35) * DPR,
      vx: (Math.random() - 0.5) * 0.16 * DPR,
      vy: (Math.random() - 0.5) * 0.16 * DPR,
      tw: Math.random() * Math.PI * 2,
      ts: 0.008 + Math.random() * 0.02
    }));
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);

    for (const s of stars) {
      s.x += s.vx;
      s.y += s.vy;
      if (s.x < 0) s.x = w; else if (s.x > w) s.x = 0;
      if (s.y < 0) s.y = h; else if (s.y > h) s.y = 0;

      // 鼠标引力
      const dx = s.x - mouse.x;
      const dy = s.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 22500 * DPR * DPR) {
        const d = Math.sqrt(d2) || 1;
        const f = (150 * DPR - d) * 0.0016;
        s.x += (dx / d) * f;
        s.y += (dy / d) * f;
      }

      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(t * s.ts + s.tw));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(226, 236, 255, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    // 星座连线
    const linkDist = 130 * DPR;
    ctx.lineWidth = 0.6 * DPR;
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        const a = stars[i], b = stars[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkDist * linkDist) {
          const alpha = (1 - Math.sqrt(d2) / linkDist) * 0.22;
          ctx.strokeStyle = `rgba(108, 140, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    requestAnimationFrame(draw);
  }

  resize();
  requestAnimationFrame(draw);
  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX * DPR;
    mouse.y = e.clientY * DPR;
  });

  /* ---------- 自定义光标 ---------- */
  const dot = document.querySelector(".cursor-dot");
  const ring = document.querySelector(".cursor-ring");
  const hoverTargets = "a, button, .glass, input, textarea";

  if (dot && ring && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let mx = 0, my = 0, rx = 0, ry = 0;
    window.addEventListener("mousemove", (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
    });

    (function ringLoop() {
      rx += (mx - rx) * 0.14;
      ry += (my - ry) * 0.14;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      requestAnimationFrame(ringLoop);
    })();

    document.addEventListener("mouseover", (e) => {
      if (e.target.closest(hoverTargets)) ring.classList.add("is-hover");
    });
    document.addEventListener("mouseout", (e) => {
      if (e.target.closest(hoverTargets)) ring.classList.remove("is-hover");
    });
  }

  /* ---------- 打字机 ---------- */
  const phrases = ["全栈工程师", "AI 应用开发者", "创意开发者", "数字造梦者"];
  const typeEl = document.getElementById("typewriter");
  let pi = 0, ci = 0, deleting = false;

  function type() {
    const word = phrases[pi];
    ci += deleting ? -1 : 1;
    typeEl.textContent = word.slice(0, ci);

    let delay = deleting ? 45 : 95;
    if (!deleting && ci === word.length) {
      delay = 2100;
      deleting = true;
    } else if (deleting && ci === 0) {
      deleting = false;
      pi = (pi + 1) % phrases.length;
      delay = 450;
    }
    setTimeout(type, delay);
  }
  if (typeEl) type();

  /* ---------- 滚动进度 ---------- */
  const progress = document.querySelector(".scroll-progress");
  function updateProgress() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    progress.style.width = pct + "%";
  }

  /* ---------- 导航高亮 ---------- */
  const sections = ["hero", "about", "skills", "projects", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const navLinks = document.querySelectorAll(".nav__link");

  function highlightNav() {
    const pos = window.scrollY + window.innerHeight * 0.4;
    let current = 0;
    sections.forEach((sec, i) => {
      if (sec.offsetTop <= pos) current = i;
    });
    navLinks.forEach((link, i) => {
      link.classList.toggle("is-active", i === current);
    });
  }

  window.addEventListener("scroll", () => {
    updateProgress();
    highlightNav();
  }, { passive: true });
  updateProgress();
  highlightNav();

  /* ---------- 移动端菜单 ---------- */
  const toggle = document.getElementById("navToggle");
  const navMenu = document.getElementById("navLinks");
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
          const delay = Array.from(el.parentElement.children).indexOf(el) * 0.1;
          el.style.transitionDelay = delay + "s";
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
          const ease = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * ease);
          if (p < 1) requestAnimationFrame(tick);
        })(start);
        cio.unobserve(el);
      });
    },
    { threshold: 0.6 }
  );
  counters.forEach((el) => cio.observe(el));

  /* ---------- 卡片 3D 倾斜 ---------- */
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".glass").forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform =
          `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) translateY(-6px)`;
      });
      card.addEventListener("mouseleave", () => {
        card.style.transform = "";
      });
    });
  }

  /* ---------- 年份 ---------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
})();
