/**
 * Airbus A320 翼上应急出口（Overwing Exit）窗外 60fps 动态视景渲染器
 * 同步渲染：1) 实拍翼上出口椭圆窗内实时画面  2) 右侧超大放大观察镜画面
 */
(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  class OverwingSceneRenderer {
    constructor() {
      this.targets = []; // { canvas, ctx, mode: 'window' | 'loupe' }
      this.visual = {
        surface: 'land',
        timeOfDay: 'day',
        wingFire: false,
        wingBroken: false,
        waterSubmerged: false,
        heavyRain: false,
        smokeLight: false,
      };
      this.resultEffect = null; // null | 'opened_safe' | 'hazard_fire' | 'hazard_flood'
      this.effectProgress = 0;
      this.time = 0;
      this.rafId = null;

      this.particles = Array.from({ length: 40 }, () => ({
        x: Math.random(),
        y: Math.random(),
        s: 0.4 + Math.random() * 0.9,
        v: 0.35 + Math.random() * 0.7,
        p: Math.random() * Math.PI * 2,
      }));
      this.rain = Array.from({ length: 55 }, () => ({
        x: Math.random(),
        y: Math.random(),
        v: 1.5 + Math.random() * 1.2,
        len: 0.05 + Math.random() * 0.07,
      }));
    }

    registerCanvas(canvas, mode) {
      if (!canvas) return;
      this.targets.push({ canvas, ctx: canvas.getContext('2d'), mode });
    }

    setVisual(visual) {
      this.visual = { ...this.visual, ...visual };
      this.resultEffect = null;
      this.effectProgress = 0;
    }

    triggerEffect(type) {
      this.resultEffect = type;
      this.effectProgress = 0;
    }

    start() {
      if (this.rafId) return;
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        this.time += dt;
        if (this.resultEffect) {
          this.effectProgress = Math.min(1, this.effectProgress + dt * 1.2);
        }
        for (const t of this.targets) {
          if (t.canvas.offsetParent === null) continue;
          this.render(t.ctx, t.canvas.width, t.canvas.height, t.mode);
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    render(ctx, w, h, mode) {
      const v = this.visual;
      const t = this.time;
      ctx.clearRect(0, 0, w, h);

      // 1. 天空与远景地平线
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      if (v.timeOfDay === 'night') {
        sky.addColorStop(0, '#020617');
        sky.addColorStop(1, v.wingFire ? '#431407' : '#0f172a');
      } else if (v.timeOfDay === 'dusk') {
        sky.addColorStop(0, '#1e293b');
        sky.addColorStop(1, v.wingFire ? '#7c2d12' : '#c2714f');
      } else {
        sky.addColorStop(0, '#64748b');
        sky.addColorStop(1, v.wingFire ? '#9a5a44' : '#cbd5e1');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 2. 地面跑道草坪 或 海洋波浪
      const horizonY = h * 0.44;
      if (v.surface === 'land') {
        const ground = ctx.createLinearGradient(0, horizonY, 0, h);
        if (v.timeOfDay === 'night') {
          ground.addColorStop(0, '#0f172a');
          ground.addColorStop(1, '#1e293b');
        } else if (v.timeOfDay === 'dusk') {
          ground.addColorStop(0, '#3f473e');
          ground.addColorStop(1, '#2d332c');
        } else {
          ground.addColorStop(0, '#5a6e58');
          ground.addColorStop(1, '#475569');
        }
        ctx.fillStyle = ground;
        ctx.fillRect(0, horizonY, w, h - horizonY);

        // 跑道水泥纹理与标线
        ctx.fillStyle = v.timeOfDay === 'night' ? '#1e293b' : '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.56);
        ctx.lineTo(w, h * 0.5);
        ctx.lineTo(w, h * 0.78);
        ctx.lineTo(0, h * 0.88);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.setLineDash([12, 10]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.7);
        ctx.lineTo(w, h * 0.63);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // 海洋表面
        const waterTop = v.waterSubmerged ? h * 0.46 : h * 0.52;
        const seaGrad = ctx.createLinearGradient(0, waterTop, 0, h);
        if (v.timeOfDay === 'night') {
          seaGrad.addColorStop(0, '#071326');
          seaGrad.addColorStop(1, '#0c2a4a');
        } else if (v.timeOfDay === 'dusk') {
          seaGrad.addColorStop(0, '#1e3a5f');
          seaGrad.addColorStop(1, '#0c2d48');
        } else {
          seaGrad.addColorStop(0, '#0e6280');
          seaGrad.addColorStop(1, '#082f49');
        }
        ctx.fillStyle = seaGrad;
        ctx.fillRect(0, waterTop, w, h - waterTop);

        // 远中景波浪线
        const amp = v.waterSubmerged ? 9 : 4.5;
        for (let row = 0; row < 4; row++) {
          const y0 = waterTop + row * (h * 0.12);
          ctx.strokeStyle = v.timeOfDay === 'night' ? 'rgba(148, 197, 255, 0.25)' : 'rgba(224, 242, 254, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 10) {
            const y = y0 + Math.sin(x * 0.04 + t * (2.2 + row * 0.4) + row) * amp;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }

      // 3. 绘制真实感 A320 银白机翼与黑色逃生路线箭头（从左下角向右上方透视伸展）
      const wingTilt = v.waterSubmerged ? Math.sin(t * 2.2) * 5 + 14 : Math.sin(t * 1.4) * 2;
      ctx.save();
      ctx.translate(0, wingTilt);

      // 机翼主体
      const wingGrad = ctx.createLinearGradient(0, h * 0.62, w * 0.9, h * 0.95);
      if (v.timeOfDay === 'night') {
        wingGrad.addColorStop(0, v.wingFire ? '#7c3f2e' : '#475569');
        wingGrad.addColorStop(1, v.wingFire ? '#451a12' : '#1e293b');
      } else {
        wingGrad.addColorStop(0, '#e2e8f0');
        wingGrad.addColorStop(0.55, '#cbd5e1');
        wingGrad.addColorStop(1, '#94a3b8');
      }

      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      if (v.wingBroken) {
        // 机翼折断变形轮廓
        ctx.moveTo(0, h * 0.72);
        ctx.lineTo(w * 0.48, h * 0.66);
        ctx.lineTo(w * 0.56, h * 0.56); // 折断翘起
        ctx.lineTo(w * 0.88, h * 0.68);
        ctx.lineTo(w * 0.72, h * 0.98);
        ctx.lineTo(0, h * 1.04);
      } else {
        // 完整光滑 A320 机翼
        ctx.moveTo(0, h * 0.70);
        ctx.lineTo(w * 0.82, h * 0.57);
        ctx.lineTo(w * 0.96, h * 0.63);
        ctx.lineTo(w * 0.42, h * 1.02);
        ctx.lineTo(0, h * 1.02);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 机翼上标志性的黄色/黑色撤离路线边界与指引箭头（未折断时清晰可见）
      if (!v.wingBroken) {
        ctx.strokeStyle = v.timeOfDay === 'night' ? 'rgba(250, 204, 21, 0.68)' : 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(w * 0.08, h * 0.84);
        ctx.lineTo(w * 0.52, h * 0.72);
        ctx.stroke();

        // 机翼夜间应急撤离照明微光
        if (v.timeOfDay === 'night') {
          const wg = ctx.createRadialGradient(w * 0.25, h * 0.82, 4, w * 0.25, h * 0.82, w * 0.42);
          wg.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
          wg.addColorStop(1, 'rgba(254, 249, 195, 0)');
          ctx.fillStyle = wg;
          ctx.fillRect(0, h * 0.55, w, h * 0.45);
        }
      } else {
        // 折断处的裂口与尖锐金属残骸
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.46, h * 0.66);
        ctx.lineTo(w * 0.41, h * 0.79);
        ctx.lineTo(w * 0.52, h * 0.85);
        ctx.stroke();

        // 锋利残骸块
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(w * 0.30, h * 0.84);
        ctx.lineTo(w * 0.46, h * 0.74);
        ctx.lineTo(w * 0.55, h * 0.88);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 4. 若水上迫降且海水漫过机翼（waterSubmerged）-> 绘制翻涌覆盖机翼与窗口下沿的高水位海浪！
      if (v.surface === 'water' && v.waterSubmerged) {
        const surgeY = h * 0.60 + Math.sin(t * 3.4) * 10;
        const floodGrad = ctx.createLinearGradient(0, surgeY - 10, 0, h);
        floodGrad.addColorStop(0, 'rgba(186, 230, 253, 0.65)');
        floodGrad.addColorStop(0.18, 'rgba(14, 116, 144, 0.84)');
        floodGrad.addColorStop(1, 'rgba(8, 47, 73, 0.96)');

        ctx.fillStyle = floodGrad;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 10) {
          const y = surgeY + Math.sin(x * 0.045 + t * 5.2) * 10;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }

      // 5. 若存在发动机/翼面燃油明火（wingFire）-> 绘制剧烈火焰与浓烟
      if (v.wingFire) {
        const fireY = h * 0.72;
        const glow = ctx.createRadialGradient(w * 0.52, fireY, 5, w * 0.52, fireY, w * 0.56);
        glow.addColorStop(0, 'rgba(255, 130, 20, 0.82)');
        glow.addColorStop(0.55, 'rgba(234, 88, 12, 0.35)');
        glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        // 黑烟滚滚上升
        for (const p of this.particles) {
          const life = (p.y + t * p.v * 0.65) % 1;
          const sx = w * (0.2 + p.x * 0.68) + Math.sin(t * 2.5 + p.p) * w * 0.06;
          const sy = fireY - life * h * 0.72;
          const r = (w * 0.06 + life * w * 0.12) * p.s;
          ctx.fillStyle = `rgba(15, 18, 24, ${(1 - life) * 0.68})`;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 橙红明火舌
        for (let i = 0; i < 20; i++) {
          const p = this.particles[i];
          const life = (p.y + t * (1.2 + p.v)) % 1;
          const fx = w * (0.22 + p.x * 0.6) + Math.sin(t * 7 + p.p) * w * 0.03;
          const fy = fireY - life * h * 0.36;
          const fr = Math.max(3, w * 0.05 * (1 - life * 0.65) * p.s);
          const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, fr);
          fg.addColorStop(0, 'rgba(255, 250, 190, 0.96)');
          fg.addColorStop(0.45, 'rgba(255, 115, 15, 0.88)');
          fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fx, fy, fr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (v.smokeLight) {
        // 轻度白雾/燃油雾气（如机翼受损）
        for (let i = 0; i < 16; i++) {
          const p = this.particles[i];
          const life = (p.y + t * p.v * 0.35) % 1;
          const sx = w * (0.25 + p.x * 0.55) + Math.sin(t * 1.5 + p.p) * 10;
          const sy = h * 0.78 - life * h * 0.42;
          ctx.fillStyle = `rgba(226, 232, 240, ${(1 - life) * 0.36})`;
          ctx.beginPath();
          ctx.arc(sx, sy, w * 0.08 * p.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. 暴雨雨丝
      if (v.heavyRain) {
        ctx.strokeStyle = v.timeOfDay === 'night' ? 'rgba(203, 213, 225, 0.36)' : 'rgba(241, 245, 249, 0.55)';
        ctx.lineWidth = mode === 'window' ? 1.1 : 1.5;
        ctx.beginPath();
        for (const r of this.rain) {
          const rx = ((r.x - t * r.v * 0.35) % 1 + 1) % 1;
          const ry = (r.y + t * r.v) % 1;
          ctx.moveTo(rx * w, ry * h);
          ctx.lineTo(rx * w - r.len * w * 0.45, ry * h + r.len * h);
        }
        ctx.stroke();
      }

      // 7. 误操作后果覆盖特效（选错强行开门时：火浪或倒灌）
      if (this.resultEffect === 'hazard_flood') {
        const y = h * (1 - this.effectProgress * 0.92);
        ctx.fillStyle = 'rgba(12, 74, 110, 0.92)';
        ctx.fillRect(0, y, w, h - y);
      } else if (this.resultEffect === 'hazard_fire') {
        ctx.fillStyle = `rgba(220, 38, 38, ${0.45 * this.effectProgress})`;
        ctx.fillRect(0, 0, w, h);
      }

      // 8. 玻璃反光与边缘暗角
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.7);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2, 6, 23, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  ns.OverwingSceneRenderer = OverwingSceneRenderer;
})(window);
