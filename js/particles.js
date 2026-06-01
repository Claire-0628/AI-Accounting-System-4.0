/**
 * particles.js — 星空粒子动画引擎 v2
 *
 * 纯 Canvas 实现，无外部依赖。
 * 效果层：
 *   Layer 1 (bg)  — 深空静态星点，缓慢漂移
 *   Layer 2 (mid) — 闪烁星点，呼吸式透明度变化
 *   Layer 3 (fg)  — 大颗亮星 + 偶尔流星划过
 * 新增：
 *   - 近距离粒子连线效果
 *   - 鼠标交互（周围粒子排斥）
 *   - 紫色星点主题色
 *
 * 调用 startStarfield(canvasId) 即可启动。
 */

// ============================================================
// 配置
// ============================================================

const STAR_CONFIG = {
  bg:    { count: 140, radius: [0.4, 1.0], speed: [0.02, 0.06], alpha: [0.15, 0.35], twinkle: false },
  mid:   { count: 90,  radius: [0.6, 1.6], speed: [0.04, 0.12], alpha: [0.3,  0.7],  twinkle: true  },
  fg:    { count: 35,  radius: [1.0, 2.5], speed: [0.08, 0.20], alpha: [0.5,  0.95], twinkle: true  },
  shootingStarInterval: [5000, 15000], // 流星间隔 (ms)
  connectionDistance: 120,              // 连线最大距离
  connectionOpacity: 0.06,              // 连线透明度
  mouseRadius: 140,                     // 鼠标影响半径
  mouseForce: 0.6                       // 鼠标排斥力度
};

// ============================================================
// Star 类
// ============================================================

class Star {
  constructor(w, h, layer) {
    const cfg = STAR_CONFIG[layer];
    this.x = Math.random() * w;
    this.y = Math.random() * h;
    this.r = cfg.radius[0] + Math.random() * (cfg.radius[1] - cfg.radius[0]);
    this.baseAlpha = cfg.alpha[0] + Math.random() * (cfg.alpha[1] - cfg.alpha[0]);
    this.alpha = this.baseAlpha;
    this.vx = (Math.random() - 0.5) * cfg.speed[1] * 0.3;
    this.vy = (Math.random() - 0.5) * cfg.speed[1] * 0.3;
    this.twinkle = cfg.twinkle;
    this.twinklePhase = Math.random() * Math.PI * 2;
    this.twinkleSpeed = 0.005 + Math.random() * 0.02;
    this.twinkleAmp = 0.1 + Math.random() * 0.25;
    this.layer = layer;
    // 紫色调星点颜色
    const hues = [220, 240, 260, 280, 210, 250];
    this.hue = hues[Math.floor(Math.random() * hues.length)];
    this.saturation = 30 + Math.random() * 50;
    this.lightness = 70 + Math.random() * 25;
  }

  update(w, h, time, mouse) {
    // 自然漂移
    this.x += this.vx;
    this.y += this.vy;

    // 鼠标排斥
    if (mouse && mouse.x !== null && mouse.y !== null) {
      const dx = this.x - mouse.x;
      const dy = this.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < STAR_CONFIG.mouseRadius && dist > 0) {
        const force = (1 - dist / STAR_CONFIG.mouseRadius) * STAR_CONFIG.mouseForce;
        this.x += (dx / dist) * force * 1.5;
        this.y += (dy / dist) * force * 1.5;
      }
    }

    // 边界回绕
    if (this.x < -10) this.x = w + 10;
    if (this.x > w + 10) this.x = -10;
    if (this.y < -10) this.y = h + 10;
    if (this.y > h + 10) this.y = -10;

    // 闪烁
    if (this.twinkle) {
      this.alpha = this.baseAlpha + Math.sin(time * this.twinkleSpeed + this.twinklePhase) * this.twinkleAmp;
      this.alpha = Math.max(0.05, Math.min(1, this.alpha));
    }
  }

  draw(ctx) {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);

    // 亮星加辉光 - 紫色主题
    if (this.r > 1.8 && this.alpha > 0.6) {
      ctx.shadowColor = `hsla(${this.hue}, 60%, 75%, ${this.alpha * 0.7})`;
      ctx.shadowBlur = this.r * 5;
    }

    ctx.fillStyle = `hsla(${this.hue}, ${this.saturation}%, ${this.lightness}%, ${this.alpha})`;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  }
}

// ============================================================
// ShootingStar 流星类
// ============================================================

class ShootingStar {
  constructor(w, h) {
    this.reset(w, h, true);
  }

  reset(w, h, initial) {
    this.x = initial ? Math.random() * w : w + 50 + Math.random() * 200;
    this.y = Math.random() * h * 0.6;
    this.len = 40 + Math.random() * 80;
    this.speed = 4 + Math.random() * 8;
    this.angle = Math.PI / 6 + Math.random() * (Math.PI / 6); // 30°-60°
    this.alpha = 0;
    this.fadeIn = true;
    this.life = 0;
    this.maxLife = 60 + Math.random() * 40; // frames
  }

  update(w, h) {
    this.x -= Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;
    this.life++;

    if (this.fadeIn) {
      this.alpha += 0.04;
      if (this.alpha >= 0.8) this.fadeIn = false;
    } else {
      this.alpha -= 0.015;
    }

    return this.life > this.maxLife || this.x < -100 || this.y > h + 100;
  }

  draw(ctx) {
    const x2 = this.x + Math.cos(this.angle) * this.len;
    const y2 = this.y - Math.sin(this.angle) * this.len;

    const gradient = ctx.createLinearGradient(this.x, this.y, x2, y2);
    gradient.addColorStop(0, `rgba(200,210,255,${this.alpha})`);
    gradient.addColorStop(1, `rgba(200,210,255,0)`);

    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 流星头部光点
    ctx.beginPath();
    ctx.arc(this.x, this.y, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${this.alpha * 0.9})`;
    ctx.fill();
  }
}

// ============================================================
// 主循环
// ============================================================

let starfieldRunning = false;
let starfieldAnimId = null;

/**
 * 启动星空背景动画
 * @param {string} canvasId - canvas 元素 ID
 */
function startStarfield(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let w = canvas.width = window.innerWidth;
  let h = canvas.height = window.innerHeight;
  let time = 0;

  // 鼠标状态
  const mouse = { x: null, y: null, targetX: null, targetY: null };

  // 创建星层 - 所有层
  const stars = [
    ...Array.from({ length: STAR_CONFIG.bg.count },  () => new Star(w, h, 'bg')),
    ...Array.from({ length: STAR_CONFIG.mid.count }, () => new Star(w, h, 'mid')),
    ...Array.from({ length: STAR_CONFIG.fg.count },  () => new Star(w, h, 'fg'))
  ];

  // 流星
  let shootingStar = null;
  let nextShootingStar = Date.now() + STAR_CONFIG.shootingStarInterval[0]
    + Math.random() * STAR_CONFIG.shootingStarInterval[1];

  // 窗口大小调整
  window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  // 鼠标跟踪（平滑插值用）
  canvas.addEventListener('mousemove', (e) => {
    mouse.targetX = e.clientX;
    mouse.targetY = e.clientY;
    if (mouse.x === null) { mouse.x = mouse.targetX; mouse.y = mouse.targetY; }
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.targetX = null;
    mouse.targetY = null;
  });
  // 触摸支持
  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length) {
      mouse.targetX = e.touches[0].clientX;
      mouse.targetY = e.touches[0].clientY;
      if (mouse.x === null) { mouse.x = mouse.targetX; mouse.y = mouse.targetY; }
    }
  }, { passive: true });
  canvas.addEventListener('touchend', () => {
    mouse.targetX = null;
    mouse.targetY = null;
  });

  starfieldRunning = true;

  function drawConnections() {
    const maxDist = STAR_CONFIG.connectionDistance;
    const maxDistSq = maxDist * maxDist;
    const opacity = STAR_CONFIG.connectionOpacity;

    // 只对 mid 和 fg 层的星点连线（bg 层太多，性能消耗大）
    const connectableStars = stars.filter(s => s.layer === 'mid' || s.layer === 'fg');

    for (let i = 0; i < connectableStars.length; i++) {
      for (let j = i + 1; j < connectableStars.length; j++) {
        const dx = connectableStars[i].x - connectableStars[j].x;
        const dy = connectableStars[i].y - connectableStars[j].y;
        const distSq = dx * dx + dy * dy;

        if (distSq < maxDistSq) {
          const dist = Math.sqrt(distSq);
          const alpha = opacity * (1 - dist / maxDist);
          ctx.beginPath();
          ctx.moveTo(connectableStars[i].x, connectableStars[i].y);
          ctx.lineTo(connectableStars[j].x, connectableStars[j].y);
          ctx.strokeStyle = `rgba(139, 150, 220, ${alpha})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }

  function frame() {
    if (!starfieldRunning) return;

    ctx.clearRect(0, 0, w, h);
    time++;

    // 鼠标位置平滑插值
    if (mouse.targetX !== null) {
      mouse.x += (mouse.targetX - mouse.x) * 0.08;
      mouse.y += (mouse.targetY - mouse.y) * 0.08;
    } else if (mouse.x !== null) {
      // 鼠标离开后缓慢归零
      mouse.x += ((mouse.targetX || w / 2) - mouse.x) * 0.02;
      mouse.y += ((mouse.targetY || h / 2) - mouse.y) * 0.02;
      if (Math.abs(mouse.x - w / 2) < 1) { mouse.x = null; mouse.y = null; }
    }

    // 绘制深空渐变底色
    const bgGrad = ctx.createRadialGradient(w * 0.3, h * 0.3, 0, w * 0.5, h * 0.5, Math.max(w, h));
    bgGrad.addColorStop(0, '#1a1a3e');
    bgGrad.addColorStop(0.5, '#0f0f2d');
    bgGrad.addColorStop(1, '#060618');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 绘制连线
    drawConnections();

    // 绘制星点
    for (const star of stars) {
      star.update(w, h, time, mouse);
      star.draw(ctx);
    }

    // 鼠标光晕 — 紫色光晕跟随
    if (mouse.x !== null && mouse.y !== null) {
      const glow = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 120);
      glow.addColorStop(0, 'rgba(99, 102, 241, 0.06)');
      glow.addColorStop(0.5, 'rgba(139, 92, 246, 0.03)');
      glow.addColorStop(1, 'rgba(99, 102, 241, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 120, 0, Math.PI * 2);
      ctx.fill();
    }

    // 流星逻辑
    const now = Date.now();
    if (!shootingStar && now >= nextShootingStar) {
      shootingStar = new ShootingStar(w, h);
      nextShootingStar = now + STAR_CONFIG.shootingStarInterval[0]
        + Math.random() * STAR_CONFIG.shootingStarInterval[1];
    }

    if (shootingStar) {
      const done = shootingStar.update(w, h);
      shootingStar.draw(ctx);
      if (done) shootingStar = null;
    }

    starfieldAnimId = requestAnimationFrame(frame);
  }

  frame();
}

/** 停止星空动画 */
function stopStarfield() {
  starfieldRunning = false;
  if (starfieldAnimId) {
    cancelAnimationFrame(starfieldAnimId);
    starfieldAnimId = null;
  }
}
