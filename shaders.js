// ============================================================================
// AVENGERS: DOOMSDAY — STYLIZED GRAPHIC-NOVEL SHADERS, VFX & PAINTERLY TEXTURES
// ============================================================================

const GLOBAL_LIGHT_UNIFORMS = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.62, 0.58, 0.53).normalize() },
  uSunColor: { value: new THREE.Color('#fff5d6') },
  uSkyColor: { value: new THREE.Color('#60a5fa') },
  uGroundColor: { value: new THREE.Color('#2e5b20') },
  uShadowTint: { value: new THREE.Color('#1e293b') },
  uFogColorHorizon: { value: new THREE.Color('#93c5fd') },
  uFogColorZenith: { value: new THREE.Color('#1d4ed8') },
  uFogNear: { value: 340.0 },
  uFogFar: { value: 1600.0 },
  uIndoorMix: { value: 0.0 },
  uIndoorShadowTint: { value: new THREE.Color('#0f172a') },
  uIndoorFogColor: { value: new THREE.Color('#090d16') },
  uDynLightsPos: {
    value: [
      new THREE.Vector3(0, -100, 0),
      new THREE.Vector3(0, -100, 0),
      new THREE.Vector3(0, -100, 0),
      new THREE.Vector3(0, -100, 0)
    ]
  },
  uDynLightsColor: {
    value: [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0)
    ]
  },
  uDynLightsRange: { value: [1.0, 1.0, 1.0, 1.0] },
  uGradeLift: { value: new THREE.Vector3(0.0, 0.0, 0.015) },
  uGradeGamma: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
  uGradeGain: { value: new THREE.Vector3(1.04, 1.01, 0.96) },
  uDangerFlash: { value: 0.0 }
};

// Deterministic pseudo-random helper for painterly procedural textures
function _seededNoise(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const ProceduralTextures = {
  _cache: {},

  createArmorCarbonTexture(baseHex = '#1e293b', accentHex = '#334155') {
    return this._cached('carbon_' + baseHex + '_' + accentHex, () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2;
        for (let i = 0; i < 128; i += 16) {
          ctx.beginPath();
          ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      return tex;
    });
  },

  createSpiderSuitTexture() {
    return this._cached('spidersuit', () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2;
        for (let i = 0; i <= 256; i += 32) {
          ctx.beginPath();
          ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      return tex;
    });
  },

  createBuildingFacadeTexture(wallHex = '#94a3b8', winColor = '#d97706') {
    return this._cached('facade_' + wallHex + '_' + winColor, () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = wallHex;
        ctx.fillRect(0, 0, 256, 512);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 8;
        for (let y = 0; y <= 512; y += 128) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
        }
        for (let x = 0; x <= 256; x += 128) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    });
  },

  ironmanArmor() {
    return this.createArmorCarbonTexture('#b91c1c', '#f59e0b');
  },

  captainSuit() {
    return this.createArmorCarbonTexture('#1e40af', '#dc2626');
  },

  wolverineSuit() {
    return this.createArmorCarbonTexture('#eab308', '#1d4ed8');
  },

  scarletSuit() {
    return this.createArmorCarbonTexture('#be123c', '#4c0519');
  },

  _cached(key, builder) {
    if (!this._cache[key]) {
      this._cache[key] = builder();
    }
    return this._cache[key];
  },

  createDetailNoiseTexture() {
    return this._cached('detailNoise', () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(4217);

      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);

      // Subtle painterly brush & weave strokes
      for (let i = 0; i < 3200; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const w = 4 + rand() * 22;
        const h = 1.5 + rand() * 4;
        const v = Math.floor(108 + rand() * 42);
        ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((rand() - 0.5) * 0.45);
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      return tex;
    });
  },

  createCobblestoneTexture() {
    return this._cached('cobble2', () => {
      const size = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(913);

      // Damp mortar base
      ctx.fillStyle = '#1d2331';
      ctx.fillRect(0, 0, size, size);

      const rows = 16;
      const rowH = size / rows;
      const palette = ['#6b7790', '#59657d', '#7a86a0', '#616e86', '#727e98', '#505b72', '#848ea6'];

      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * (rowH * 0.62);
        let x = -offset;
        while (x < size) {
          const w = rowH * (1.05 + rand() * 0.9);
          const pad = 3.5 + rand() * 2.5;
          const baseCol = palette[Math.floor(rand() * palette.length)];
          const cx = x + pad + (w - pad * 2) * 0.5;
          const cy = y + pad + (rowH - pad * 2) * 0.5;
          const rx = (w - pad * 2) * 0.5;
          const ry = (rowH - pad * 2) * 0.5;

          // Rounded hand-cut stone with per-stone tonal variation
          const grad = ctx.createLinearGradient(x, y, x, y + rowH);
          grad.addColorStop(0, baseCol);
          grad.addColorStop(0.55, baseCol);
          grad.addColorStop(1, 'rgba(28,34,48,0.65)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.16, 0, Math.PI * 2);
          ctx.fill();

          // Worn top highlight
          ctx.strokeStyle = 'rgba(236, 242, 252, 0.30)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy - ry * 0.18, rx * 0.78, ry * 0.62, 0, Math.PI * 1.08, Math.PI * 1.92);
          ctx.stroke();

          // Ground shadow at the base
          ctx.strokeStyle = 'rgba(10, 14, 24, 0.55)';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy + ry * 0.2, rx * 0.82, ry * 0.68, 0, Math.PI * 0.08, Math.PI * 0.92);
          ctx.stroke();

          // Chips, cracks and moss
          if (rand() > 0.72) {
            ctx.strokeStyle = 'rgba(18, 22, 34, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cx - rx * 0.3, cy - ry * 0.4);
            ctx.lineTo(cx + rx * 0.1, cy);
            ctx.lineTo(cx - rx * 0.1, cy + ry * 0.35);
            ctx.stroke();
          }
          if (rand() > 0.66) {
            ctx.fillStyle = 'rgba(64, 104, 78, 0.28)';
            ctx.beginPath();
            ctx.ellipse(cx - rx * 0.4, cy + ry * 0.3, 8 + rand() * 10, 4 + rand() * 5, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          x += w;
        }
      }

      // Wet patches reflecting the sky
      for (let p = 0; p < 7; p++) {
        const px = rand() * size;
        const py = rand() * size;
        const pr = 24 + rand() * 70;
        const wet = ctx.createRadialGradient(px, py, 2, px, py, pr);
        wet.addColorStop(0, 'rgba(140, 180, 220, 0.18)');
        wet.addColorStop(1, 'rgba(20, 28, 44, 0)');
        ctx.fillStyle = wet;
        ctx.beginPath();
        ctx.ellipse(px, py, pr, pr * 0.45, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gilded imperial trim strips
      const grad = ctx.createLinearGradient(0, 0, 40, 0);
      grad.addColorStop(0, '#8a6526');
      grad.addColorStop(0.5, '#e8c46a');
      grad.addColorStop(1, '#6f4e1c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 16, size);
      ctx.fillRect(size - 16, 0, 16, size);
      ctx.fillStyle = 'rgba(255,238,180,0.35)';
      ctx.fillRect(5, 0, 2, size);
      ctx.fillRect(size - 7, 0, 2, size);

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    });
  },

  createAlpineTerrainTexture() {
    return this._cached('terrain2', () => {
      const size = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(554);

      const bg = ctx.createLinearGradient(0, 0, size, size);
      bg.addColorStop(0, '#96aa8f');
      bg.addColorStop(0.5, '#869c80');
      bg.addColorStop(1, '#7c9276');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Neutral earth / moss modulation patches so vertex colors tint cleanly per biome
      for (let i = 0; i < 3200; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 5 + rand() * 34;
        const roll = rand();
        ctx.fillStyle = roll > 0.66
          ? `rgba(224, 236, 208, ${0.10 + rand() * 0.16})`
          : roll > 0.30
            ? `rgba(48, 60, 44, ${0.10 + rand() * 0.18})`
            : `rgba(126, 110, 84, ${0.08 + rand() * 0.14})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.4 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dirt trails and dry patches
      for (let t = 0; t < 9; t++) {
        let x = rand() * size;
        let y = rand() * size;
        ctx.strokeStyle = `rgba(120, 102, 78, ${0.08 + rand() * 0.1})`;
        ctx.lineWidth = 8 + rand() * 22;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 6; s++) {
          x += (rand() - 0.5) * 90;
          y += (rand() - 0.5) * 90;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Pebbles and small rocks
      for (let i = 0; i < 1200; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rx = 1.5 + rand() * 5.5;
        const tone = rand();
        ctx.fillStyle = tone > 0.55 ? `rgba(196, 202, 206, ${0.16 + rand() * 0.18})` : `rgba(42, 46, 48, ${0.14 + rand() * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, rx * (0.55 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        if (tone > 0.82) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.ellipse(x - rx * 0.2, y - rx * 0.2, rx * 0.5, rx * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Dense grass-blade strokes with sunlit tips
      for (let i = 0; i < 4200; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const h = 5 + rand() * 13;
        const lean = (rand() - 0.5) * 7;
        ctx.strokeStyle = rand() > 0.38
          ? `rgba(212, 232, 186, ${0.18 + rand() * 0.22})`
          : `rgba(28, 42, 30, ${0.18 + rand() * 0.26})`;
        ctx.lineWidth = 1 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h);
        ctx.stroke();
      }

      // Tiny wildflowers
      for (let i = 0; i < 220; i++) {
        const x = rand() * size;
        const y = rand() * size;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(250, 240, 190, 0.55)' : 'rgba(216, 170, 226, 0.42)';
        ctx.beginPath();
        ctx.arc(x, y, 1.2 + rand() * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    });
  },

  createVillagePlasterTexture(wallHex = '#dfd7c8', timberHex = '#2c2233') {
    return this._cached(`plaster2_${wallHex}_${timberHex}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(wallHex.charCodeAt(1) * 97);

      ctx.fillStyle = wallHex;
      ctx.fillRect(0, 0, size, size);

      // Layered lime-wash plaster: broad clouds, fine grain and sun-bleached patches
      for (let i = 0; i < 900; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 6 + rand() * 58;
        const warm = rand() > 0.48;
        ctx.fillStyle = warm
          ? `rgba(255,248,235,${0.035 + rand() * 0.09})`
          : `rgba(58,48,66,${0.025 + rand() * 0.07})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.45 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hairline cracks and trowel scratches
      for (let i = 0; i < 26; i++) {
        let x = rand() * size;
        let y = rand() * size * 0.78;
        ctx.strokeStyle = `rgba(38,32,46,${0.10 + rand() * 0.16})`;
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 5 + Math.floor(rand() * 6); s++) {
          x += (rand() - 0.5) * 22;
          y += 4 + rand() * 14;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Damp rising from the foundation
      const damp = ctx.createLinearGradient(0, size * 0.58, 0, size * 0.8);
      damp.addColorStop(0, 'rgba(46,54,58,0)');
      damp.addColorStop(1, 'rgba(32,40,42,0.30)');
      ctx.fillStyle = damp;
      ctx.fillRect(0, size * 0.58, size, size * 0.22);

      // Stone foundation plinth at bottom with individual beveled blocks
      ctx.fillStyle = '#4a4e64';
      ctx.fillRect(0, size * 0.80, size, size * 0.20);
      const blockPalette = ['#525a72', '#464e64', '#5c647c', '#40485c'];
      for (let row = 0; row < 3; row++) {
        const by = size * 0.80 + row * (size * 0.066);
        const off = row % 2 ? 30 : 0;
        for (let x = -60 + off; x < size; x += 62) {
          ctx.fillStyle = blockPalette[(row * 3 + Math.floor(x / 62)) % blockPalette.length];
          ctx.fillRect(x + 2, by + 1, 58, size * 0.060);
          ctx.strokeStyle = 'rgba(20,22,34,0.34)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, by + 1, 58, size * 0.060);
          ctx.fillStyle = 'rgba(226,232,240,0.10)';
          ctx.fillRect(x + 5, by + 3, 52, 2);
        }
      }

      // Heavy oak half-timbering with beveled edges and grain
      const beam = (x, y, w, h) => {
        ctx.fillStyle = timberHex;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,226,180,0.10)';
        ctx.fillRect(x + 2, y + 2, Math.max(1, w - 4), 2);
        ctx.fillStyle = 'rgba(0,0,0,0.26)';
        ctx.fillRect(x + 2, y + h - 3, Math.max(1, w - 4), 3);
        for (let g = 0; g < 4; g++) {
          ctx.strokeStyle = `rgba(0,0,0,${0.08 + rand() * 0.08})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 3 + rand() * (w - 6), y + 3);
          ctx.lineTo(x + 3 + rand() * (w - 6), y + h - 3);
          ctx.stroke();
        }
      };
      beam(0, 0, size, 24);
      beam(0, size * 0.44, size, 22);
      beam(0, size * 0.78, size, 18);
      beam(0, 0, 24, size * 0.80);
      beam(size - 24, 0, 24, size * 0.80);
      beam(size * 0.5 - 10, 0, 20, size * 0.80);

      ctx.strokeStyle = timberHex;
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(24, size * 0.44);
      ctx.lineTo(size * 0.26, 24);
      ctx.moveTo(size - 24, size * 0.44);
      ctx.lineTo(size * 0.74, 24);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,226,180,0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(27, size * 0.42);
      ctx.lineTo(size * 0.255, 27);
      ctx.moveTo(size - 27, size * 0.42);
      ctx.lineTo(size * 0.745, 27);
      ctx.stroke();

      // Windows: deep frame, warm interior glow, curtains and iron mullions
      const winPositions = [
        [66, 70, 132, 122],
        [size - 198, 70, 132, 122],
        [66, 258, 128, 112],
        [size - 194, 258, 128, 112]
      ];
      winPositions.forEach(([wx, wy, ww, wh], wi) => {
        ctx.fillStyle = '#171a27';
        ctx.fillRect(wx - 10, wy - 10, ww + 20, wh + 20);
        ctx.fillStyle = 'rgba(226,232,240,0.10)';
        ctx.fillRect(wx - 8, wy - 8, ww + 16, 3);

        const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        wg.addColorStop(0, '#fff7d6');
        wg.addColorStop(0.45, '#fbbf24');
        wg.addColorStop(1, '#7c3f10');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);

        // Curtain silhouette
        ctx.fillStyle = 'rgba(84,36,22,0.45)';
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + ww * 0.26, wy);
        ctx.quadraticCurveTo(wx + ww * 0.12, wy + wh * 0.55, wx + ww * 0.24, wy + wh);
        ctx.lineTo(wx, wy + wh);
        ctx.fill();

        // Glass highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.55, wy + 8);
        ctx.lineTo(wx + ww * 0.82, wy + wh * 0.42);
        ctx.stroke();

        ctx.fillStyle = '#1b1d2b';
        ctx.fillRect(wx + ww * 0.5 - 4, wy, 8, wh);
        ctx.fillRect(wx, wy + wh * 0.5 - 4, ww, 8);
        ctx.strokeStyle = 'rgba(15,17,26,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
      });

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    });
  },

  // Clean lime plaster without baked windows/beams, for 3D half-timbered houses
  createPlasterWallTexture(baseHex = '#e6dccb') {
    return this._cached(`plasterWall2_${baseHex}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(baseHex.charCodeAt(1) * 311 + 17);

      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 1200; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 4 + rand() * 46;
        ctx.fillStyle = rand() > 0.5
          ? `rgba(255,250,240,${0.03 + rand() * 0.09})`
          : `rgba(52,44,58,${0.02 + rand() * 0.06})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.4 + rand() * 0.55), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Exposed brick / stone repairs
      for (let p = 0; p < 3; p++) {
        const px = 40 + rand() * (size - 140);
        const py = 50 + rand() * (size - 180);
        ctx.fillStyle = 'rgba(126,74,56,0.22)';
        ctx.fillRect(px, py, 60 + rand() * 50, 34 + rand() * 30);
        ctx.strokeStyle = 'rgba(58,38,34,0.28)';
        ctx.lineWidth = 1.5;
        for (let b = 0; b < 4; b++) {
          ctx.strokeRect(px + 2, py + 2 + b * 9, 56 + rand() * 40, 8);
        }
      }

      // Cracks
      for (let i = 0; i < 18; i++) {
        let x = rand() * size;
        let y = rand() * size;
        ctx.strokeStyle = `rgba(44,38,52,${0.08 + rand() * 0.13})`;
        ctx.lineWidth = 0.7 + rand() * 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 4 + Math.floor(rand() * 5); s++) {
          x += (rand() - 0.5) * 26;
          y += 6 + rand() * 18;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Soot / weather staining at the top and bottom
      const top = ctx.createLinearGradient(0, 0, 0, 90);
      top.addColorStop(0, 'rgba(42,38,44,0.16)');
      top.addColorStop(1, 'rgba(42,38,44,0)');
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, size, 90);
      const bottom = ctx.createLinearGradient(0, size - 110, 0, size);
      bottom.addColorStop(0, 'rgba(36,42,40,0)');
      bottom.addColorStop(1, 'rgba(30,36,34,0.26)');
      ctx.fillStyle = bottom;
      ctx.fillRect(0, size - 110, size, 110);

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    });
  },

  createWoodPlankTexture(baseHex = '#4a3020') {
    return this._cached(`woodPlank2_${baseHex}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(baseHex.charCodeAt(1) * 733 + 5);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);

      const planks = 7;
      const pw = size / planks;
      for (let p = 0; p < planks; p++) {
        const shade = (rand() - 0.5) * 22;
        ctx.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 235 : 0},${shade > 0 ? 205 : 0},${Math.abs(shade) / 255})`;
        ctx.fillRect(p * pw, 0, pw, size);

        // Grain
        for (let g = 0; g < 18; g++) {
          const gx = p * pw + 4 + rand() * (pw - 8);
          ctx.strokeStyle = `rgba(18,10,6,${0.06 + rand() * 0.12})`;
          ctx.lineWidth = 0.8 + rand() * 1.4;
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          for (let y = 0; y <= size; y += 26) {
            ctx.lineTo(gx + Math.sin(y * 0.03 + p) * 3 + (rand() - 0.5) * 2, y);
          }
          ctx.stroke();
        }

        // Knots
        if (rand() > 0.45) {
          const kx = p * pw + pw * 0.5 + (rand() - 0.5) * 8;
          const ky = 40 + rand() * (size - 80);
          for (let k = 3; k >= 1; k--) {
            ctx.strokeStyle = `rgba(20,11,7,${0.18 + k * 0.06})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(kx, ky, k * 4, k * 2.4, 0.2, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Plank gap
        ctx.fillStyle = 'rgba(8,5,4,0.42)';
        ctx.fillRect(p * pw, 0, 2, size);
        ctx.fillStyle = 'rgba(255,228,190,0.10)';
        ctx.fillRect(p * pw + 2, 0, 1.5, size);

        // Nails
        [24, size - 28].forEach((ny) => {
          ctx.fillStyle = 'rgba(28,30,34,0.75)';
          ctx.beginPath();
          ctx.arc(p * pw + pw * 0.5, ny, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(220,226,235,0.35)';
          ctx.beginPath();
          ctx.arc(p * pw + pw * 0.5 - 0.8, ny - 0.8, 1.1, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Horizontal iron band
      ctx.fillStyle = 'rgba(20,24,30,0.82)';
      ctx.fillRect(0, size * 0.48, size, 12);
      ctx.fillStyle = 'rgba(190,198,210,0.18)';
      ctx.fillRect(0, size * 0.48 + 2, size, 2);
      for (let b = 20; b < size; b += 52) {
        ctx.fillStyle = 'rgba(12,15,20,0.9)';
        ctx.beginPath();
        ctx.arc(b, size * 0.48 + 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    });
  },

  createAwningTexture(colorA = '#b91c1c', colorB = '#f8fafc') {
    return this._cached(`awning_${colorA}_${colorB}`, () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = colorB;
      ctx.fillRect(0, 0, size, size);
      const stripes = 8;
      const sw = size / stripes;
      for (let s = 0; s < stripes; s += 2) {
        ctx.fillStyle = colorA;
        ctx.fillRect(s * sw, 0, sw, size);
      }
      // Fabric folds and weathering
      for (let x = 0; x < size; x += 4) {
        const a = 0.05 + Math.sin(x * 0.12) * 0.035;
        ctx.fillStyle = `rgba(12,10,14,${Math.max(0, a)})`;
        ctx.fillRect(x, 0, 2, size);
      }
      const shade = ctx.createLinearGradient(0, 0, 0, size);
      shade.addColorStop(0, 'rgba(255,255,255,0.14)');
      shade.addColorStop(1, 'rgba(12,10,16,0.30)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, size, size);
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      return tex;
    });
  },

  createShopSignTexture(icon = 'anvil') {
    return this._cached(`shopSign_${icon}`, () => {
      const w = 256, h = 192;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#3b2517';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c99a4e';
      ctx.lineWidth = 10;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.strokeStyle = 'rgba(255,228,180,0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 16, w - 32, h - 32);
      // Plank seams
      ctx.strokeStyle = 'rgba(20,10,6,0.45)';
      ctx.lineWidth = 2;
      for (let y = 48; y < h; y += 48) {
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(w - 8, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#e7c170';
      ctx.strokeStyle = '#f4dfa8';
      ctx.lineWidth = 4;
      if (icon === 'mug') {
        ctx.fillRect(78, 66, 70, 72);
        ctx.beginPath();
        ctx.arc(152, 100, 26, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.fillStyle = '#f8ecd0';
        ctx.fillRect(78, 60, 70, 14);
        ctx.beginPath();
        ctx.arc(100, 52, 13, 0, Math.PI * 2);
        ctx.arc(130, 48, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (icon === 'bread') {
        ctx.beginPath();
        ctx.ellipse(128, 104, 62, 40, -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7c4a20';
        ctx.lineWidth = 5;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(128 + i * 18 - 10, 78);
          ctx.quadraticCurveTo(128 + i * 18, 104, 128 + i * 18 + 10, 130);
          ctx.stroke();
        }
      } else if (icon === 'key') {
        ctx.beginPath();
        ctx.arc(92, 96, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillRect(114, 88, 78, 16);
        ctx.fillRect(172, 100, 12, 28);
        ctx.fillRect(190, 100, 12, 22);
      } else {
        // Anvil
        ctx.fillRect(68, 74, 120, 20);
        ctx.fillRect(92, 94, 72, 18);
        ctx.fillRect(112, 112, 32, 26);
        ctx.fillRect(86, 138, 84, 14);
        ctx.beginPath();
        ctx.moveTo(68, 74);
        ctx.lineTo(48, 84);
        ctx.lineTo(68, 94);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = 4;
      return tex;
    });
  },

  createClockFaceTexture() {
    return this._cached('clockFace2', () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#e8dfc8';
      ctx.beginPath();
      ctx.arc(128, 128, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c9a24e';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(128, 128, 116, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(60,50,40,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(128, 128, 104, 0, Math.PI * 2);
      ctx.stroke();
      // Minute ticks
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const inner = i % 5 === 0 ? 86 : 96;
        ctx.strokeStyle = i % 5 === 0 ? '#3b2f22' : 'rgba(59,47,34,0.55)';
        ctx.lineWidth = i % 5 === 0 ? 5 : 2;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * inner, 128 + Math.sin(a) * inner);
        ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
        ctx.stroke();
      }
      ctx.fillStyle = '#3b2f22';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('XII', 128, 46);
      ctx.fillText('III', 210, 128);
      ctx.fillText('VI', 128, 210);
      ctx.fillText('IX', 46, 128);
      // Hands at 10:10
      ctx.strokeStyle = '#2b2118';
      ctx.lineCap = 'round';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.lineTo(128 + Math.cos(-Math.PI / 3) * 54, 128 + Math.sin(-Math.PI / 3) * 54);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(128, 128);
      ctx.lineTo(128 + Math.cos(Math.PI * 0.16) * 78, 128 + Math.sin(Math.PI * 0.16) * 78);
      ctx.stroke();
      ctx.fillStyle = '#c9a24e';
      ctx.beginPath();
      ctx.arc(128, 128, 8, 0, Math.PI * 2);
      ctx.fill();
      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = 4;
      return tex;
    });
  },

  createTerracottaRoofTexture(baseHex = '#9e4737', highlightHex = '#c76148') {
    return this._cached(`roof2_${baseHex}_${highlightHex}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(baseHex.charCodeAt(1) * 131 + 29);

      ctx.fillStyle = '#2a1518';
      ctx.fillRect(0, 0, size, size);

      const rows = 16;
      const cols = 13;
      const rw = size / cols;
      const rh = size / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = -1; c <= cols; c++) {
          const x = c * rw + (r % 2) * (rw * 0.5);
          const y = r * rh;
          const tone = rand();
          const tile = tone > 0.72 ? highlightHex : baseHex;
          const grad = ctx.createLinearGradient(x, y, x + rw, y + rh);
          grad.addColorStop(0, tile);
          grad.addColorStop(0.55, tile);
          grad.addColorStop(1, 'rgba(34,16,20,0.55)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(x + 1, y);
          ctx.lineTo(x + rw - 1, y);
          ctx.lineTo(x + rw - 1, y + rh - 5);
          ctx.quadraticCurveTo(x + rw * 0.5, y + rh + 3, x + 1, y + rh - 5);
          ctx.closePath();
          ctx.fill();

          // Raised top lip catching the sun
          ctx.fillStyle = 'rgba(255,214,170,0.22)';
          ctx.fillRect(x + 2, y + 1, rw - 4, 3);
          // Deep overlap shadow
          ctx.fillStyle = 'rgba(18,8,12,0.42)';
          ctx.fillRect(x + 1, y + rh - 5, rw - 2, 4);

          // Weathered speckles and moss in the joints
          if (rand() > 0.55) {
            for (let s = 0; s < 5; s++) {
              ctx.fillStyle = `rgba(${rand() > 0.5 ? '210,180,150' : '70,96,58'},${0.08 + rand() * 0.16})`;
              ctx.fillRect(x + 4 + rand() * (rw - 8), y + 3 + rand() * (rh - 8), 2 + rand() * 5, 1 + rand() * 3);
            }
          }
          if (rand() > 0.86) {
            ctx.fillStyle = 'rgba(66,92,52,0.34)';
            ctx.beginPath();
            ctx.ellipse(x + rw * 0.5, y + rh - 4, rw * 0.22, 3.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    });
  },

  createGothicStoneTexture() {
    return this._cached('gothicStone2', () => {
      const size = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(773);

      ctx.fillStyle = '#0d121d';
      ctx.fillRect(0, 0, size, size);

      const rows = 10;
      const rowH = size / rows;
      const cols = 5;
      const colW = size / cols;

      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + off;
          const y = r * rowH;
          const tone = 40 + Math.floor(rand() * 22);
          const grad = ctx.createLinearGradient(x, y, x, y + rowH);
          grad.addColorStop(0, `rgb(${tone + 14}, ${tone + 20}, ${tone + 34})`);
          grad.addColorStop(0.6, `rgb(${tone}, ${tone + 7}, ${tone + 20})`);
          grad.addColorStop(1, `rgb(${tone - 12}, ${tone - 6}, ${tone + 8})`);
          ctx.fillStyle = grad;
          ctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);

          // Chisel marks
          for (let m = 0; m < 10; m++) {
            ctx.strokeStyle = `rgba(${rand() > 0.5 ? '180,196,220' : '6,10,16'},${0.05 + rand() * 0.08})`;
            ctx.lineWidth = 1 + rand() * 2;
            const mx = x + 10 + rand() * (colW - 20);
            const my = y + 10 + rand() * (rowH - 20);
            ctx.beginPath();
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + (rand() - 0.5) * 30, my + (rand() - 0.5) * 14);
            ctx.stroke();
          }

          // Beveled light from above-left
          ctx.fillStyle = 'rgba(166, 190, 226, 0.18)';
          ctx.fillRect(x + 4, y + 4, colW - 8, 5);
          ctx.fillRect(x + 4, y + 4, 5, rowH - 8);
          ctx.fillStyle = 'rgba(4, 7, 12, 0.42)';
          ctx.fillRect(x + 4, y + rowH - 9, colW - 8, 5);
          ctx.fillRect(x + colW - 9, y + 4, 5, rowH - 8);

          // Cracks & moss
          if (rand() > 0.62) {
            ctx.strokeStyle = 'rgba(4, 7, 12, 0.6)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(x + 18, y + 12);
            ctx.lineTo(x + 36 + rand() * 20, y + 34);
            ctx.lineTo(x + 28, y + 54 + rand() * 20);
            ctx.stroke();
          }
          if (rand() > 0.58) {
            ctx.fillStyle = 'rgba(52, 82, 48, 0.26)';
            ctx.beginPath();
            ctx.ellipse(x + 8 + rand() * 20, y + rowH - 8, 10 + rand() * 18, 5 + rand() * 7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Damp streaks running down the wall
      for (let s = 0; s < 30; s++) {
        const sx = rand() * size;
        const grad = ctx.createLinearGradient(0, 0, 0, size);
        grad.addColorStop(0, 'rgba(10,18,24,0)');
        grad.addColorStop(0.6, `rgba(10,18,24,${0.04 + rand() * 0.06})`);
        grad.addColorStop(1, 'rgba(10,18,24,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx, rand() * size * 0.4, 3 + rand() * 9, size * (0.3 + rand() * 0.6));
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    });
  },

  createCapeTexture(baseHex = '#991b1b', trimHex = '#d4a848') {
    return this._cached(`cape_${baseHex}_${trimHex}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, baseHex);
      grad.addColorStop(1, '#110b14');
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);

      // Subtle vertical silk fold shading
      for (let x = 0; x < size; x += 64) {
        const fg = ctx.createLinearGradient(x, 0, x + 64, 0);
        fg.addColorStop(0, 'rgba(0,0,0,0.22)');
        fg.addColorStop(0.5, 'rgba(255,255,255,0.06)');
        fg.addColorStop(1, 'rgba(0,0,0,0.22)');
        ctx.fillStyle = fg;
        ctx.fillRect(x, 0, 64, size);
      }

      // Ornate gold/emerald trim borders on sides & bottom hem
      ctx.fillStyle = trimHex;
      ctx.fillRect(0, size - 28, size, 18);
      ctx.fillRect(8, 0, 14, size);
      ctx.fillRect(size - 22, 0, 14, size);

      // Geometric mystic motif along hem
      ctx.strokeStyle = 'rgba(15, 18, 30, 0.45)';
      ctx.lineWidth = 3;
      for (let x = 28; x < size - 28; x += 40) {
        ctx.strokeRect(x, size - 24, 24, 10);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = 4;
      return tex;
    });
  },

  createThroneMarbleTexture() {
    return this._cached('throneMarble', () => {
      const size = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rand = _seededNoise(881);

      ctx.fillStyle = '#18212c';
      ctx.fillRect(0, 0, size, size);

      const tile = 128;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const checker = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = checker ? '#1b2633' : '#141d28';
          ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

          // Subtle marble veins
          ctx.strokeStyle = checker ? 'rgba(52, 211, 153, 0.08)' : 'rgba(148, 163, 184, 0.09)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + rand() * tile, y);
          ctx.bezierCurveTo(
            x + rand() * tile, y + tile * 0.4,
            x + rand() * tile, y + tile * 0.7,
            x + rand() * tile, y + tile
          );
          ctx.stroke();
        }
      }

      // Gold/emerald trim lines
      ctx.strokeStyle = 'rgba(212, 168, 72, 0.25)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= size; i += tile * 2) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 5);
      tex.anisotropy = 8;
      return tex;
    });
  },

  createStainedGlassTexture() {
    return this._cached('stainedGlass', () => {
      const w = 256;
      const h = 512;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#6ee7b7');
      grad.addColorStop(0.35, '#10b981');
      grad.addColorStop(0.7, '#0f766e');
      grad.addColorStop(1, '#064e3b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Geometric rose medallion at top + gothic lancet ribs
      ctx.strokeStyle = '#090e14';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.25, 76, 0, Math.PI * 2);
      ctx.stroke();

      // Inner golden diamond accents
      ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(w * 0.5 + Math.cos(a) * 44, h * 0.25 + Math.sin(a) * 44, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Vertical & diamond leadwork
      for (let x = 32; x < w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.42);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = h * 0.45; y < h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      return new THREE.CanvasTexture(canvas);
    });
  },

  createDoomBannerTexture() {
    return this._cached('doomBanner', () => {
      const w = 256;
      const h = 512;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#0f3d28';
      ctx.fillRect(0, 0, w, h);

      // Gold ornate border
      ctx.strokeStyle = '#d4a848';
      ctx.lineWidth = 12;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      // Latverian crest center
      ctx.fillStyle = '#0a2419';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.36, 66, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5cc66';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Stylized Doom crown / geometric mask sigil
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 32, h * 0.36 - 24);
      ctx.lineTo(w * 0.5 + 32, h * 0.36 - 24);
      ctx.lineTo(w * 0.5 + 24, h * 0.36 + 34);
      ctx.lineTo(w * 0.5, h * 0.36 + 44);
      ctx.lineTo(w * 0.5 - 24, h * 0.36 + 34);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#34d399';
      ctx.fillRect(w * 0.5 - 20, h * 0.36 - 8, 14, 7);
      ctx.fillRect(w * 0.5 + 6, h * 0.36 - 8, 14, 7);

      // Vertical imperial ribbons
      ctx.fillStyle = '#d4a848';
      ctx.fillRect(w * 0.5 - 4, h * 0.56, 8, h * 0.32);

      return new THREE.CanvasTexture(canvas);
    });
  },

  createSuitTexture(heroId) {
    return this._cached(`suit_${heroId}`, () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      if (heroId === 'spider_man') {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, size, size);
        // Subtle hexagonal tech micro-weave
        ctx.strokeStyle = 'rgba(255, 215, 130, 0.16)';
        ctx.lineWidth = 2;
        for (let y = 0; y < size; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(size, y);
          ctx.stroke();
        }
        // Crisp Spider-Verse comic web lines
        ctx.strokeStyle = 'rgba(18, 12, 20, 0.72)';
        ctx.lineWidth = 3;
        for (let x = 0; x <= size; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, size);
          ctx.stroke();
        }
        for (let y = 0; y <= size; y += 54) {
          ctx.beginPath();
          for (let x = 0; x <= size; x += 64) {
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + 32, y + 14, x + 64, y);
          }
          ctx.stroke();
        }
      } else if (heroId === 'reed_richards') {
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(0, 0, size, size);
        // Unstable-molecule ribbed tactical weave
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.18)';
        ctx.lineWidth = 3;
        for (let y = 0; y < size; y += 20) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(size, y);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(size * 0.25, 0);
        ctx.lineTo(size * 0.25, size);
        ctx.moveTo(size * 0.75, 0);
        ctx.lineTo(size * 0.75, size);
        ctx.stroke();
      } else if (heroId === 'thor') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, size, size);
        // Asgardian scale armor pattern
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 3;
        for (let y = 0; y < size; y += 36) {
          for (let x = 0; x < size; x += 48) {
            const ox = (Math.floor(y / 36) % 2) * 24;
            ctx.beginPath();
            ctx.arc(x + ox, y, 22, 0, Math.PI);
            ctx.stroke();
          }
        }
      } else if (heroId === 'doctor_strange') {
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 0, size, size);
        // Kamar-Taj mystic fabric cross-stitch & gold trim
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.lineWidth = 3;
        for (let i = -size; i < size * 2; i += 48) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + size, size);
          ctx.stroke();
        }
      } else if (heroId === 'black_panther') {
        ctx.fillStyle = '#14141f';
        ctx.fillRect(0, 0, size, size);
        // Wakandan vibranium triangle micro-weave
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.22)';
        ctx.lineWidth = 2;
        const step = 44;
        for (let y = 0; y < size; y += step) {
          for (let x = 0; x < size; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, y + step);
            ctx.lineTo(x + step * 0.5, y);
            ctx.lineTo(x + step, y + step);
            ctx.closePath();
            ctx.stroke();
          }
        }
      } else {
        // Doctor Doom riveted green-steel tunic (inspired by live-action reference)
        ctx.fillStyle = '#153024';
        ctx.fillRect(0, 0, size, size);
        const step = 56;
        for (let y = 0; y < size; y += step) {
          for (let x = 0; x < size; x += step) {
            ctx.fillStyle = '#1b3e2e';
            ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
            ctx.strokeStyle = '#09140f';
            ctx.lineWidth = 4;
            ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);
            ctx.strokeStyle = 'rgba(148, 180, 160, 0.22)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 12, y + 12, step - 24, step - 24);
          }
        }
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      return tex;
    });
  },

  // Crisp SVG emblems — ZERO emojis anywhere in the game UI
  getHeroSvgEmblem(heroId) {
    const svgs = {
      spider_man: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M32 10L40 20L32 28L24 20L32 10Z" fill="currentColor"/>
        <ellipse cx="32" cy="37" rx="7" ry="12" fill="currentColor"/>
        <path d="M25 25L12 12M24 31L8 28M24 37L10 47M26 43L18 56M39 25L52 12M40 31L56 28M40 37L54 47M38 43L46 56" stroke="currentColor" stroke-width="3.6" stroke-linecap="square"/>
      </svg>`,
      reed_richards: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="4.5"/>
        <path d="M37 46V18L20 38H43" stroke="currentColor" stroke-width="5.2" stroke-linecap="square" stroke-linejoin="miter"/>
      </svg>`,
      thor: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 14H50L54 21V31L50 37H14L10 31V21L14 14Z" fill="currentColor"/>
        <rect x="28" y="37" width="8" height="20" rx="2" fill="currentColor"/>
        <path d="M22 25L30 20L28 27L38 22L31 32" stroke="#090d16" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`,
      doctor_strange: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="23" stroke="currentColor" stroke-width="3.2"/>
        <polygon points="32,11 52,32 32,53 12,32" stroke="currentColor" stroke-width="3"/>
        <path d="M16 32C21 24 43 24 48 32C43 40 21 40 16 32Z" stroke="currentColor" stroke-width="3"/>
        <circle cx="32" cy="32" r="5.5" fill="currentColor"/>
      </svg>`,
      black_panther: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 14L23 23L32 20L41 23L48 14L50 35L32 54L14 35L16 14Z" stroke="currentColor" stroke-width="3.6" fill="rgba(168,85,247,0.18)"/>
        <path d="M21 31L28 34L22 36Z" fill="currentColor"/>
        <path d="M43 31L36 34L42 36Z" fill="currentColor"/>
        <path d="M25 46L32 51L39 46" stroke="currentColor" stroke-width="3"/>
      </svg>`,
      iron_man: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="18,12 46,12 52,26 44,50 32,54 20,50 12,26" stroke="currentColor" stroke-width="3.6" fill="rgba(239,68,68,0.18)"/>
        <polygon points="32,20 42,26 42,38 32,44 22,38 22,26" stroke="currentColor" stroke-width="3" fill="rgba(56,189,248,0.3)"/>
        <polygon points="32,25 38,35 26,35" fill="currentColor"/>
        <path d="M18 24H25M39 24H46" stroke="currentColor" stroke-width="3.2" stroke-linecap="square"/>
      </svg>`,
      captain_america: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="4"/>
        <circle cx="32" cy="32" r="16" stroke="currentColor" stroke-width="3.2"/>
        <circle cx="32" cy="32" r="9" stroke="currentColor" stroke-width="2.5" fill="rgba(37,99,235,0.28)"/>
        <polygon points="32,23 34.4,29.5 41,29.5 35.8,33.5 37.6,40 32,36 26.4,40 28.2,33.5 23,29.5 29.6,29.5" fill="currentColor"/>
      </svg>`,
      wolverine: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 48L42 12L46 16L22 50Z" fill="currentColor"/>
        <path d="M24 52L50 16L54 20L32 54Z" fill="currentColor"/>
        <path d="M10 38L32 10L36 14L17 41Z" fill="currentColor"/>
        <path d="M12 46L34 52" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
      </svg>`,
      scarlet_witch: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="34" r="20" stroke="currentColor" stroke-width="3" stroke-dasharray="6 4"/>
        <path d="M14 26L22 10L32 22L42 10L50 26L44 38L32 30L20 38Z" stroke="currentColor" stroke-width="3.2" fill="rgba(225,29,72,0.25)"/>
        <circle cx="32" cy="38" r="5" fill="currentColor"/>
      </svg>`
    };
    return svgs[heroId] || svgs.spider_man;
  },

  getIconSvg(name) {
    const icons = {
      audioOn: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 9H8L14 4V20L8 15H4V9Z" fill="currentColor"/><path d="M17.5 8.5C19 10 19 14 17.5 15.5M20 6C22.8 9 22.8 15 20 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
      audioOff: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 9H8L14 4V20L8 15H4V9Z" fill="currentColor"/><path d="M17 9L22 15M22 9L17 15" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>`,
      sword: `<svg viewBox="0 0 24 24" fill="none"><path d="M19 3L21 5L10 16L8 14L19 3Z" fill="currentColor"/><path d="M6 12L12 18M4 20L8 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/></svg>`,
      unique: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9L12 2Z" stroke="currentColor" stroke-width="2" fill="rgba(255,255,255,0.15)"/></svg>`,
      skill: `<svg viewBox="0 0 24 24" fill="none"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>`,
      ult: `<svg viewBox="0 0 24 24" fill="none"><path d="M13 2L4 14H12L11 22L20 10H12L13 2Z" fill="currentColor"/></svg>`,
      dash: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 8H15L12 4M5 13H20L17 17M4 18H12" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      heal: `<svg viewBox="0 0 24 24" fill="none"><path d="M10 4H14V10H20V14H14V20H10V14H4V10H10V4Z" fill="currentColor"/></svg>`,
      crown: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 18L5 7L10 12L12 5L14 12L19 7L21 18H3Z" fill="currentColor"/></svg>`,
      play: `<svg viewBox="0 0 24 24" fill="none"><polygon points="6,4 20,12 6,20" fill="currentColor"/></svg>`
    };
    return icons[name] || icons.skill;
  }
};

// ============================================================================
// CUSTOM GLSL STYLIZED SHADERS, SMOOTH INK OUTLINES, REAL VFX & COLOR GRADING
// ============================================================================
const CustomShaders = {
  updateFrameUniforms(time, indoorMix, dynLights = []) {
    GLOBAL_LIGHT_UNIFORMS.uTime.value = time;
    GLOBAL_LIGHT_UNIFORMS.uIndoorMix.value = indoorMix;
    for (let i = 0; i < 4; i++) {
      if (i < dynLights.length && dynLights[i] && dynLights[i].pos) {
        const l = dynLights[i];
        GLOBAL_LIGHT_UNIFORMS.uDynLightsPos.value[i].copy(l.pos);
        if (typeof l.r === 'number' && !Number.isNaN(l.r)) {
          GLOBAL_LIGHT_UNIFORMS.uDynLightsColor.value[i].set(l.r, l.g, l.b);
        } else if (l.color !== undefined) {
          const c = new THREE.Color(l.color);
          const mult = l.intensity !== undefined ? l.intensity : 1.0;
          GLOBAL_LIGHT_UNIFORMS.uDynLightsColor.value[i].set(c.r * mult, c.g * mult, c.b * mult);
        } else {
          GLOBAL_LIGHT_UNIFORMS.uDynLightsColor.value[i].set(0, 0, 0);
        }
        GLOBAL_LIGHT_UNIFORMS.uDynLightsRange.value[i] = l.range || (l.intensity ? 14.0 : 10.0);
      } else {
        GLOBAL_LIGHT_UNIFORMS.uDynLightsPos.value[i].set(0, -120, 0);
        GLOBAL_LIGHT_UNIFORMS.uDynLightsColor.value[i].set(0, 0, 0);
        GLOBAL_LIGHT_UNIFORMS.uDynLightsRange.value[i] = 1.0;
      }
    }
  },

  // 3-Tone Graphic Novel Cel Shader + Halftone Shadows + Rim Light + Metallic Sheen + Aerial Fog
  createStylizedMaterial(opts = {}) {
    const color = new THREE.Color(opts.color !== undefined ? opts.color : 0xffffff);
    const emissive = new THREE.Color(opts.emissive !== undefined ? opts.emissive : 0x000000);
    const specColor = new THREE.Color(opts.specColor !== undefined ? opts.specColor : 0xfff5e0);
    const rimColor = new THREE.Color(opts.rimColor !== undefined ? opts.rimColor : 0xffe4b5);
    const map = opts.map || null;
    const detailMap = opts.detailMap || ProceduralTextures.createDetailNoiseTexture();

    return new THREE.ShaderMaterial({
      extensions: { derivatives: true },
      uniforms: {
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime,
        uSunDir: GLOBAL_LIGHT_UNIFORMS.uSunDir,
        uSunColor: GLOBAL_LIGHT_UNIFORMS.uSunColor,
        uSkyColor: GLOBAL_LIGHT_UNIFORMS.uSkyColor,
        uGroundColor: GLOBAL_LIGHT_UNIFORMS.uGroundColor,
        uShadowTint: GLOBAL_LIGHT_UNIFORMS.uShadowTint,
        uIndoorShadowTint: GLOBAL_LIGHT_UNIFORMS.uIndoorShadowTint,
        uIndoorFogColor: GLOBAL_LIGHT_UNIFORMS.uIndoorFogColor,
        uFogColorHorizon: GLOBAL_LIGHT_UNIFORMS.uFogColorHorizon,
        uFogColorZenith: GLOBAL_LIGHT_UNIFORMS.uFogColorZenith,
        uFogNear: GLOBAL_LIGHT_UNIFORMS.uFogNear,
        uFogFar: GLOBAL_LIGHT_UNIFORMS.uFogFar,
        uIndoorMix: GLOBAL_LIGHT_UNIFORMS.uIndoorMix,
        uDynLightsPos: GLOBAL_LIGHT_UNIFORMS.uDynLightsPos,
        uDynLightsColor: GLOBAL_LIGHT_UNIFORMS.uDynLightsColor,
        uDynLightsRange: GLOBAL_LIGHT_UNIFORMS.uDynLightsRange,

        uColor: { value: color },
        uHasMap: { value: map ? 1.0 : 0.0 },
        uHasVertexColors: { value: (opts.vertexColors || opts.instanceColors) ? 1.0 : 0.0 },
        uIsTerrain: { value: opts.isTerrain ? 1.0 : 0.0 },
        uMap: { value: map },
        uMapScale: { value: new THREE.Vector2(
          opts.mapScale ? opts.mapScale[0] : 1.0,
          opts.mapScale ? opts.mapScale[1] : 1.0
        ) },
        uDetailMap: { value: detailMap },
        uDetailScale: { value: opts.detailScale !== undefined ? opts.detailScale : 3.5 },
        uDetailStrength: { value: opts.detailStrength !== undefined ? opts.detailStrength : 0.14 },
        uBumpStrength: { value: opts.bumpStrength !== undefined ? opts.bumpStrength : 0.32 },
        uEmissive: { value: emissive },
        uEmissiveIntensity: { value: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0.0 },
        uMetalness: { value: opts.metalness !== undefined ? opts.metalness : 0.0 },
        uRoughness: { value: opts.roughness !== undefined ? opts.roughness : 0.55 },
        uSpecColor: { value: specColor },
        uRimColor: { value: rimColor },
        uRimStrength: { value: opts.rimStrength !== undefined ? opts.rimStrength : 0.42 },
        uRimPower: { value: opts.rimPower !== undefined ? opts.rimPower : 3.0 },
        uHalftone: { value: opts.halftone !== undefined ? opts.halftone : 0.13 },
        uEnvBoost: { value: opts.envBoost !== undefined ? opts.envBoost : 0.0 },
        uOpacity: { value: opts.opacity !== undefined ? opts.opacity : 1.0 },
        uClothWave: { value: opts.clothWave !== undefined ? opts.clothWave : 0.0 },
        uFlatShading: { value: opts.flatShading ? 1.0 : 0.0 }
      },
      vertexColors: opts.vertexColors === true,
      transparent: opts.transparent === true,
      side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      extensions: { derivatives: true },
      vertexShader: `
        uniform float uTime;
        uniform float uClothWave;
        uniform float uHasVertexColors;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying vec2 vUv;
        varying vec3 vVColor;

        void main() {
          vUv = uv;
          vVColor = vec3(1.0);
          #ifdef USE_COLOR
            vVColor *= color;
          #endif
          #ifdef USE_INSTANCING_COLOR
            vVColor *= instanceColor;
          #endif
          vec3 pos = position;
          if (uClothWave > 0.001) {
            float pin = clamp(1.0 - uv.y, 0.0, 1.0);
            float w = sin(uTime * 3.4 + pos.x * 2.1 + pos.y * 1.4) * 0.12
                    + cos(uTime * 5.2 + pos.x * 3.8) * 0.05;
            pos.z += w * pin * uClothWave;
            pos.x += sin(uTime * 2.3 + pos.y * 2.0) * 0.05 * pin * uClothWave;
          }
          #ifdef USE_INSTANCING
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #else
            vec4 worldPos = modelMatrix * vec4(pos, 1.0);
            vNormalW = normalize(mat3(modelMatrix) * normal);
          #endif
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uGroundColor;
        uniform vec3 uShadowTint;
        uniform vec3 uIndoorShadowTint;
        uniform vec3 uIndoorFogColor;
        uniform vec3 uFogColorHorizon;
        uniform vec3 uFogColorZenith;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform float uIndoorMix;

        uniform vec3 uDynLightsPos[4];
        uniform vec3 uDynLightsColor[4];
        uniform float uDynLightsRange[4];

        uniform vec3 uColor;
        uniform float uHasMap;
        uniform float uHasVertexColors;
        uniform float uIsTerrain;
        uniform sampler2D uMap;
        uniform vec2 uMapScale;
        uniform sampler2D uDetailMap;
        uniform float uDetailScale;
        uniform float uDetailStrength;
        uniform float uBumpStrength;
        uniform vec3 uEmissive;
        uniform float uEmissiveIntensity;
        uniform float uMetalness;
        uniform float uRoughness;
        uniform vec3 uSpecColor;
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform float uRimPower;
        uniform float uHalftone;
        uniform float uEnvBoost;
        uniform float uOpacity;
        uniform float uFlatShading;

        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying vec2 vUv;
        varying vec3 vVColor;

        void main() {
          vec3 N = normalize(vNormalW);
          #ifdef GL_OES_standard_derivatives
            vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
            if (dot(flatN, flatN) > 0.001 && dot(flatN, N) > 0.0) {
              float flatMix = uFlatShading > 0.5 ? 0.92 : 0.0;
              N = normalize(mix(N, flatN, flatMix));
            }
          #endif
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          vec3 albedo = uColor;
          if (uHasVertexColors > 0.5) {
            albedo *= vVColor;
            if (uIsTerrain > 0.5 && vWorldPos.y < 1.5 && abs(vWorldPos.x) > 12.5) {
              float meadow = sin(vWorldPos.x * 0.075) * cos(vWorldPos.z * 0.075) * 0.5 + 0.5;
              albedo *= mix(vec3(0.92, 0.98, 0.92), vec3(1.06, 1.10, 0.94), meadow);
            }
          }
          if (uHasMap > 0.5) {
            albedo *= texture2D(uMap, vUv * uMapScale).rgb;
          }
          float detail = texture2D(uDetailMap, vUv * uDetailScale).r;
          albedo *= mix(1.0, 0.85 + detail * 0.30, uDetailStrength);

          // Procedural Micro-Bump via screen-space derivatives
          #ifdef GL_OES_standard_derivatives
          if (uBumpStrength > 0.01) {
            vec3 dPosX = dFdx(vWorldPos);
            vec3 dPosY = dFdy(vWorldPos);
            float dDetX = dFdx(detail);
            float dDetY = dFdy(detail);
            vec3 surfGrad = cross(N, dPosY) * dDetX + cross(dPosX, N) * dDetY;
            float det = dot(dPosX, cross(N, dPosY));
            if (abs(det) > 0.00001) {
              N = normalize(N - (surfGrad / det) * (uBumpStrength * (0.35 + uRoughness * 0.65) * 0.14));
            }
          }
          #endif

          // 3-Tone Stylized Anime Cel Lighting + Dynamic Cloud Shadows
          float cloudN = sin(vWorldPos.x * 0.028 + uTime * 0.38) * cos(vWorldPos.z * 0.025 - uTime * 0.24)
                       + 0.45 * sin((vWorldPos.x + vWorldPos.z) * 0.018 + uTime * 0.16);
          float cloudShadow = mix(0.82, 1.10, smoothstep(-0.35, 0.55, cloudN));
          float cloudTerm = mix(cloudShadow, 1.0, uIndoorMix);

          float NdotL = dot(N, L);
          float litBand = smoothstep(0.05, 0.12, NdotL);
          float midBand = smoothstep(-0.28, -0.15, NdotL);

          float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 ambient = mix(uGroundColor, uSkyColor, hemi) * mix(0.62 + uEnvBoost, 0.36 + uEnvBoost, uIndoorMix);
          vec3 sunTerm = uSunColor * mix(1.22, 0.44, uIndoorMix) * cloudTerm;

          vec3 shadowHue = mix(uShadowTint, uIndoorShadowTint, uIndoorMix);
          vec3 darkTone = albedo * (shadowHue * 1.15 + ambient * 0.42);
          vec3 midTone = albedo * (ambient * 0.82 + sunTerm * 0.42);
          vec3 litTone = albedo * (sunTerm * 1.06 + ambient * 0.38);
          float sunScatter = pow(max(dot(-V, L), 0.0), 4.0) * (1.0 - uIndoorMix);
          litTone += uSunColor * albedo * sunScatter * 0.22;

          vec3 color = mix(darkTone, midTone, midBand);
          color = mix(color, litTone, litBand);

          // Graphic-Novel 45-degree Halftone dots inside shadow regions
          if (uHalftone > 0.001 && NdotL < 0.02) {
            float shadowMask = smoothstep(0.02, -0.25, NdotL);
            vec2 rotP = vec2(
              gl_FragCoord.x * 0.7071 - gl_FragCoord.y * 0.7071,
              gl_FragCoord.x * 0.7071 + gl_FragCoord.y * 0.7071
            ) * 0.24;
            vec2 cell = fract(rotP) - 0.5;
            float dotR = length(cell);
            float dotAlpha = 1.0 - smoothstep(0.18, 0.27, dotR);
            color = mix(color, color * 0.62, dotAlpha * shadowMask * uHalftone);
          }

          // Banded Stylized Specular + Pseudo-Environment Reflection for Metals
          vec3 H = normalize(L + V);
          float NdotH = max(dot(N, H), 0.0);
          float specPower = mix(18.0, 72.0, 1.0 - clamp(uRoughness, 0.05, 0.95));
          float rawSpec = pow(NdotH, specPower);
          float bandedSpec = smoothstep(0.32, 0.44, rawSpec);
          float specStrength = mix(0.14, 0.88, uMetalness);
          color += uSpecColor * bandedSpec * specStrength * (0.35 + 0.65 * litBand);

          if (uMetalness > 0.2) {
            vec3 R = reflect(-V, N);
            float envStripe = smoothstep(-0.15, 0.55, R.y) * 0.5 + smoothstep(0.35, 0.85, R.x) * 0.3;
            color += mix(albedo, uSpecColor, 0.4) * envStripe * uMetalness * 0.42;
          }

          // 4 Dynamic Real-Time Colored Point Lights (Powers, Doom, Braziers)
          for (int i = 0; i < 4; i++) {
            vec3 toL = uDynLightsPos[i] - vWorldPos;
            float dist = length(toL);
            float range = max(uDynLightsRange[i], 0.1);
            if (dist < range) {
              float att = pow(clamp(1.0 - dist / range, 0.0, 1.0), 1.65);
              float dNdotL = smoothstep(-0.2, 0.55, dot(N, normalize(toL)));
              color += albedo * uDynLightsColor[i] * att * (0.35 + 0.65 * dNdotL) * 1.15;
            }
          }

          // Heroic Rim Light
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
          float rimDir = clamp(N.y * 0.45 + dot(N, L) * 0.35 + 0.45, 0.0, 1.0);
          color += uRimColor * fresnel * uRimStrength * rimDir;

          // Selective Emissive (HDR > 1.0 feeds UnrealBloomPass cleanly)
          color += uEmissive * uEmissiveIntensity;

          // Aerial Perspective Atmospheric Fog
          float viewDist = length(cameraPosition - vWorldPos);
          float fogFactor = smoothstep(uFogNear, uFogFar, viewDist);
          float heightMix = clamp((vWorldPos.y + 4.0) / 55.0, 0.0, 1.0);
          vec3 outdoorFog = mix(uFogColorHorizon, uFogColorZenith, heightMix * 0.65);
          vec3 fogCol = mix(outdoorFog, uIndoorFogColor, uIndoorMix);
          color = mix(color, fogCol, fogFactor * (1.0 - min(uEmissiveIntensity * 0.45, 0.8)));

          gl_FragColor = vec4(color, uOpacity);
        }
      `
    });
  },

  // Smooth vertex-averaged outline geometry so ink outlines never split at sharp corners
  createSmoothOutlineGeometry(geometry) {
    const geom = geometry.clone();
    if (!geom.attributes.normal) {
      geom.computeVertexNormals();
    }
    const pos = geom.attributes.position;
    const norm = geom.attributes.normal;
    const smooth = new Float32Array(pos.count * 3);
    const accum = new Map();

    for (let i = 0; i < pos.count; i++) {
      const key = `${Math.round(pos.getX(i) * 350)}_${Math.round(pos.getY(i) * 350)}_${Math.round(pos.getZ(i) * 350)}`;
      let vec = accum.get(key);
      if (!vec) {
        vec = [0, 0, 0];
        accum.set(key, vec);
      }
      vec[0] += norm.getX(i);
      vec[1] += norm.getY(i);
      vec[2] += norm.getZ(i);
    }

    for (let i = 0; i < pos.count; i++) {
      const key = `${Math.round(pos.getX(i) * 350)}_${Math.round(pos.getY(i) * 350)}_${Math.round(pos.getZ(i) * 350)}`;
      const vec = accum.get(key);
      const len = Math.hypot(vec[0], vec[1], vec[2]) || 1;
      smooth[i * 3] = vec[0] / len;
      smooth[i * 3 + 1] = vec[1] / len;
      smooth[i * 3 + 2] = vec[2] / len;
    }

    geom.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smooth, 3));
    return geom;
  },

  createInkOutlineMesh(geometry, thickness = 0.025, color = 0x090b15) {
    const outlineGeo = this.createSmoothOutlineGeometry(geometry);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uThickness: { value: thickness },
        uFogNear: GLOBAL_LIGHT_UNIFORMS.uFogNear,
        uFogFar: GLOBAL_LIGHT_UNIFORMS.uFogFar,
        uFogColorHorizon: GLOBAL_LIGHT_UNIFORMS.uFogColorHorizon,
        uIndoorFogColor: GLOBAL_LIGHT_UNIFORMS.uIndoorFogColor,
        uIndoorMix: GLOBAL_LIGHT_UNIFORMS.uIndoorMix
      },
      side: THREE.BackSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      vertexShader: `
        attribute vec3 aSmoothNormal;
        uniform float uThickness;
        varying float vDist;
        void main() {
          vec4 worldBase = modelMatrix * vec4(position, 1.0);
          float camDist = length(cameraPosition - worldBase.xyz);
          vDist = camDist;
          float scale = clamp(camDist * 0.075, 0.72, 2.2);
          vec3 extruded = position + aSmoothNormal * (uThickness * scale);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uFogNear;
        uniform float uFogFar;
        uniform vec3 uFogColorHorizon;
        uniform vec3 uIndoorFogColor;
        uniform float uIndoorMix;
        varying float vDist;
        void main() {
          float f = smoothstep(uFogNear, uFogFar, vDist);
          vec3 fogC = mix(uFogColorHorizon, uIndoorFogColor, uIndoorMix);
          gl_FragColor = vec4(mix(uColor, fogC, f * 0.85), 1.0);
        }
      `
    });
    const m = new THREE.Mesh(outlineGeo, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  },

  // Stylized Latverian Dusk Sky Dome with Cel Clouds & Multiversal Incursion Rift
  createSkyDomeMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime,
        uSunDir: GLOBAL_LIGHT_UNIFORMS.uSunDir,
        uIndoorMix: GLOBAL_LIGHT_UNIFORMS.uIndoorMix
      },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uIndoorMix;
        varying vec3 vDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.2, 1.0);

          // Sunset gradient inspired by Latveria reference art
          vec3 horizon = vec3(0.89, 0.62, 0.49);
          vec3 midSky  = vec3(0.42, 0.47, 0.72);
          vec3 zenith  = vec3(0.11, 0.14, 0.30);

          vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.28, h));
          sky = mix(sky, zenith, smoothstep(0.24, 0.80, h));

          // Warm western sun halo + crisp golden-hour sun disc
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          sky += vec3(1.0, 0.78, 0.46) * pow(sunDot, 7.5) * 0.68;
          sky += vec3(1.0, 0.96, 0.84) * smoothstep(0.994, 0.9985, sunDot) * 1.6;

          // Layered comic clouds with golden silver-lining near the sun
          if (h > 0.02) {
            vec2 uvC = d.xz / (h + 0.25) * 1.65 + vec2(uTime * 0.008, -uTime * 0.004);
            float n = noise(uvC) * 0.65 + noise(uvC * 2.4) * 0.35;
            float cloudBand = smoothstep(0.49, 0.58, n) * smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.55, 0.92, h));
            vec3 cloudLight = mix(vec3(1.0, 0.84, 0.68), vec3(0.64, 0.72, 0.92), smoothstep(0.0, 0.45, h));
            cloudLight += vec3(1.0, 0.76, 0.42) * pow(sunDot, 4.0) * 0.42;
            vec3 cloudDark = vec3(0.24, 0.27, 0.46);
            vec3 cloudCol = mix(cloudDark, cloudLight, smoothstep(0.50, 0.72, n));
            sky = mix(sky, cloudCol, cloudBand * 0.82);
          }

          // Emerald-gold Incursion Fracture above Castle Doom (-Z sky)
          vec3 riftCenter = normalize(vec3(0.12, 0.38, -0.92));
          float riftDist = length(d - riftCenter);
          float angle = atan(d.y - riftCenter.y, d.x - riftCenter.x);
          float swirl = sin(angle * 5.0 - uTime * 1.3 + riftDist * 14.0) * 0.03;
          float core = 1.0 - smoothstep(0.04, 0.24, riftDist + swirl);
          float halo = 1.0 - smoothstep(0.12, 0.50, riftDist);
          sky += vec3(0.18, 0.95, 0.58) * halo * 0.42;
          sky += vec3(0.75, 1.0, 0.82) * core * 1.35;

          sky = mix(sky, vec3(0.04, 0.09, 0.12), uIndoorMix * 0.85);
          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });
  },

  // ============================================================================
  // REAL SHADER VFX SUITE (Zero cheap primitive powers)
  // ============================================================================

  createSlashRibbonMaterial(coreHex, edgeHex) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uCore: { value: new THREE.Color(coreHex) },
        uEdge: { value: new THREE.Color(edgeHex) },
        uProgress: { value: 0.0 },
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uCore;
        uniform vec3 uEdge;
        uniform float uProgress;
        uniform float uTime;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
        }

        void main() {
          // vUv.x = arc angle [0..1], vUv.y = blade width [0..1]
          float head = smoothstep(uProgress * 1.35 - 0.85, uProgress * 1.35 - 0.10, vUv.x);
          float tailFade = 1.0 - smoothstep(0.65, 1.0, uProgress);
          float n = noise(vec2(vUv.x * 10.0 - uTime * 8.0, vUv.y * 6.0));
          float bladeProfile = sin(vUv.x * 3.14159);
          float edgeMask = smoothstep(0.05, 0.45, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float streak = smoothstep(0.28 + uProgress * 0.45, 0.88, n + bladeProfile * 0.65);

          float alpha = bladeProfile * edgeMask * head * tailFade * (0.45 + 0.55 * streak);
          vec3 col = mix(uEdge, uCore * 1.85, smoothstep(0.32, 0.85, vUv.y * bladeProfile));
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `
    });
  },

  createEldritchMandalaMaterial(colorHex = 0xf59e0b) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime,
        uColor: { value: new THREE.Color(colorHex) },
        uAlpha: { value: 0.95 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uAlpha;
        varying vec2 vUv;

        float ring(float r, float rad, float w) {
          return 1.0 - smoothstep(w * 0.35, w, abs(r - rad));
        }
        float polyDist(vec2 p, float n) {
          float a = atan(p.y, p.x) + 3.14159;
          float r = 6.28318 / n;
          return cos(floor(0.5 + a / r) * r - a) * length(p);
        }

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 0.99) discard;
          float ang = atan(p.y, p.x);

          float c1 = cos(uTime * 1.9), s1 = sin(uTime * 1.9);
          vec2 p1 = mat2(c1, -s1, s1, c1) * p;
          float c2 = cos(-uTime * 1.4), s2 = sin(-uTime * 1.4);
          vec2 p2 = mat2(c2, -s2, s2, c2) * p;

          float outerRing = ring(r, 0.91, 0.045) + ring(r, 0.82, 0.025);
          float midRing = ring(r, 0.56, 0.032) + ring(r, 0.25, 0.024);
          float runes = step(0.32, sin(ang * 16.0 + uTime * 3.5)) * ring(r, 0.865, 0.055);
          float sq1 = 1.0 - smoothstep(0.015, 0.042, abs(polyDist(p1, 4.0) - 0.55));
          float sq2 = 1.0 - smoothstep(0.015, 0.042, abs(polyDist(p2, 4.0) - 0.55));
          float hex = 1.0 - smoothstep(0.015, 0.04, abs(polyDist(p2, 6.0) - 0.36));

          float glow = (1.0 - smoothstep(0.0, 0.96, r)) * 0.22;
          float lineSum = clamp(outerRing + midRing + runes * 0.85 + sq1 + sq2 + hex + glow, 0.0, 1.8);
          vec3 col = mix(uColor, vec3(1.0, 0.97, 0.85), clamp(lineSum - 0.55, 0.0, 1.0));
          gl_FragColor = vec4(col * 1.35, clamp(lineSum * uAlpha, 0.0, 1.0));
        }
      `
    });
  },

  createMysticRuneMaterial(colorHex = 0x10b981) {
    return this.createEldritchMandalaMaterial(colorHex);
  },

  createEnergyShieldMaterial(colorHex = 0xf59e0b) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime,
        uColor: { value: new THREE.Color(colorHex) }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float rim = pow(1.0 - abs(dot(normalize(vNormalW), V)), 2.4);
          float wave = sin(vUv.y * 28.0 - uTime * 5.0) * 0.5 + 0.5;
          float alpha = clamp(rim * 0.95 + wave * 0.10, 0.0, 0.9);
          vec3 col = mix(uColor, vec3(1.0, 0.96, 0.8), rim * 0.65);
          gl_FragColor = vec4(col * 1.4, alpha);
        }
      `
    });
  },

  createShockwaveRingMaterial(colorHex = 0x38bdf8) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uProgress: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uProgress;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float wobble = sin(ang * 12.0 + uProgress * 12.0) * 0.025;
          float mainRing = 1.0 - smoothstep(0.02, 0.14, abs(r - 0.84 + wobble));
          float innerRing = 1.0 - smoothstep(0.02, 0.10, abs(r - 0.62));
          float fade = 1.0 - smoothstep(0.45, 1.0, uProgress);
          float intensity = (mainRing * 1.3 + innerRing * 0.6) * fade;
          vec3 col = mix(uColor, vec3(1.0), mainRing * 0.55);
          gl_FragColor = vec4(col * 1.5, clamp(intensity, 0.0, 1.0));
        }
      `
    });
  },

  createBeamShaderMaterial(coreHex = 0xffffff, outerHex = 0x10b981) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime,
        uCore: { value: new THREE.Color(coreHex) },
        uOuter: { value: new THREE.Color(outerHex) },
        uAlpha: { value: 1.0 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uCore;
        uniform vec3 uOuter;
        uniform float uAlpha;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float facing = abs(dot(normalize(vNormalW), V));
          float streak = sin(vUv.y * 26.0 - uTime * 18.0) * 0.5 + 0.5;
          float pulse = sin(vUv.y * 10.0 - uTime * 28.0) * 0.25 + 0.75;
          vec3 col = mix(uOuter, uCore * 1.8, pow(facing, 1.6));
          float a = (0.35 + 0.65 * facing) * (0.65 + 0.35 * streak) * pulse * uAlpha;
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        }
      `
    });
  },

  createFlameMaterial(coreHex = 0xa7f3d0, edgeHex = 0x059669) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime,
        uCore: { value: new THREE.Color(coreHex) },
        uEdge: { value: new THREE.Color(edgeHex) }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float sway = sin(uTime * 6.5 + pos.y * 3.8 + pos.x * 2.0) * 0.14 * uv.y;
          pos.x += sway;
          pos.z += cos(uTime * 5.2 + pos.y * 4.0) * 0.10 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uCore;
        uniform vec3 uEdge;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
        }
        void main() {
          float n = noise(vec2(vUv.x * 5.0, vUv.y * 4.5 - uTime * 3.8));
          float shape = (1.0 - vUv.y) * (1.0 - abs(vUv.x - 0.5) * 1.9);
          float flame = smoothstep(0.18, 0.65, shape + n * 0.42);
          vec3 col = mix(uEdge, uCore * 1.8, smoothstep(0.45, 0.92, flame));
          gl_FragColor = vec4(col, clamp(flame * 0.95, 0.0, 1.0));
        }
      `
    });
  },

  createGodRayMaterial(colorHex = 0x6ee7b7, opacity = 0.22) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity },
        uTime: GLOBAL_LIGHT_UNIFORMS.uTime
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float edgeSoft = pow(abs(dot(normalize(vNormalW), V)), 1.5);
          float verticalFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
          float shimmer = 0.85 + 0.15 * sin(uTime * 1.2 + vUv.x * 6.0);
          gl_FragColor = vec4(uColor * 1.25, edgeSoft * verticalFade * shimmer * uOpacity);
        }
      `
    });
  },

  createContactShadowMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float a = (1.0 - smoothstep(0.15, 0.98, r)) * 0.48;
          gl_FragColor = vec4(0.07, 0.05, 0.15, a);
        }
      `
    });
  },

  // Post-processing Color Grading (3-Way Lift/Gamma/Gain) + ACES Filmic + Micro-Sharpen + Chromatic Pulse
  CinematicColorGradeShader: {
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uIndoorMix: GLOBAL_LIGHT_UNIFORMS.uIndoorMix,
      uGradeLift: GLOBAL_LIGHT_UNIFORMS.uGradeLift,
      uGradeGamma: GLOBAL_LIGHT_UNIFORMS.uGradeGamma,
      uGradeGain: GLOBAL_LIGHT_UNIFORMS.uGradeGain,
      uDangerFlash: GLOBAL_LIGHT_UNIFORMS.uDangerFlash,
      uChromaPulse: { value: 0.0 },
      uSlowMoMix: { value: 0.0 },
      uTime: GLOBAL_LIGHT_UNIFORMS.uTime
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform float uIndoorMix;
      uniform vec3 uGradeLift;
      uniform vec3 uGradeGamma;
      uniform vec3 uGradeGain;
      uniform float uDangerFlash;
      uniform float uChromaPulse;
      uniform float uSlowMoMix;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(1.0));
        vec2 centerVec = vUv - 0.5;
        float dist = length(centerVec);

        // Clean subtle radial chromatic aberration (never blurs houses/grass)
        float ca = (0.00015 + min(uChromaPulse, 0.3) * 0.0015) * dist;
        vec2 dir = dist > 0.0001 ? centerVec / dist : vec2(0.0);
        float r = texture2D(tDiffuse, vUv + dir * ca).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - dir * ca).b;
        vec3 col = vec3(r, g, b);

        // Subtle Unsharp Mask for crisp comic ink edges & texture detail
        vec3 blur = (
          texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb +
          texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb +
          texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb
        ) * 0.25;
        col += (col - blur) * 0.22;

        // 3-Way Color Grading (Lift / Gamma / Gain per biome)
        col = max(col, vec3(0.0));
        col = col * uGradeGain + uGradeLift * (1.0 - smoothstep(0.0, 0.65, dot(col, vec3(0.333))));
        col = pow(max(col, vec3(0.0001)), 1.0 / max(uGradeGamma, vec3(0.5)));

        // Single-Pass ACES Filmic Tone Mapping (Narkowicz)
        col *= mix(1.06, 0.96, uIndoorMix);
        col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
        col = pow(col, vec3(0.97));

        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        float sat = mix(1.26, 0.45, uSlowMoMix);
        col = mix(vec3(luma), col, sat);

        // Subtle danger red edge pulse on unblockable attacks
        if (uDangerFlash > 0.001) {
          float edgeMask = smoothstep(0.34, 0.72, dist);
          col = mix(col, vec3(0.95, 0.12, 0.20), edgeMask * uDangerFlash * 0.48);
        }

        // Subtle cinematic vignette + micro film grain
        float vig = 1.0 - smoothstep(0.52, 0.96, dist) * (0.24 + uSlowMoMix * 0.24);
        col *= vig;

        float grain = (fract(sin(dot(vUv * uResolution + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
        col += grain;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `
  }
};
