/**
 * Airbus A320 翼上应急出口 · 水上迫降（Ditching）实拍照片级合成渲染器
 * 使用真实 A320 机翼实拍图（含黄色救生绳挂环）+ 真实海面照片 + 真实海面燃油起火照片实时合成，
 * 彻底告别粗糙手绘线条，实现航空安全实训教材级真实质感。
 */
(function (global) {
  const ns = (global.CabinTrainer = global.CabinTrainer || {});

  class OverwingSceneRenderer {
    constructor() {
      this.targets = []; // { canvas, ctx, mode: 'window' | 'hero' | 'loupe_water' | 'loupe_fire' | 'loupe_wing' }
      this.scene = {
        theme: 'safe_day',
        waterSubmerged: false,
        seaFire: false,
        nightMode: false,
        rainMode: false,
        wingTiltDeg: 0,
      };
      this.resultEffect = null; // null | 'hazard_fire' | 'hazard_flood'
      this.effectProgress = 0;
      this.time = 0;
      this.rafId = null;

      // 加载真实实拍素材图
      this.imgs = {
        wing: this.loadImage('assets/a320_wing_real.jpg'),
        ocean: this.loadImage('assets/ocean_real.jpg'),
        fire: this.loadImage('assets/sea_fire_real.jpg'),
      };

      this.rainDrops = Array.from({ length: 48 }, () => ({
        x: Math.random(),
        y: Math.random(),
        v: 1.3 + Math.random() * 1.1,
        len: 0.04 + Math.random() * 0.055,
      }));
      this.glassDrops = Array.from({ length: 20 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 1.5 + Math.random() * 2.8,
        v: 0.03 + Math.random() * 0.06,
      }));
    }

    loadImage(src) {
      const img = new Image();
      img.src = src;
      return img;
    }

    registerCanvas(canvas, mode) {
      if (!canvas) return;
      this.targets.push({ canvas, ctx: canvas.getContext('2d'), mode });
    }

    setVisual(photoScene) {
      this.scene = { ...this.scene, ...photoScene };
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
          this.effectProgress = Math.min(1, this.effectProgress + dt * 1.15);
        }
        for (const t of this.targets) {
          if (t.canvas.offsetParent === null) continue;
          this.renderTarget(t.ctx, t.canvas.width, t.canvas.height, t.mode);
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    renderTarget(ctx, w, h, mode) {
      if (mode === 'loupe_water') {
        ctx.save();
        ctx.scale(1.65, 1.65);
        ctx.translate(-w * 0.16, -h * 0.24);
        this.drawComposite(ctx, w, h, 'hero');
        ctx.restore();
        return;
      }
      if (mode === 'loupe_fire') {
        ctx.save();
        ctx.scale(1.55, 1.55);
        ctx.translate(-w * 0.28, -h * 0.06);
        this.drawComposite(ctx, w, h, 'hero');
        ctx.restore();
        return;
      }
      if (mode === 'loupe_wing') {
        ctx.save();
        ctx.scale(1.6, 1.6);
        ctx.translate(-w * 0.05, -h * 0.26);
        this.drawComposite(ctx, w, h, 'hero');
        ctx.restore();
        return;
      }
      this.drawComposite(ctx, w, h, mode);
    }

    drawComposite(ctx, w, h, mode) {
      const s = this.scene;
      const t = this.time;
      ctx.clearRect(0, 0, w, h);

      const swayRad = ((s.wingTiltDeg || 0) * Math.PI) / 180 + Math.sin(t * 1.15) * (s.waterSubmerged ? 0.032 : 0.011);
      const bobY = Math.sin(t * 1.5) * (s.waterSubmerged ? 6 : 2.5);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(swayRad);
      ctx.translate(-w / 2, -h / 2);

      // 1. 真实海面与阴天/夜空背景（使用真实海洋实拍图 ocean_real.jpg）
      const skyGrad = ctx.createLinearGradient(0, -h * 0.15, 0, h * 0.55);
      if (s.nightMode) {
        skyGrad.addColorStop(0, '#020617');
        skyGrad.addColorStop(1, s.seaFire ? '#3b140c' : '#0f1c30');
      } else {
        skyGrad.addColorStop(0, '#64748b');
        skyGrad.addColorStop(1, s.seaFire ? '#94614f' : '#cbd5e1');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, h * 1.4);

      const horizonY = s.waterSubmerged ? h * 0.24 : h * 0.34;
      if (this.imgs.ocean.complete && this.imgs.ocean.naturalWidth > 0) {
        ctx.save();
        ctx.filter = s.nightMode
          ? 'brightness(0.28) contrast(1.25) saturate(0.75)'
          : s.waterSubmerged
            ? 'brightness(0.72) contrast(1.18) saturate(0.9)'
            : 'brightness(0.88) contrast(1.06) saturate(0.95)';
        // 轻微水平海浪微移营造动态实拍感
        const driftX = Math.sin(t * 0.65) * 10;
        ctx.drawImage(
          this.imgs.ocean,
          -w * 0.18 + driftX,
          horizonY - h * 0.06 + bobY * 0.4,
          w * 1.36,
          h * 0.88
        );
        ctx.restore();
      } else {
        const seaFallback = ctx.createLinearGradient(0, horizonY, 0, h);
        seaFallback.addColorStop(0, s.nightMode ? '#09182c' : '#1b4f6c');
        seaFallback.addColorStop(1, s.nightMode ? '#040d1a' : '#0d3147');
        ctx.fillStyle = seaFallback;
        ctx.fillRect(-w * 0.2, horizonY, w * 1.4, h * 1.1);
      }

      // 远景海天线柔和过渡雾气
      const mist = ctx.createLinearGradient(0, horizonY - 22, 0, horizonY + 26);
      const mistCol = s.nightMode ? 'rgba(12, 22, 38, 0.82)' : 'rgba(186, 202, 218, 0.72)';
      mist.addColorStop(0, 'rgba(0,0,0,0)');
      mist.addColorStop(0.5, mistCol);
      mist.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mist;
      ctx.fillRect(-w * 0.2, horizonY - 22, w * 1.4, 48);

      // 2. 真实海面燃油起火与黑烟层（使用实拍海面大火照片 sea_fire_real.jpg，位于机翼外侧海面）
      if (s.seaFire && this.imgs.fire.complete && this.imgs.fire.naturalWidth > 0) {
        ctx.save();
        const flicker = 0.9 + Math.sin(t * 11) * 0.06 + Math.cos(t * 7) * 0.04;
        // 主实拍浓烟与火焰区域（带柔和边缘羽化，自然融合海面与天空）
        const fx = w * 0.24;
        const fy = horizonY - h * 0.26 + bobY * 0.3;
        const fw = w * 0.82;
        const fh = h * 0.62;

        ctx.globalAlpha = 0.92;
        ctx.filter = s.nightMode ? `brightness(${1.15 * flicker}) contrast(1.25)` : `brightness(${1.02 * flicker}) contrast(1.1)`;
        // 椭圆羽化裁剪，彻底消除图片矩形边界感
        ctx.beginPath();
        ctx.ellipse(fx + fw * 0.5, fy + fh * 0.52, fw * 0.48, fh * 0.48, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(this.imgs.fire, fx, fy, fw, fh);
        ctx.restore();

        // 水面暖橙色火焰动态反射光晕
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const fireGlow = ctx.createRadialGradient(w * 0.66, horizonY + h * 0.14, 6, w * 0.66, horizonY + h * 0.14, w * 0.52);
        fireGlow.addColorStop(0, `rgba(255, 130, 30, ${0.55 * flicker})`);
        fireGlow.addColorStop(0.5, `rgba(234, 88, 12, ${0.24 * flicker})`);
        fireGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fireGlow;
        ctx.fillRect(-w * 0.1, 0, w * 1.2, h);
        ctx.restore();
      }

      // 3. 真实 Airbus A320/A319 机翼实拍图层（含黄色水上救生绳挂环 + 撤离边界黑线）
      if (this.imgs.wing.complete && this.imgs.wing.naturalWidth > 0) {
        ctx.save();
        const wingOffsetY = (s.waterSubmerged ? h * 0.2 : h * 0.13) + bobY;
        const wx = -w * 0.04;
        const wy = wingOffsetY;
        const ww = w * 1.06;
        const wh = h * 0.94;

        // 机翼在水面上的自然投影
        ctx.fillStyle = 'rgba(2, 12, 24, 0.34)';
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh * 0.48);
        ctx.lineTo(wx + ww * 0.84, wy + wh * 0.2);
        ctx.lineTo(wx + ww * 0.68, wy + wh);
        ctx.lineTo(wx, wy + wh);
        ctx.closePath();
        ctx.fill();

        // 沿实拍 A320 机翼真实前缘/后缘精确裁剪，无缝抠出真实金属机翼
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh * 0.36);
        ctx.lineTo(wx + ww * 0.58, wy + wh * 0.15);
        ctx.lineTo(wx + ww * 0.85, wy + wh * 0.04);
        ctx.lineTo(wx + ww * 0.87, wy + wh * 0.12);
        ctx.lineTo(wx + ww * 0.72, wy + wh * 0.35);
        ctx.lineTo(wx + ww * 0.76, wy + wh * 0.42);
        ctx.lineTo(wx + ww * 0.68, wy + wh * 0.56);
        ctx.lineTo(wx + ww * 0.74, wy + wh * 0.66);
        ctx.lineTo(wx + ww * 0.66, wy + wh * 0.85);
        ctx.lineTo(wx + ww * 0.60, wy + wh * 1.02);
        ctx.lineTo(wx, wy + wh * 1.02);
        ctx.closePath();
        ctx.clip();

        ctx.filter = s.nightMode
          ? s.seaFire
            ? 'brightness(0.42) contrast(1.18) sepia(0.35) hue-rotate(-18deg)'
            : 'brightness(0.34) contrast(1.15) saturate(0.75)'
          : s.waterSubmerged
            ? 'brightness(0.78) contrast(1.12) saturate(0.85)'
            : 'brightness(0.95) contrast(1.04)';
        ctx.drawImage(this.imgs.wing, wx, wy, ww, wh);

        // 夜间机翼应急照明微光（真实 A320 机身侧翼上应急撤离照明灯）
        if (s.nightMode) {
          ctx.filter = 'none';
          ctx.globalCompositeOperation = 'screen';
          const emLight = ctx.createRadialGradient(w * 0.18, h * 0.64, 8, w * 0.25, h * 0.64, w * 0.52);
          emLight.addColorStop(0, s.seaFire ? 'rgba(255, 165, 90, 0.34)' : 'rgba(226, 240, 255, 0.32)');
          emLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = emLight;
          ctx.fillRect(wx, wy, ww, wh);
        }
        ctx.restore();
      }

      // 4. 高水位特情（waterSubmerged）：真实海浪漫过机翼并逼近拍打窗口下沿！
      if (s.waterSubmerged) {
        const surgeY = h * 0.48 + Math.sin(t * 2.8) * 9;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-w * 0.2, h * 1.2);
        for (let x = -w * 0.2; x <= w * 1.2; x += 14) {
          const y = surgeY + Math.sin(x * 0.03 + t * 3.8) * 7 + Math.cos(x * 0.06 - t * 2.5) * 4;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w * 1.2, h * 1.2);
        ctx.closePath();
        ctx.clip();

        if (this.imgs.ocean.complete && this.imgs.ocean.naturalWidth > 0) {
          ctx.globalAlpha = 0.84;
          ctx.filter = 'brightness(0.66) contrast(1.22) saturate(1.05)';
          const shiftX = Math.cos(t * 1.3) * 14;
          ctx.drawImage(this.imgs.ocean, -w * 0.15 + shiftX, surgeY - h * 0.14, w * 1.35, h * 0.9);
        } else {
          ctx.fillStyle = 'rgba(12, 74, 110, 0.86)';
          ctx.fillRect(-w * 0.2, surgeY - 20, w * 1.4, h);
        }

        // 深海绿蓝水压层 + 浪峰白沫
        const waterShade = ctx.createLinearGradient(0, surgeY, 0, h);
        waterShade.addColorStop(0, 'rgba(224, 242, 254, 0.38)');
        waterShade.addColorStop(0.18, 'rgba(14, 116, 144, 0.36)');
        waterShade.addColorStop(1, 'rgba(8, 47, 73, 0.72)');
        ctx.fillStyle = waterShade;
        ctx.fillRect(-w * 0.2, surgeY - 10, w * 1.4, h);
        ctx.restore();
      }

      // 5. 细雨与拍打舷窗的水珠（真实质感）
      if (s.rainMode) {
        ctx.strokeStyle = s.nightMode ? 'rgba(203, 213, 225, 0.28)' : 'rgba(241, 245, 249, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (const r of this.rainDrops) {
          const rx = ((r.x - t * r.v * 0.32) % 1 + 1) % 1;
          const ry = (r.y + t * r.v) % 1;
          ctx.moveTo(rx * w, ry * h);
          ctx.lineTo(rx * w - r.len * w * 0.4, ry * h + r.len * h);
        }
        ctx.stroke();
      }

      ctx.restore();

      // 高水位玻璃水珠滑落
      if (s.waterSubmerged) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.46)';
        for (const d of this.glassDrops) {
          const dy = (d.y + t * d.v) % 1;
          ctx.beginPath();
          ctx.arc(d.x * w, dy * h, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. 误操作强开后果特效
      if (this.resultEffect === 'hazard_flood') {
        const y = h * (1 - this.effectProgress * 0.92);
        const fg = ctx.createLinearGradient(0, y, 0, h);
        fg.addColorStop(0, 'rgba(186, 230, 253, 0.88)');
        fg.addColorStop(0.2, 'rgba(14, 116, 144, 0.92)');
        fg.addColorStop(1, 'rgba(8, 47, 73, 0.98)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, y, w, h - y);
      } else if (this.resultEffect === 'hazard_fire') {
        ctx.fillStyle = `rgba(220, 38, 38, ${0.42 * this.effectProgress})`;
        ctx.fillRect(0, 0, w, h);
      }

      // 7. 舷窗柔和边缘暗角与斜向玻璃高光
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2, 6, 23, 0.4)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  ns.OverwingSceneRenderer = OverwingSceneRenderer;
})(window);
