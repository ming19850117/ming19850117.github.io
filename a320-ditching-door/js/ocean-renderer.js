/**
 * 实时 HTML5 Canvas 水上迫降（Ditching）视景渲染器
 * 同时驱动：1) 舱门观察窗小屏  2) 贴窗近距观察放大屏  3) 开门后门外海面与滑梯救生筏展开视景
 */

(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  class OceanSceneRenderer {
  constructor() {
    this.targets = []; // { canvas, mode: 'window' | 'zoom' | 'exterior' }
    this.state = {
      waterLevel: 26,
      seaState: 1,
      timeOfDay: 'day',
      outsideFire: false,
      doorOpenRatio: 0, // 0..1
      raftState: 'stowed', // 'stowed' | 'no_slide_disarmed' | 'deflated_limp' | 'inflating' | 'inflated' | 'failed_permanently'
      raftInflateProgress: 0, // 0..1
      flooding: false,
      floodProgress: 0, // 0..1
      showSillGuide: true,
    };

    this.time = 0;
    this.rafId = null;
    this.particles = this.initParticles();
    this.rainDrops = this.initRain();
    this.glassDrops = this.initGlassDrops();
  }

  initParticles() {
    const arr = [];
    for (let i = 0; i < 42; i++) {
      arr.push({
        x: Math.random(),
        y: Math.random(),
        speed: 0.25 + Math.random() * 0.6,
        size: 0.5 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }

  initRain() {
    const arr = [];
    for (let i = 0; i < 65; i++) {
      arr.push({
        x: Math.random(),
        y: Math.random(),
        len: 0.04 + Math.random() * 0.06,
        speed: 1.4 + Math.random() * 1.2,
      });
    }
    return arr;
  }

  initGlassDrops() {
    const arr = [];
    for (let i = 0; i < 24; i++) {
      arr.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.5 + Math.random() * 3.2,
        speed: 0.04 + Math.random() * 0.08,
      });
    }
    return arr;
  }

  registerCanvas(canvas, mode) {
    if (!canvas) return;
    this.targets.push({ canvas, ctx: canvas.getContext('2d'), mode });
  }

  updateState(partial) {
    Object.assign(this.state, partial);
  }

  start() {
    if (this.rafId) return;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      this.time += dt;

      if (this.state.raftState === 'inflating') {
        this.state.raftInflateProgress = Math.min(1, this.state.raftInflateProgress + dt * 0.55);
      }
      if (this.state.flooding) {
        this.state.floodProgress = Math.min(1, this.state.floodProgress + dt * 0.7);
      }

      for (const t of this.targets) {
        // 不可见的放大模态不浪费绘制算力
        if (t.canvas.offsetParent === null) continue;
        this.renderTarget(t.ctx, t.canvas.width, t.canvas.height, t.mode);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  getPalette() {
    const { timeOfDay, outsideFire } = this.state;
    if (timeOfDay === 'night') {
      return {
        skyTop: '#030712',
        skyBottom: outsideFire ? '#3b150e' : '#0f1d35',
        seaFar: '#071326',
        seaMid: '#0b223f',
        seaNear: '#0f3057',
        foam: 'rgba(186, 220, 255, 0.35)',
        ambientLight: 'rgba(30, 58, 138, 0.16)',
      };
    }
    if (timeOfDay === 'dusk') {
      return {
        skyTop: '#1e293b',
        skyBottom: outsideFire ? '#7c2d12' : '#c26d48',
        seaFar: '#1b314b',
        seaMid: '#153a54',
        seaNear: '#0e2d42',
        foam: 'rgba(255, 228, 200, 0.48)',
        ambientLight: 'rgba(249, 115, 22, 0.12)',
      };
    }
    // day (overcast maritime)
    return {
      skyTop: '#475569',
      skyBottom: outsideFire ? '#7f4232' : '#94a3b8',
      seaFar: '#1e4e68',
      seaMid: '#16455d',
      seaNear: '#0e374d',
      foam: 'rgba(226, 244, 255, 0.62)',
      ambientLight: 'rgba(255, 255, 255, 0.08)',
    };
  }

  renderTarget(ctx, w, h, mode) {
    const { waterLevel, seaState, outsideFire, timeOfDay, raftState, raftInflateProgress, flooding, floodProgress, showSillGuide } =
      this.state;
    const pal = this.getPalette();
    const t = this.time;

    ctx.clearRect(0, 0, w, h);

    // 1. 机身纵倾/横摇视觉偏移
    const rollAmp = seaState === 2 ? 0.075 : seaState === 1 ? 0.032 : 0.01;
    const baseTilt = waterLevel >= 55 ? 0.055 : 0; // 高水位通常伴随侧倾
    const angle = Math.sin(t * (1.1 + seaState * 0.45)) * rollAmp + baseTilt;

    // 将 waterLevel (0..100) 映射到画布 Y 坐标
    // 在观察窗和放大视图里，门槛参考线（SILL_LEVEL=55）位于底部约 62% 高度处；
    // waterLevel 越高，水面 Y 越小（越往上淹没窗口！）
    const sillY = mode === 'exterior' ? h * 0.72 : h * 0.66;
    const pxPerUnit = mode === 'exterior' ? h * 0.0068 : h * 0.0095;
    const sillLevel = ns.SILL_LEVEL || 55;
    const waterBaseY = sillY - (waterLevel - sillLevel) * pxPerUnit;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(angle);
    ctx.translate(-w / 2, -h / 2);

    // 2. 天空渐变
    const skyGrad = ctx.createLinearGradient(0, -h * 0.2, 0, h * 0.85);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(1, pal.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-w * 0.25, -h * 0.25, w * 1.5, h * 1.5);

    // 夜间紧急滑梯照明/机身外部微光
    if (timeOfDay === 'night') {
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.4, 5, w * 0.5, h * 0.45, w * 0.65);
      glow.addColorStop(0, outsideFire ? 'rgba(255, 110, 30, 0.38)' : 'rgba(180, 215, 255, 0.14)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, h * 1.4);
    }

    // 远景机翼/发动机轮廓暗示（让乘务员更有真实机舱外视角）
    if (mode !== 'exterior' || waterLevel < 70) {
      ctx.save();
      ctx.fillStyle = timeOfDay === 'night' ? 'rgba(15, 23, 42, 0.75)' : 'rgba(51, 65, 85, 0.42)';
      ctx.beginPath();
      const wingY = Math.min(waterBaseY - 6, h * 0.52);
      ctx.moveTo(w * 0.58, wingY + 12);
      ctx.lineTo(w * 1.15, wingY - 14);
      ctx.lineTo(w * 1.15, wingY + 6);
      ctx.lineTo(w * 0.64, wingY + 22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. 三层动态海浪
    const waveAmpBase = seaState === 2 ? h * 0.055 : seaState === 1 ? h * 0.028 : h * 0.012;
    const waveSpeed = seaState === 2 ? 3.2 : seaState === 1 ? 1.85 : 0.95;

    this.drawWaveLayer(ctx, w, h, waterBaseY - waveAmpBase * 1.1, waveAmpBase * 0.65, waveSpeed * 0.6, 0.016, pal.seaFar, null, t);
    this.drawWaveLayer(ctx, w, h, waterBaseY - waveAmpBase * 0.3, waveAmpBase * 0.85, waveSpeed * 0.95, 0.022, pal.seaMid, pal.foam, t + 1.7);

    // 4. 若存在海面燃油起火，在中景与近景浪之间绘制明火与浓烟
    if (outsideFire) {
      this.drawFireAndSmoke(ctx, w, h, waterBaseY, t);
    }

    // 5. 开门后外部视景：绘制滑梯救生筏（处于近景浪之上/之中）
    if (mode === 'exterior') {
      this.drawSlideRaftExterior(ctx, w, h, waterBaseY, sillY, raftState, raftInflateProgress, t);
    }

    // 前景海浪（翻涌浪花）
    this.drawWaveLayer(ctx, w, h, waterBaseY + waveAmpBase * 0.55, waveAmpBase * 1.15, waveSpeed * 1.25, 0.028, pal.seaNear, pal.foam, t + 3.4);

    // 6. 狂风海况绘制斜向暴雨
    if (seaState === 2) {
      ctx.strokeStyle = timeOfDay === 'night' ? 'rgba(203, 213, 225, 0.28)' : 'rgba(241, 245, 249, 0.45)';
      ctx.lineWidth = mode === 'window' ? 1 : 1.5;
      ctx.beginPath();
      for (const drop of this.rainDrops) {
        const rx = ((drop.x - t * drop.speed * 0.35) % 1 + 1) % 1;
        const ry = (drop.y + t * drop.speed) % 1;
        ctx.moveTo(rx * w, ry * h);
        ctx.lineTo(rx * w - drop.len * w * 0.45, ry * h + drop.len * h);
      }
      ctx.stroke();
    }

    ctx.restore();

    // 7. 若水线高于门槛，在观察窗玻璃上绘制拍打水花与水渍压迫感
    if (mode !== 'exterior' && waterLevel >= 52) {
      this.drawWindowSplash(ctx, w, h, waterLevel, t);
    }

    // 8. 致命错误：高水位强行开门 -> 海水瞬间倒灌特效
    if (mode === 'exterior' && flooding) {
      this.drawWaterInrush(ctx, w, h, floodProgress, t);
    }

    // 9. 放大观察窗模式下绘制“门槛高度参考线（Door Sill Line）”
    if (mode === 'zoom' && showSillGuide) {
      this.drawSillReferenceOverlay(ctx, w, h, sillY, waterLevel);
    }

    // 10. 观察窗玻璃反光与边缘暗角
    if (mode !== 'exterior') {
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2, 6, 23, 0.55)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 斜向玻璃高光
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.45, 0);
      ctx.lineTo(w * 0.15, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawWaveLayer(ctx, w, h, baseY, amp, speed, freq, fill, foamColor, t) {
    ctx.beginPath();
    const startX = -w * 0.25;
    const endX = w * 1.25;
    const step = Math.max(8, w / 36);

    ctx.moveTo(startX, h * 1.4);
    for (let x = startX; x <= endX; x += step) {
      const y =
        baseY +
        Math.sin(x * freq + t * speed) * amp +
        Math.cos(x * freq * 1.9 - t * speed * 0.7) * (amp * 0.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(endX, h * 1.4);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    if (foamColor) {
      ctx.strokeStyle = foamColor;
      ctx.lineWidth = Math.max(1.5, h * 0.008);
      ctx.beginPath();
      for (let x = startX; x <= endX; x += step) {
        const y =
          baseY +
          Math.sin(x * freq + t * speed) * amp +
          Math.cos(x * freq * 1.9 - t * speed * 0.7) * (amp * 0.35);
        if (x === startX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  drawFireAndSmoke(ctx, w, h, waterBaseY, t) {
    const fireBaseY = Math.min(h * 0.82, Math.max(h * 0.26, waterBaseY));

    // 水面火光反射
    const refl = ctx.createRadialGradient(w * 0.52, fireBaseY + 12, 4, w * 0.52, fireBaseY + 12, w * 0.48);
    refl.addColorStop(0, 'rgba(255, 120, 20, 0.75)');
    refl.addColorStop(0.5, 'rgba(234, 88, 12, 0.32)');
    refl.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = refl;
    ctx.fillRect(0, fireBaseY - h * 0.4, w, h * 0.8);

    // 浓烟粒子
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const life = (p.y + t * p.speed * 0.55) % 1;
      const sx = w * (0.18 + p.x * 0.68) + Math.sin(t * 2 + p.phase) * w * 0.06;
      const sy = fireBaseY - life * h * 0.75;
      const radius = (w * 0.05 + life * w * 0.11) * p.size;

      ctx.fillStyle = `rgba(18, 20, 26, ${(1 - life) * 0.65})`;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 跳跃明火舌
    for (let i = 0; i < 18; i++) {
      const p = this.particles[i];
      const life = (p.y + t * (1.1 + p.speed)) % 1;
      const fx = w * (0.22 + p.x * 0.58) + Math.sin(t * 6 + p.phase) * w * 0.03;
      const fy = fireBaseY - life * h * 0.32;
      const fr = (w * 0.038 * (1 - life * 0.65)) * p.size;

      const grad = ctx.createRadialGradient(fx, fy, 1, fx, fy, Math.max(2, fr));
      grad.addColorStop(0, 'rgba(255, 248, 180, 0.95)');
      grad.addColorStop(0.45, 'rgba(255, 130, 20, 0.85)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(2, fr), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSlideRaftExterior(ctx, w, h, waterBaseY, sillY, raftState, progress, t) {
    const bob = Math.sin(t * 2.4) * 5;
    const dockY = Math.max(sillY + 6, Math.min(h * 0.88, waterBaseY + 12)) + bob;

    if (raftState === 'no_slide_disarmed') {
      // 未预位开门：海面空荡荡，没有滑梯！
      ctx.save();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.88)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ 滑梯处于 DISARMED，未弹出救生筏！', w / 2, h * 0.42);
      ctx.restore();
      return;
    }

    if (raftState === 'deflated_limp' || raftState === 'failed_permanently') {
      // 滑梯未充气 / 失效：垂挂在门槛下方的干瘪灰色/暗黄气囊
      ctx.save();
      const sway = Math.sin(t * 3.1) * 6;
      ctx.fillStyle = raftState === 'failed_permanently' ? '#64748b' : '#a18a3a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.34, sillY - 4);
      ctx.quadraticCurveTo(w * 0.38 + sway, dockY - 8, w * 0.42 + sway * 1.4, dockY + 20);
      ctx.lineTo(w * 0.6 + sway * 1.2, dockY + 16);
      ctx.quadraticCurveTo(w * 0.62 + sway, dockY - 12, w * 0.66, sillY - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 皱褶线条
      ctx.strokeStyle = 'rgba(15,23,42,0.45)';
      ctx.beginPath();
      ctx.moveTo(w * 0.43, sillY + 12);
      ctx.lineTo(w * 0.49 + sway, dockY + 8);
      ctx.moveTo(w * 0.57, sillY + 14);
      ctx.lineTo(w * 0.53 + sway, dockY + 10);
      ctx.stroke();

      // 漏气气泡（若彻底失效）
      if (raftState === 'failed_permanently') {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
        for (let i = 0; i < 8; i++) {
          const bx = w * 0.4 + (i * 19) % (w * 0.25);
          const by = dockY + 8 - ((t * 28 + i * 11) % 24);
          ctx.beginPath();
          ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    if (raftState === 'inflating' || raftState === 'inflated') {
      const p = raftState === 'inflated' ? 1 : Math.max(0.15, progress);
      const scaleW = 0.35 + 0.65 * p;
      const topLeft = w * 0.5 - w * 0.22 * scaleW;
      const topRight = w * 0.5 + w * 0.22 * scaleW;
      const botLeft = w * 0.5 - w * 0.4 * scaleW;
      const botRight = w * 0.5 + w * 0.4 * scaleW;
      const raftBottomY = sillY + (dockY - sillY + 46) * p;

      ctx.save();
      // 滑梯救生筏底部阴影
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, raftBottomY + 6, (botRight - botLeft) * 0.52, 14 * p, 0, 0, Math.PI * 2);
      ctx.fill();

      // 滑梯主滑道（航空亮银灰内衬）
      const slideGrad = ctx.createLinearGradient(0, sillY, 0, raftBottomY);
      slideGrad.addColorStop(0, '#cbd5e1');
      slideGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = slideGrad;
      ctx.beginPath();
      ctx.moveTo(topLeft + 10, sillY);
      ctx.lineTo(topRight - 10, sillY);
      ctx.lineTo(botRight - 14, raftBottomY - 6);
      ctx.lineTo(botLeft + 14, raftBottomY - 6);
      ctx.closePath();
      ctx.fill();

      // 两侧充气浮筒（航空高可视明黄色）
      const tubeGrad = ctx.createLinearGradient(botLeft, 0, botRight, 0);
      tubeGrad.addColorStop(0, '#eab308');
      tubeGrad.addColorStop(0.5, '#facc15');
      tubeGrad.addColorStop(1, '#ca8a04');

      ctx.strokeStyle = tubeGrad;
      ctx.lineWidth = Math.max(8, 22 * p);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(topLeft, sillY + 2);
      ctx.lineTo(botLeft, raftBottomY);
      ctx.lineTo(botRight, raftBottomY);
      ctx.lineTo(topRight, sillY + 2);
      ctx.stroke();

      // 夜间应急指引 LED 灯点（沿浮筒亮起）
      if (p > 0.7) {
        const pulse = 0.6 + 0.4 * Math.sin(t * 5);
        ctx.fillStyle = `rgba(255, 255, 240, ${pulse})`;
        [0.25, 0.55, 0.85].forEach((f) => {
          const lx = topLeft + (botLeft - topLeft) * f;
          const rx = topRight + (botRight - topRight) * f;
          const ly = sillY + (raftBottomY - sillY) * f;
          ctx.beginPath();
          ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
          ctx.arc(rx, ly, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // 底部救生筏登筏区提示标识
      if (p > 0.85) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SLIDE / RAFT READY', w * 0.5, raftBottomY - 12);
      }

      ctx.restore();
    }
  }

  drawWindowSplash(ctx, w, h, waterLevel, t) {
    const intensity = Math.min(1, (waterLevel - 48) / 30);
    // 玻璃下方被海水淹没后的浑浊蓝绿水压滤镜
    const submergeY = h * (0.8 - intensity * 0.55) + Math.sin(t * 4) * 6;
    const grad = ctx.createLinearGradient(0, submergeY, 0, h);
    grad.addColorStop(0, 'rgba(14, 116, 144, 0.12)');
    grad.addColorStop(0.3, `rgba(12, 74, 110, ${0.42 * intensity})`);
    grad.addColorStop(1, `rgba(8, 47, 73, ${0.72 * intensity})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, submergeY, w, h - submergeY);

    // 拍打玻璃的水珠滑落
    ctx.fillStyle = `rgba(224, 242, 254, ${0.45 * intensity})`;
    for (const d of this.glassDrops) {
      const dy = (d.y + t * d.speed) % 1;
      ctx.beginPath();
      ctx.arc(d.x * w, dy * h, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawWaterInrush(ctx, w, h, progress, t) {
    const levelY = h * (1 - progress * 0.88);
    const grad = ctx.createLinearGradient(0, levelY - 20, 0, h);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
    grad.addColorStop(0.2, 'rgba(14, 116, 144, 0.92)');
    grad.addColorStop(1, 'rgba(8, 47, 73, 0.98)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 12) {
      const y = levelY + Math.sin(x * 0.05 + t * 14) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 白色剧烈翻涌泡沫
    ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
    for (let i = 0; i < 16; i++) {
      const fx = ((i * 53 + t * 90) % w);
      const fy = levelY + Math.sin(t * 10 + i) * 10;
      ctx.beginPath();
      ctx.arc(fx, fy, 6 + (i % 5) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSillReferenceOverlay(ctx, w, h, sillY, waterLevel) {
    const isDanger = waterLevel >= 52;
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = isDanger ? 'rgba(239, 68, 68, 0.95)' : 'rgba(52, 211, 153, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, sillY);
    ctx.lineTo(w - 10, sillY);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(10, sillY - 24, 166, 20);
    ctx.fillStyle = isDanger ? '#fca5a5' : '#6ee7b7';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('▲ 舱门门槛参考线 (SILL LINE)', 16, sillY - 10);
    ctx.restore();
  }
}

  ns.OceanSceneRenderer = OceanSceneRenderer;
})(window);
