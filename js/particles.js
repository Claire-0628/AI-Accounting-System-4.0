/**
 * particles.js — 星空粒子动画引擎
 *
 * 纯 Canvas 实现，无外部依赖。
 * 效果层：
 *   Layer 1 (bg)  — 深空静态星点，缓慢漂移
 *   Layer 2 (mid) — 闪烁星点，呼吸式透明度变化
 *   Layer 3 (fg)  — 大颗亮星 + 偶尔流星划过
 *
 * 调用 startStarfield(canvasId) 即可启动。
 */

// ============================================================
// 配置
// ============================================================

const STAR_CONFIG = {
  bg:    { count: 120, radius: [0.4, 1.0], speed: [0.02, 0.06], alpha: [0.15, 0.35], twinkle: false },
  mid:   { count: 80,  radius: [0.6, 1.6], speed: [0.04, 0.12], alpha: [0.3,  0.7],  twinkle: true  },
  fg:    { count: 30,  radius: [1.0, 2.5], speed: [0.08, 0.20], alpha: [0.5,  0.95], twinkle: true  },
  shootingStarInterval: [4000, 12000] // 流星间隔 (ms)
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
  }

  update(w, h, time) {
    // 漂移
    this.x += this.vx;
    this.y += this.vy;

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

    // 亮星加辉光
    if (this.r > 1.8 && this.alpha > 0.6) {
      ctx.shadowColor = `rgba(180,200,255,${this.alpha * 0.6})`;
      ctx.shadowBlur = this.r * 4;
    }

    ctx.fillStyle = `rgba(220,230,255,${this.alpha})`;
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
    gradient.addColorStop(0, `rgba(255,255,255,${this.alpha})`);
    gradient.addColorStop(1, `rgba(255,255,255,0)`);

    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.stroke();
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

  // 创建星层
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

  starfieldRunning = true;

  function frame() {
    if (!starfieldRunning) return;

    ctx.clearRect(0, 0, w, h);
    time++;

    // 绘制星空背景渐变底色
    const bgGrad = ctx.createRadialGradient(w * 0.3, h * 0.3, 0, w * 0.5, h * 0.5, Math.max(w, h));
    bgGrad.addColorStop(0, '#1a1a3e');
    bgGrad.addColorStop(0.5, '#0f0f2d');
    bgGrad.addColorStop(1, '#060618');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 绘制星点
    for (const star of stars) {
      star.update(w, h, time);
      star.draw(ctx);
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
