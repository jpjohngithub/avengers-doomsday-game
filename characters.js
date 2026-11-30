// ============================================================================
// AVENGERS: DOOMSDAY — CARTOON LOW-POLY PROFESSIONAL HEROES, UV TEXTURES & RIG
// ============================================================================

class ClothSim {
  constructor(opts = {}) {
    this.cols = opts.cols || 7;
    this.rows = opts.rows || 9;
    this.widthTop = opts.widthTop || 0.78;
    this.widthBot = opts.widthBot || 1.48;
    this.length = opts.length || 1.72;
    this.gravity = opts.gravity !== undefined ? opts.gravity : -21.0;
    this.damping = opts.damping !== undefined ? opts.damping : 0.945;
    this.windStrength = opts.windStrength !== undefined ? opts.windStrength : 1.0;

    this.detached = false;
    this.detachedCenter = new THREE.Vector3();

    this.points = [];
    this.prevPoints = [];
    this.pinned = new Uint8Array(this.cols * this.rows);
    this.constraints = [];

    for (let r = 0; r < this.rows; r++) {
      const ty = r / (this.rows - 1);
      const rowW = this.widthTop + (this.widthBot - this.widthTop) * Math.pow(ty, 0.85);
      for (let c = 0; c < this.cols; c++) {
        const tx = c / (this.cols - 1) - 0.5;
        const p = new THREE.Vector3(tx * rowW, -ty * this.length, -0.18 - ty * 0.14);
        this.points.push(p);
        this.prevPoints.push(p.clone());
        this.pinned[r * this.cols + c] = r === 0 ? 1 : 0;
      }
    }

    const addConstraint = (a, b, stiffness = 1.0) => {
      const rest = this.points[a].distanceTo(this.points[b]);
      this.constraints.push({ a, b, rest, stiffness });
    };

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const idx = r * this.cols + c;
        if (c < this.cols - 1) addConstraint(idx, idx + 1, 0.98);
        if (r < this.rows - 1) addConstraint(idx, idx + this.cols, 1.0);
        if (c < this.cols - 1 && r < this.rows - 1) {
          addConstraint(idx, idx + this.cols + 1, 0.72);
          addConstraint(idx + 1, idx + this.cols, 0.72);
        }
        if (r < this.rows - 2) {
          addConstraint(idx, idx + this.cols * 2, 0.45);
        }
      }
    }

    this.geometry = new THREE.BufferGeometry();
    const vertCount = this.cols * this.rows;
    this.positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = r * this.cols + c;
        uvs[i * 2] = c / (this.cols - 1);
        uvs[i * 2 + 1] = 1.0 - r / (this.rows - 1);
      }
    }
    for (let r = 0; r < this.rows - 1; r++) {
      for (let c = 0; c < this.cols - 1; c++) {
        const a = r * this.cols + c;
        const b = a + 1;
        const d = a + this.cols;
        const e = d + 1;
        indices.push(a, d, b);
        indices.push(b, d, e);
      }
    }

    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(indices);

    this.material = opts.material || new THREE.MeshStandardMaterial({
      color: opts.color || 0x064e3b,
      roughness: 0.62,
      metalness: 0.14,
      side: THREE.DoubleSide
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;

    this._tmpDiff = new THREE.Vector3();
    this._tmpAnchor = new THREE.Vector3();
    this._tmpBack = new THREE.Vector3(0, 0, -1);
    this._initializedWorld = false;
  }

  update(delta, time, leftWorld, rightWorld, backDir, bodyCenter, bodyRadius = 0.45, groundY = 0) {
    const dt = Math.min(Math.max(delta || 0.016, 0.001), 0.033);
    const t = typeof time === 'number' ? time : 0;

    if (time && typeof time === 'object' && typeof time.elements !== 'undefined') {
      const mat = time;
      for (let c = 0; c < this.cols; c++) {
        const tx = c / (this.cols - 1) - 0.5;
        this._tmpAnchor.set(tx * this.widthTop, 0, -0.16).applyMatrix4(mat);
        this.points[c].copy(this._tmpAnchor);
        this.prevPoints[c].copy(this._tmpAnchor);
      }
      const posAttr = this.geometry.attributes.position;
      for (let i = 0; i < this.points.length; i++) {
        posAttr.setXYZ(i, this.points[i].x, this.points[i].y, this.points[i].z);
      }
      posAttr.needsUpdate = true;
      this.geometry.computeVertexNormals();
      return;
    }

    const back = backDir && backDir.isVector3 ? backDir : this._tmpBack;

    if (this.detached) {
      const center = this.detachedCenter || this._tmpAnchor;
      for (let c = 0; c < this.cols; c++) {
        const ang = (c / (this.cols - 1) - 0.5) * Math.PI * 1.4 + t * 5.0;
        const p = this.points[c];
        p.set(
          center.x + Math.cos(ang) * 0.52,
          center.y + 0.35 + Math.sin(t * 7 + c) * 0.12,
          center.z + Math.sin(ang) * 0.52
        );
        this.prevPoints[c].copy(p);
      }
    } else if (leftWorld && rightWorld && leftWorld.isVector3 && rightWorld.isVector3) {
      if (!this._initializedWorld || this.points[0].distanceToSquared(leftWorld) > 140) {
        this._initializedWorld = true;
        for (let r = 0; r < this.rows; r++) {
          const ty = r / (this.rows - 1);
          for (let c = 0; c < this.cols; c++) {
            const u = c / (this.cols - 1);
            const p = this.points[r * this.cols + c];
            p.lerpVectors(leftWorld, rightWorld, u);
            p.y -= ty * this.length;
            p.addScaledVector(back, 0.14 + ty * 0.24);
            this.prevPoints[r * this.cols + c].copy(p);
          }
        }
      } else {
        for (let c = 0; c < this.cols; c++) {
          const u = c / (this.cols - 1);
          this.points[c].lerpVectors(leftWorld, rightWorld, u);
          this.prevPoints[c].copy(this.points[c]);
        }
      }
    }

    const dt2 = dt * dt;
    const windX = Math.sin(t * 2.4) * 4.5 * this.windStrength;
    const windZ = Math.cos(t * 1.9) * 3.5 * this.windStrength;

    for (let i = this.cols; i < this.points.length; i++) {
      if (this.pinned[i]) continue;
      const p = this.points[i];
      const prev = this.prevPoints[i];
      const vx = (p.x - prev.x) * this.damping;
      const vy = (p.y - prev.y) * this.damping;
      const vz = (p.z - prev.z) * this.damping;
      prev.copy(p);

      const flutter = Math.sin(t * 6.5 + i * 0.6) * 2.8 * this.windStrength;
      p.x += vx + (windX + back.x * 5.2 + flutter * 0.25) * dt2;
      p.y += vy + (this.detached ? -4.0 : this.gravity) * dt2;
      p.z += vz + (windZ + back.z * 5.2 + flutter * 0.25) * dt2;
    }

    const minY = (typeof groundY === 'number' ? groundY : 0) + 0.05;
    for (let iter = 0; iter < 3; iter++) {
      for (let k = 0; k < this.constraints.length; k++) {
        const ct = this.constraints[k];
        const pa = this.points[ct.a];
        const pb = this.points[ct.b];
        this._tmpDiff.subVectors(pb, pa);
        const dist = this._tmpDiff.length();
        if (dist < 0.0001) continue;
        const diff = ((dist - ct.rest) / dist) * ct.stiffness;
        const pinA = this.pinned[ct.a];
        const pinB = this.pinned[ct.b];
        if (pinA && pinB) continue;
        if (pinA) {
          pb.addScaledVector(this._tmpDiff, -diff);
        } else if (pinB) {
          pa.addScaledVector(this._tmpDiff, diff);
        } else {
          pa.addScaledVector(this._tmpDiff, diff * 0.5);
          pb.addScaledVector(this._tmpDiff, -diff * 0.5);
        }
      }

      if (!this.detached && bodyCenter && bodyCenter.isVector3) {
        for (let i = this.cols; i < this.points.length; i++) {
          const p = this.points[i];
          const dx = p.x - bodyCenter.x;
          const dz = p.z - bodyCenter.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bodyRadius * bodyRadius && p.y > bodyCenter.y - 1.1 && p.y < bodyCenter.y + 0.65) {
            const d = Math.sqrt(dSq) || 0.001;
            const push = (bodyRadius - d) / d;
            p.x += dx * push;
            p.z += dz * push;
          }
          if (p.y < minY) p.y = minY;
        }
      }
    }

    const posAttr = this.geometry.attributes.position;
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      posAttr.setXYZ(i, p.x, p.y, p.z);
    }
    posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

// ============================================================================
// CLEAN CARTOON LOW-POLY GEOMETRY BUILDER (CENTERED FRONT UV AT U=0.5, +Z)
// ============================================================================
class SculptGeo {
  static cartoonLoft(profiles, radialSegs = 22) {
    const geo = new THREE.BufferGeometry();
    const rings = profiles.length;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let r = 0; r < rings; r++) {
      const p = profiles[r];
      const y = p.y;
      const rx = p.rx || 0.25;
      const rz = p.rz || rx;
      const ox = p.ox || 0;
      const oz = p.oz || 0;
      const frontFlat = p.frontFlat || 0;
      const backFlat = p.backFlat || 0;
      const v = rings > 1 ? r / (rings - 1) : 0;

      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        // Map u=0.5 directly to +Z (front face), u=0 and u=1 to -Z (back seam)
        const theta = (u - 0.5) * Math.PI * 2 + Math.PI * 0.5;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        let localRx = rx;
        let localRz = rz;
        if (p.latV && Math.abs(cosT) > 0.35 && sinT < 0.35) {
          localRx += p.latV * Math.pow(Math.abs(cosT), 1.4);
        }
        if (p.pecShelf && sinT > 0.20) {
          localRz += p.pecShelf * Math.pow(sinT, 1.3);
        }
        if (p.gluteCurve && sinT < -0.18) {
          localRz += p.gluteCurve * Math.pow(-sinT, 1.4);
        }
        if (p.calfCurve && sinT < -0.15) {
          localRz += p.calfCurve * Math.pow(-sinT, 1.3);
        }
        if (p.jawChisel && sinT > 0.12) {
          localRx *= (1.0 - p.jawChisel * 0.42 * sinT);
          localRz += p.jawChisel * 0.045 * Math.pow(sinT, 2.2);
        }
        if (p.browRidge && sinT > 0.50) {
          localRz += p.browRidge * Math.pow((sinT - 0.50) * 2.0, 1.5);
        }

        let x = ox + cosT * localRx;
        let z = sinT * localRz;
        if (frontFlat && z > 0) z *= (1 - frontFlat);
        if (backFlat && z < 0) z *= (1 - backFlat);
        if (p.chestCrease && sinT > 0.35) {
          z -= p.chestCrease * Math.exp(-Math.pow(cosT * 3.8, 2));
        }
        positions.push(x, y, oz + z);
        uvs.push(1 - u, v);
      }
    }

    const cols = radialSegs + 1;
    for (let r = 0; r < rings - 1; r++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = r * cols + s;
        const b = a + 1;
        const c = (r + 1) * cols + s;
        const d = c + 1;
        const dy = profiles[r + 1].y - profiles[r].y;
        if (dy >= 0) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  static heroHead(scale = 1.0, opts = {}) {
    const chiseled = opts.chiseled !== undefined ? opts.chiseled : 1.0;
    return this.cartoonLoft([
      { y: -0.185 * scale, rx: 0.088 * scale, rz: 0.105 * scale, oz: 0.032 * scale, jawChisel: 0.28 * chiseled, frontFlat: 0.10 },
      { y: -0.115 * scale, rx: 0.132 * scale, rz: 0.148 * scale, oz: 0.020 * scale, jawChisel: 0.20 * chiseled, frontFlat: 0.12 },
      { y: -0.025 * scale, rx: 0.158 * scale, rz: 0.172 * scale, oz: 0.008 * scale, jawChisel: 0.08 * chiseled, frontFlat: 0.10 },
      { y: 0.055 * scale,  rx: 0.172 * scale, rz: 0.184 * scale, oz: 0.002 * scale, browRidge: 0.016 * chiseled, frontFlat: 0.08 },
      { y: 0.135 * scale,  rx: 0.176 * scale, rz: 0.188 * scale, oz: -0.006 * scale, frontFlat: 0.06 },
      { y: 0.215 * scale,  rx: 0.148 * scale, rz: 0.162 * scale, oz: -0.014 * scale },
      { y: 0.265 * scale,  rx: 0.072 * scale, rz: 0.084 * scale, oz: -0.016 * scale }
    ], 22);
  }

  static muscleLimb(len, rTop, rMid, rBot, opts = {}) {
    const isLeg = !!opts.isLeg;
    const isUpper = !!opts.isUpper;
    if (isUpper && !isLeg) {
      return this.cartoonLoft([
        { y: 0.045,        rx: rTop * 0.90, rz: rTop * 0.88 },
        { y: -len * 0.16,  rx: rTop * 1.15, rz: rTop * 1.08, pecShelf: 0.008 },
        { y: -len * 0.48,  rx: rTop * 1.02, rz: rTop * 1.06, pecShelf: 0.014 },
        { y: -len * 0.78,  rx: rMid * 0.98, rz: rMid * 0.96 },
        { y: -len,         rx: rMid * 0.90, rz: rMid * 0.88 }
      ], 16);
    }
    if (!isUpper && !isLeg) {
      const flare = opts.gauntlet ? 1.18 : 1.0;
      return this.cartoonLoft([
        { y: 0.025,        rx: rMid * 0.94, rz: rMid * 0.92 },
        { y: -len * 0.28,  rx: rMid * 1.10, rz: rMid * 1.08, pecShelf: 0.008 },
        { y: -len * 0.68,  rx: rBot * 1.04 * flare, rz: rBot * 1.02 * flare },
        { y: -len,         rx: rBot * 0.95 * flare, rz: rBot * 0.90 * flare }
      ], 16);
    }
    if (isUpper && isLeg) {
      return this.cartoonLoft([
        { y: 0.055,        rx: rTop * 0.96, rz: rTop * 0.98, gluteCurve: 0.02 },
        { y: -len * 0.30,  rx: rTop * 1.10, rz: rTop * 1.14, pecShelf: 0.016, ox: 0, oz: 0.008 },
        { y: -len * 0.68,  rx: rMid * 1.04, rz: rMid * 1.05, pecShelf: 0.010 },
        { y: -len,         rx: rMid * 0.92, rz: rMid * 0.94 }
      ], 16);
    }
    return this.cartoonLoft([
      { y: 0.025,        rx: rMid * 0.95, rz: rMid * 0.96 },
      { y: -len * 0.28,  rx: rMid * 1.06, rz: rMid * 1.05, calfCurve: 0.026 },
      { y: -len * 0.68,  rx: rBot * 1.08, rz: rBot * 1.06, calfCurve: 0.012 },
      { y: -len,         rx: rBot * 0.98, rz: rBot * 0.98 }
    ], 16);
  }

  static limbSegment(upperLen = 0.4, rTop = 0.12, rBot = 0.08, radialSegs = 12) {
    return this.cartoonLoft([
      { y: 0.0,           rx: rTop, rz: rTop * 0.95 },
      { y: -upperLen * 0.5, rx: (rTop + rBot) * 0.5, rz: (rTop + rBot) * 0.48 },
      { y: -upperLen,     rx: rBot, rz: rBot * 0.95 }
    ], radialSegs);
  }

  static loftProfile(profiles, radialSegs = 16) {
    return this.cartoonLoft(profiles, radialSegs);
  }

  static beveledShape(points, depth = 0.08, bevel = 0.015) {
    const shape = new THREE.Shape();
    if (points.length > 0) {
      shape.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        shape.lineTo(points[i][0], points[i][1]);
      }
      shape.closePath();
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSegments: 2,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }
}

// ============================================================================
// HERO CARTOON VECTOR TEXTURE ATLAS (512x512 CRISP HAND-CRAFTED COSTUMES & FACES)
// ============================================================================
const HeroCartoonTextures = {
  _cache: {},

  _make(key, drawFn) {
    if (this._cache[key]) return this._cache[key];
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (ctx) drawFn(ctx, 512, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    this._cache[key] = tex;
    return tex;
  },

  _drawStar(ctx, cx, cy, spikes, outerR, innerR, fill, stroke) {
    let rot = Math.PI / 2 * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 4; ctx.stroke(); }
  },

  _drawCartoonFace(ctx, opts) {
    const skin = opts.skin || '#eeb48c';
    ctx.fillStyle = skin;
    ctx.fillRect(0, 0, 512, 512);

    // Hair / Cap Top (Note: in Canvas Y=0 is top, and in Three.js CanvasTexture flipY=true -> v=1 is canvas Y=0!)
    if (opts.hair) {
      ctx.fillStyle = opts.hair;
      ctx.fillRect(0, 0, 512, 185);
      ctx.fillRect(0, 0, 130, 410);
      ctx.fillRect(382, 0, 130, 410);
      ctx.beginPath();
      ctx.moveTo(155, 185);
      ctx.quadraticCurveTo(256, 130, 357, 185);
      ctx.lineTo(357, 145);
      ctx.lineTo(155, 145);
      ctx.closePath();
      ctx.fill();
    }
    if (opts.helmetColor) {
      ctx.fillStyle = opts.helmetColor;
      ctx.fillRect(0, 0, 512, 315);
      ctx.fillRect(0, 290, 175, 222);
      ctx.fillRect(337, 290, 175, 222);
    }
    if (opts.whiteTemples) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(140, 165, 28, 120);
      ctx.fillRect(344, 165, 28, 120);
    }

    // Brow & Cartoon Eyes (cx = 256, centered eyes at 256 +/- 27, y ~ 258)
    const eyeY = 258;
    const eyeCol = opts.eyeColor || '#1e293b';
    [-1, 1].forEach(s => {
      const ex = 256 + s * 27;
      // Eyebrow
      ctx.strokeStyle = opts.browColor || '#1e1b18';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - s * 15, eyeY - 22);
      ctx.lineTo(ex + s * 15, eyeY - 16);
      ctx.stroke();

      if (opts.glowEyes) {
        ctx.fillStyle = '#090b15';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 16, 10, s * -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyeCol;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 12, 6.5, s * -0.15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Sclera + Iris + Anime Catchlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyeCol;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090b15';
        ctx.beginPath();
        ctx.arc(ex, eyeY, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 2.5, eyeY - 2.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Nose & Beard / Mouth
    ctx.strokeStyle = 'rgba(120, 62, 36, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(256, 272);
    ctx.lineTo(250, 314);
    ctx.lineTo(264, 318);
    ctx.stroke();

    if (opts.beard) {
      ctx.fillStyle = opts.beard;
      ctx.beginPath();
      ctx.moveTo(190, 325);
      ctx.quadraticCurveTo(256, 338, 322, 325);
      ctx.lineTo(312, 435);
      ctx.quadraticCurveTo(256, 465, 200, 435);
      ctx.closePath();
      ctx.fill();
    } else if (opts.goatee) {
      ctx.fillStyle = opts.goatee;
      ctx.fillRect(222, 330, 68, 18);
      ctx.beginPath();
      ctx.moveTo(222, 362);
      ctx.lineTo(290, 362);
      ctx.lineTo(272, 428);
      ctx.lineTo(240, 428);
      ctx.closePath();
      ctx.fill();
    }

    // Expressive Cartoon Mouth
    ctx.strokeStyle = opts.lipColor || '#7c2d12';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(234, 348);
    ctx.quadraticCurveTo(256, 355, 278, 346);
    ctx.stroke();

    if (opts.capA) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 74px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('A', 256, 178);
    }
  },

  getHeadTex(heroId) {
    return this._make('head_' + heroId, (ctx) => {
      if (heroId === 'spider_man') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 0, 512, 512);
        // Clean comic web lines radiating from nose bridge
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 3;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(256, 278);
          ctx.lineTo(256 + Math.cos(ang) * 280, 278 + Math.sin(ang) * 280);
          ctx.stroke();
        }
        [68, 125, 190].forEach(r => {
          ctx.beginPath();
          ctx.arc(256, 278, r, 0, Math.PI * 2);
          ctx.stroke();
        });
        // Iconic Large White Expressive Comic Spider Lenses (centered at 256 +/- 28)
        [-1, 1].forEach(s => {
          ctx.save();
          ctx.translate(256 + s * 28, 246);
          ctx.scale(s, 1);
          ctx.beginPath();
          ctx.moveTo(-16, 16);
          ctx.quadraticCurveTo(-2, -32, 32, -18);
          ctx.quadraticCurveTo(28, 26, -16, 16);
          ctx.closePath();
          ctx.fillStyle = '#0f172a';
          ctx.lineWidth = 10;
          ctx.strokeStyle = '#0f172a';
          ctx.stroke();
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-10, 11);
          ctx.quadraticCurveTo(0, -22, 24, -12);
          ctx.quadraticCurveTo(21, 18, -10, 11);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
      } else if (heroId === 'iron_man') {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, 512, 512);
        // Gold Mark 85 Faceplate
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(185, 130);
        ctx.lineTo(226, 130);
        ctx.lineTo(236, 175);
        ctx.lineTo(276, 175);
        ctx.lineTo(286, 130);
        ctx.lineTo(327, 130);
        ctx.lineTo(334, 315);
        ctx.lineTo(298, 435);
        ctx.lineTo(214, 435);
        ctx.lineTo(178, 315);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 5;
        ctx.stroke();
        // Cheek & Chin Panel Lines + Centered Cyan Arc Eyes (256 +/- 29)
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(214, 340); ctx.lineTo(298, 340);
        ctx.moveTo(220, 385); ctx.lineTo(292, 385);
        ctx.stroke();
        [-1, 1].forEach(s => {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(256 + s * 29 - 20, 242, 40, 18);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(256 + s * 29 - 16, 246, 32, 10);
        });
      } else if (heroId === 'black_panther') {
        ctx.fillStyle = '#14161f';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(205, 160); ctx.lineTo(256, 210); ctx.lineTo(307, 160);
        ctx.moveTo(192, 320); ctx.lineTo(256, 365); ctx.lineTo(320, 320);
        ctx.stroke();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(222, 140); ctx.lineTo(256, 182); ctx.lineTo(290, 140);
        ctx.stroke();
        [-1, 1].forEach(s => {
          ctx.save();
          ctx.translate(256 + s * 29, 250);
          ctx.rotate(s * -0.18);
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-16, 5); ctx.lineTo(16, -6); ctx.lineTo(10, 9); ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
      } else if (heroId === 'wolverine') {
        this._drawCartoonFace(ctx, {
          skin: '#e7ad85', helmetColor: '#eab308', glowEyes: true, eyeColor: '#f8fafc', browColor: '#0f172a'
        });
        // Iconic Black Mask Cheek Wings
        ctx.fillStyle = '#0f172a';
        [-1, 1].forEach(s => {
          ctx.beginPath();
          ctx.moveTo(256 + s * 16, 246);
          ctx.lineTo(256 + s * 98, 170);
          ctx.lineTo(256 + s * 108, 275);
          ctx.lineTo(256 + s * 36, 292);
          ctx.closePath();
          ctx.fill();
        });
        // Re-draw crisp white Wolverine eyes over black mask flaps (256 +/- 29)
        [-1, 1].forEach(s => {
          ctx.save();
          ctx.translate(256 + s * 29, 252);
          ctx.rotate(s * -0.22);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-16, 4); ctx.lineTo(16, -5); ctx.lineTo(11, 8); ctx.closePath();
          ctx.fill();
          ctx.restore();
        });
      } else if (heroId === 'captain_america') {
        this._drawCartoonFace(ctx, {
          skin: '#eeb48c', helmetColor: '#1d4ed8', eyeColor: '#38bdf8', capA: true, browColor: '#1e293b'
        });
        // Side jaw helmet straps + bottom chin trim (never blocks mouth)
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(184, 300, 18, 185);
        ctx.fillRect(310, 300, 18, 185);
        ctx.fillRect(184, 470, 144, 42);
      } else if (heroId === 'thor') {
        this._drawCartoonFace(ctx, {
          skin: '#f0b892', hair: '#eab308', beard: '#d99b06', eyeColor: '#38bdf8', browColor: '#b45309'
        });
      } else if (heroId === 'doctor_strange') {
        this._drawCartoonFace(ctx, {
          skin: '#ebb28c', hair: '#1c1917', whiteTemples: true, goatee: '#1c1917', eyeColor: '#475569'
        });
      } else if (heroId === 'reed_richards') {
        this._drawCartoonFace(ctx, {
          skin: '#e8ad86', hair: '#292524', whiteTemples: true, goatee: '#292524', eyeColor: '#334155'
        });
      } else if (heroId === 'scarlet_witch') {
        this._drawCartoonFace(ctx, {
          skin: '#f3c2a4', hair: '#6d2e1b', eyeColor: '#f43f5e', browColor: '#4a1d10', lipColor: '#be123c'
        });
      }
    });
  },

  getTorsoTex(heroId) {
    return this._make('torso_' + heroId, (ctx) => {
      if (heroId === 'spider_man') {
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(0, 0, 512, 512);
        // Front Red Chest V-Panel + Back Red Panel
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(148, 0); ctx.lineTo(364, 0);
        ctx.lineTo(318, 420); ctx.lineTo(194, 420);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(0, 0, 88, 390);
        ctx.fillRect(424, 0, 88, 390);
        // Subtle Web Grid
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 3;
        for (let y = 40; y < 440; y += 56) {
          ctx.beginPath(); ctx.moveTo(155, y); ctx.quadraticCurveTo(256, y + 18, 357, y); ctx.stroke();
        }
        // Iron Spider Gold Chest Piping + Gold Spider Emblem
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(148, 0); ctx.lineTo(194, 420);
        ctx.moveTo(364, 0); ctx.lineTo(318, 420);
        ctx.stroke();
        // Stylized Gold Spider Centerpiece
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.ellipse(256, 175, 22, 34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 8;
        [-1, 1].forEach(s => {
          [[-62, -75], [-84, -18], [-82, 48], [-58, 102]].forEach(([dx, dy]) => {
            ctx.beginPath();
            ctx.moveTo(256 + s * 16, 175 + dy * 0.25);
            ctx.lineTo(256 + s * Math.abs(dx) * 0.55, 175 + dy * 0.6);
            ctx.lineTo(256 + s * Math.abs(dx), 175 + dy);
            ctx.stroke();
          });
        });
        // Cartoon Muscle Contour Lines (clean ink, zero geometry bumps)
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(185, 215); ctx.quadraticCurveTo(256, 230, 327, 215);
        ctx.stroke();
      } else if (heroId === 'iron_man') {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 0, 512, 512);
        // Gold Mark 85 Armor Trim & Abdominal Ribbed Plates
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(180, 260, 152, 165);
        ctx.beginPath();
        ctx.moveTo(150, 12); ctx.lineTo(215, 85); ctx.lineTo(185, 120); ctx.lineTo(135, 50); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(362, 12); ctx.lineTo(297, 85); ctx.lineTo(327, 120); ctx.lineTo(377, 50); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 5;
        ctx.strokeRect(180, 260, 152, 165);
        for (let y = 305; y < 420; y += 38) {
          ctx.beginPath(); ctx.moveTo(185, y); ctx.lineTo(327, y); ctx.stroke();
        }
        // Central Arc Reactor
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.arc(256, 165, 42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(256, 165, 29, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(256, 165, 14, 0, Math.PI * 2); ctx.fill();
      } else if (heroId === 'captain_america') {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, 0, 512, 512);
        // Red & White Abdominal Stripes
        const stripeW = 32;
        [-2, -1, 0, 1, 2].forEach(i => {
          ctx.fillStyle = (Math.abs(i) % 2 === 0) ? '#dc2626' : '#f8fafc';
          ctx.fillRect(256 + i * stripeW - stripeW * 0.5, 290, stripeW, 195);
        });
        // Tactical Shoulder Straps + Crisp White Chest Star
        ctx.fillStyle = '#78350f';
        ctx.fillRect(175, 0, 24, 155);
        ctx.fillRect(313, 0, 24, 155);
        this._drawStar(ctx, 256, 168, 5, 62, 25, '#f8fafc', '#0f172a');
      } else if (heroId === 'thor') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.strokeRect(170, 50, 172, 290);
        // 6 Asgardian Silver Armor Discs
        [-58, 58].forEach(dx => {
          [110, 200, 290].forEach(dy => {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.arc(256 + dx, dy, 30, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5; ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath(); ctx.arc(256 + dx, dy, 10, 0, Math.PI * 2); ctx.fill();
          });
        });
      } else if (heroId === 'doctor_strange') {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, 0, 512, 512);
        // Overlapping Mystic Robe Folds + Crimson Waist Sash
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(170, 20); ctx.lineTo(310, 320);
        ctx.moveTo(342, 20); ctx.lineTo(256, 200);
        ctx.stroke();
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 355, 512, 95);
      } else if (heroId === 'reed_richards') {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(0, 0, 512, 512);
        // Dark Navy Side Panels + White Collar Band + Crisp "4" Chest Emblem
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(105, 0, 62, 512);
        ctx.fillRect(345, 0, 62, 512);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 512, 46);
        ctx.beginPath(); ctx.arc(256, 170, 58, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 6; ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 84px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('4', 256, 200);
      } else if (heroId === 'black_panther') {
        ctx.fillStyle = '#14161f';
        ctx.fillRect(0, 0, 512, 512);
        // Wakanda Geometric Weave & Glowing Kinetic Purple Lines
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        for (let y = 40; y < 480; y += 44) {
          ctx.beginPath(); ctx.moveTo(150, y); ctx.lineTo(256, y + 32); ctx.lineTo(362, y); ctx.stroke();
        }
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(175, 115); ctx.lineTo(256, 195); ctx.lineTo(337, 115);
        ctx.moveTo(195, 240); ctx.lineTo(256, 305); ctx.lineTo(317, 240);
        ctx.stroke();
      } else if (heroId === 'wolverine') {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(150, 0, 212, 85);
        // Classic Black Tiger Stripes on Sides
        ctx.fillStyle = '#0f172a';
        [-1, 1].forEach(s => {
          [165, 245, 325].forEach(y => {
            ctx.beginPath();
            ctx.moveTo(256 + s * 135, y - 22);
            ctx.lineTo(256 + s * 52, y + 8);
            ctx.lineTo(256 + s * 135, y + 26);
            ctx.closePath();
            ctx.fill();
          });
        });
      } else if (heroId === 'scarlet_witch') {
        ctx.fillStyle = '#9f1239';
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#4c0519';
        ctx.fillRect(0, 250, 175, 262);
        ctx.fillRect(337, 250, 175, 262);
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(185, 95); ctx.lineTo(256, 175); ctx.lineTo(327, 95);
        ctx.moveTo(205, 195); ctx.lineTo(256, 315); ctx.lineTo(307, 195);
        ctx.stroke();
      }
    });
  },

  getDoomFaceTex() {
    return this._make('doom_face', (ctx) => {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (let i = 0; i < 512; i += 4) ctx.fillRect(0, i, 512, 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(125, 35, 262, 130);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.strokeRect(125, 35, 262, 130);
      ctx.beginPath(); ctx.moveTo(256, 35); ctx.lineTo(256, 165); ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      [145, 185, 225, 287, 327, 367].forEach(rx => {
        ctx.beginPath(); ctx.arc(rx, 50, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(rx, 150, 4.5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#070a12';
      ctx.beginPath();
      ctx.moveTo(165, 205); ctx.lineTo(240, 225); ctx.lineTo(235, 260); ctx.lineTo(160, 240); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(347, 205); ctx.lineTo(272, 225); ctx.lineTo(277, 260); ctx.lineTo(352, 240); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.fillRect(178, 222, 50, 12);
      ctx.fillRect(284, 222, 50, 12);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(256, 175); ctx.lineTo(240, 295); ctx.lineTo(272, 295); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(180, 330, 152, 92);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.strokeRect(180, 330, 152, 92);
      ctx.fillStyle = '#cbd5e1';
      for (let x = 194; x < 326; x += 15) ctx.fillRect(x, 338, 7, 76);
      ctx.fillStyle = '#475569';
      ctx.fillRect(200, 432, 112, 48);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.strokeRect(200, 432, 112, 48);
    });
  },

  getDoomTorsoTex() {
    return this._make('doom_torso', (ctx) => {
      ctx.fillStyle = '#022c22';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(6, 78, 59, 0.45)';
      for (let i = 0; i < 512; i += 6) {
        ctx.fillRect(0, i, 512, 3);
        ctx.fillRect(i, 0, 3, 512);
      }
      const cols = 4, rows = 5, startX = 94, startY = 38, plateW = 76, plateH = 58, gapX = 8, gapY = 8;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = startX + c * (plateW + gapX);
          const py = startY + r * (plateH + gapY);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py, plateW, plateH);
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 3;
          ctx.strokeRect(px, py, plateW, plateH);
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.4)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 3, py + 3, plateW - 6, plateH - 6);
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.arc(px + 8, py + 8, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + plateW - 8, py + 8, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + 8, py + plateH - 8, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + plateW - 8, py + plateH - 8, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      ctx.strokeRect(86, 30, (plateW + gapX) * cols + 8, (plateH + gapY) * rows + 8);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.strokeRect(82, 26, (plateW + gapX) * cols + 16, (plateH + gapY) * rows + 16);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 420, 512, 92);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, 432, 512, 68);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(206, 428, 100, 76);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 4;
      ctx.strokeRect(206, 428, 100, 76);
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(228, 444, 56, 44);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.strokeRect(228, 444, 56, 44);
    });
  },

  getDoomFabricTex() {
    return this._make('doom_fabric', (ctx) => {
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(2, 44, 34, 0.45)';
      for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 512, 2);
      ctx.fillStyle = 'rgba(5, 150, 105, 0.18)';
      for (let x = 0; x < 512; x += 4) ctx.fillRect(x, 0, 2, 512);
    });
  },

  getDoomSunMedallionTex() {
    return this._make('doom_medallion_sun', (ctx) => {
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(256, 256, 250, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath(); ctx.arc(256, 256, 230, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(256, 256, 215, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(256 + Math.cos(ang) * 238, 256 + Math.sin(ang) * 238, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(256, 256, 175, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(256, 256);
        ctx.lineTo(256 + Math.cos(ang - Math.PI / 16) * 70, 256 + Math.sin(ang - Math.PI / 16) * 70);
        ctx.lineTo(256 + Math.cos(ang) * 155, 256 + Math.sin(ang) * 155);
        ctx.lineTo(256 + Math.cos(ang + Math.PI / 16) * 70, 256 + Math.sin(ang + Math.PI / 16) * 70);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(256, 256, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(256, 256, 14, 0, Math.PI * 2); ctx.fill();
    });
  },

  getDoomCrossMedallionTex() {
    return this._make('doom_medallion_cross', (ctx) => {
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(256, 256, 250, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath(); ctx.arc(256, 256, 230, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(256, 256, 215, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(256 + Math.cos(ang) * 238, 256 + Math.sin(ang) * 238, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(256, 256, 175, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      ctx.fillRect(236, 105, 40, 302);
      ctx.strokeRect(236, 105, 40, 302);
      ctx.fillRect(105, 236, 302, 40);
      ctx.strokeRect(105, 236, 302, 40);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(222, 222, 68, 68);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.strokeRect(222, 222, 68, 68);
      ctx.fillStyle = '#cbd5e1';
      [[175, 175], [337, 175], [175, 337], [337, 337]].forEach(([cx, cy]) => {
        ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
      });
    });
  },

  getDoomTitaniumTex() {
    return this._make('doom_titanium', (ctx) => {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
      for (let y = 0; y < 512; y += 3) ctx.fillRect(0, y, 512, 1.5);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 16, 480, 480);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, 464, 464);
    });
  }
};

// ============================================================================
// CANONICAL AVENGERS: DOOMSDAY HERO METADATA (ALL 9 HEROES COMPLETE)
// ============================================================================
const HEROES_DATA = window.HEROES_DATA = {
  reed_richards: {
    id: 'reed_richards',
    name: 'Senhor Fantástico',
    subtitle: 'REED RICHARDS // QUARTETO FANTÁSTICO',
    actor: 'Pedro Pascal • Quarteto Fantástico',
    role: 'Líder do Quarteto Fantástico',
    classTag: 'ELÁSTICO',
    resourceName: 'ELASTICIDADE',
    color: '#38bdf8',
    colorHex: 0x38bdf8,
    accentHex: 0xf8fafc,
    glowColor: 'rgba(56, 189, 248, 0.45)',
    avatarEmoji: '4',
    portraitBg: 'url("the-avengers-doomsday-official-cast-whats-your-thoughts-v0-dwj8ejbzc6re1.webp")',
    portraitPos: '80% 18%',
    health: 580,
    speed: 19,
    attackType: 'elastic',
    primaryName: 'Punho-Martelo Elástico',
    primaryDesc: 'Estica os braços em socos longos e infla punhos gigantes (2.6x) no 3º golpe.',
    uniqueKey: 'M2 / E',
    uniqueName: 'Estilingue & Agarrão Elástico',
    uniqueDesc: 'Prende os dois braços à frente e lança o corpo como projétil esmagando inimigos.',
    skillName: 'Ciclone Giroscópico (1.8s)',
    skillDesc: 'Gira com braços esticados puxando inimigos, aplicando hits contínuos e refletindo tiros.',
    ultName: 'Singularidade da Zona Negativa',
    ultDesc: 'Portal gravitacional suga toda a arena por 2s antes de implodir em dano subatômico.',
    stats: { atk: 92, def: 88, spd: 85 }
  },
  spider_man: {
    id: 'spider_man',
    name: 'Homem-Aranha',
    subtitle: 'PETER PARKER // ARANHA DE FERRO',
    actor: 'Tom Holland • Peter Parker',
    role: 'Aranha de Ferro',
    classTag: 'ACROBATA',
    resourceName: 'FLUIDO DE TEIA',
    color: '#ef4444',
    colorHex: 0xef4444,
    accentHex: 0xfacc15,
    glowColor: 'rgba(239, 68, 68, 0.45)',
    avatarEmoji: '🕷️',
    portraitBg: 'url("the-avengers-doomsday-official-cast-whats-your-thoughts-v0-dwj8ejbzc6re1.webp")',
    portraitPos: '62% 92%',
    health: 540,
    speed: 24,
    attackType: 'web',
    primaryName: 'Combo Aranha & Lâminas Waldoes',
    primaryDesc: 'Cortes ágeis + chute giratório; o 3º hit puxa alvos com teia e crava as 4 Waldoes.',
    uniqueKey: 'M2 / E',
    uniqueName: 'Web Zip (M2) / Web Swing (E)',
    uniqueDesc: 'E balança em pêndulo 3D; M2 dispara fio de teia puxando-se em voadora de impacto.',
    skillName: 'Prisão de Teia & Blitz Waldoes',
    skillDesc: 'Prende inimigos em rede de teias no solo (3.5s) seguido de 5 cortes relâmpagos.',
    ultName: 'Maximum Spider (Tempestade Sônica)',
    ultDesc: '8 avanços supersônicos entre todos os inimigos da área culminando em choque sísmico.',
    stats: { atk: 91, def: 80, spd: 100 }
  },
  thor: {
    id: 'thor',
    name: 'Thor Odinson',
    subtitle: 'FILHO DE ODIN // DEUS DO TROVÃO',
    actor: 'Chris Hemsworth • Deus do Trovão',
    role: 'Filho de Odin',
    classTag: 'TROVÃO',
    resourceName: 'FORÇA DE ODIN',
    color: '#06b6d4',
    colorHex: 0x06b6d4,
    accentHex: 0xfef08a,
    glowColor: 'rgba(6, 182, 212, 0.45)',
    avatarEmoji: '⚡',
    portraitBg: 'url("the-avengers-doomsday-official-cast-whats-your-thoughts-v0-dwj8ejbzc6re1.webp")',
    portraitPos: '20% 18%',
    health: 720,
    speed: 18,
    attackType: 'lightning',
    primaryName: 'Combo Mjolnir & Raio em Cadeia',
    primaryDesc: 'Marteladas elétricas cujo choque salta em relâmpagos ramificados entre até 3 alvos.',
    uniqueKey: 'M2 / E',
    uniqueName: 'Arremesso Mjolnir & Voo Tempestade',
    uniqueDesc: 'M2 arremessa o martelo perfurando alvos ida/volta com raios; E ativa Voo do Trovão.',
    skillName: 'Ira do Trovão (Thunderclap)',
    skillDesc: 'Salta e esmaga o chão invocando 6 pilares de relâmpagos ramificados ao redor.',
    ultName: 'Tempestade da Bifrost + Stormbreaker',
    ultDesc: 'Levita na coluna da Bifrost com Stormbreaker e Mjolnir orbitando e chuva de raios.',
    stats: { atk: 99, def: 95, spd: 76 }
  },
  doctor_strange: {
    id: 'doctor_strange',
    name: 'Doutor Estranho',
    subtitle: 'STEPHEN STRANGE // MAGO SUPREMO',
    actor: 'Benedict Cumberbatch • Stephen Strange',
    role: 'Mestre das Artes Místicas',
    classTag: 'ARCANA',
    resourceName: 'ENERGIA MÍSTICA',
    color: '#f59e0b',
    colorHex: 0xf59e0b,
    accentHex: 0x22c55e,
    glowColor: 'rgba(245, 158, 11, 0.45)',
    avatarEmoji: '🔮',
    portraitBg: 'url("the-avengers-doomsday-official-cast-whats-your-thoughts-v0-dwj8ejbzc6re1.webp")',
    portraitPos: '38% 92%',
    health: 560,
    speed: 19,
    attackType: 'magic',
    primaryName: 'Chicote & Leque de Mandalas',
    primaryDesc: 'Arcos solares e discos arcanos que disparam em leque triplo no 3º golpe.',
    uniqueKey: 'M2 / E',
    uniqueName: 'Capa Viva & Voo Astral',
    uniqueDesc: 'M2 envia a Capa para prender alvos enquanto ataca; E alterna Voo Astral.',
    skillName: 'Faixas de Cyttorak & Escudo Serafim',
    skillDesc: 'Vórtice carmesim que puxa inimigos e ativa escudo refletor de projéteis (3x dano).',
    ultName: 'Olho de Agamotto: Parada Temporal',
    ultDesc: 'Congela o tempo por 4.5s e invoca 3 Clones Astrais disparando feixes FBM sincronizados.',
    stats: { atk: 95, def: 84, spd: 80 }
  },
  black_panther: {
    id: 'black_panther',
    name: 'Pantera Negra',
    subtitle: 'T\'CHALLA // PROTETOR DE WAKANDA',
    actor: 'Realeza de Wakanda • Vibranium',
    role: 'Protetor de Wakanda',
    classTag: 'VIBRANIUM',
    resourceName: 'CARGA DE VIBRANIUM',
    color: '#a855f7',
    colorHex: 0xa855f7,
    accentHex: 0xe879f9,
    glowColor: 'rgba(168, 85, 247, 0.45)',
    avatarEmoji: '🐾',
    portraitBg: 'url("qkyii3egmbme1.jpeg")',
    portraitPos: '94% 88%',
    health: 630,
    speed: 22.5,
    attackType: 'claw',
    primaryName: 'Garras Relâmpago de Wakanda',
    primaryDesc: 'Cortes ultrarrápidos com rastros violeta carregando Energia Cinética no traje.',
    uniqueKey: 'M2 / E',
    uniqueName: 'Bote Predador (Reset por Marca)',
    uniqueDesc: 'Atravessa inimigos aplicando Marca de Bast; acertar alvo marcado reseta o M2 na hora!',
    skillName: 'Explosão Cinética & Lanças',
    skillDesc: 'Descarrega a carga do traje em explosão esférica e dispara 5 lanças perfurantes.',
    ultName: 'Avatar da Deusa Bast',
    ultDesc: 'Invoca Pantera Espiritual gigante que avança marcando todos os alvos e resetando M2.',
    stats: { atk: 94, def: 90, spd: 96 }
  }
};

// ============================================================================
// CHARACTER BUILDER — CLEAN PROFESSIONAL CARTOON LOW-POLY HEROES & BOSSES
// ============================================================================
class CharacterBuilder {
  static createContactShadow(radius = 1.0) {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(0,0,0,0.52)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.025;
    mesh.renderOrder = -1;
    return mesh;
  }

  static stylized(color, opts = {}) {
    if (typeof CustomShaders !== 'undefined' && CustomShaders.createStylizedMaterial) {
      return CustomShaders.createStylizedMaterial({
        color,
        roughness: opts.roughness !== undefined ? opts.roughness : 0.44,
        metalness: opts.metalness !== undefined ? opts.metalness : 0.16,
        rimColor: opts.rimColor !== undefined ? opts.rimColor : 0xffffff,
        rimStrength: opts.rimStrength !== undefined ? opts.rimStrength : 0.45,
        halftone: opts.halftone !== undefined ? opts.halftone : 0.05,
        flatShading: opts.flatShading !== undefined ? opts.flatShading : false,
        doubleSided: !!opts.doubleSided,
        emissive: opts.emissive || 0x000000,
        emissiveIntensity: opts.emissiveIntensity || 0,
        map: opts.map || null,
        bumpMap: opts.bumpMap || null,
        bumpScale: opts.bumpScale || 0.015
      });
    }
    const m = this.mat(color, opts.roughness || 0.44, opts.metalness || 0.2, opts.emissive || 0, opts.emissiveIntensity || 0);
    if (opts.map) m.map = opts.map;
    if (opts.doubleSided) m.side = THREE.DoubleSide;
    return m;
  }

  static inkMaterial(color) {
    // One shared outline material instead of a new MeshBasicMaterial per part.
    if (!CharacterBuilder._inkMaterials) CharacterBuilder._inkMaterials = new Map();
    let m = CharacterBuilder._inkMaterials.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
      CharacterBuilder._inkMaterials.set(color, m);
    }
    return m;
  }

  static addOutlined(parent, geo, material, outline = 0.011, outlineColor = 0x090b15) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const effOutline = outline * 0.56;
    if (effOutline > 0.0018) {
      const inkMat = this.inkMaterial(outlineColor);
      const inkMesh = new THREE.Mesh(geo, inkMat);
      inkMesh.scale.setScalar(1.0 + effOutline * 2.0);
      mesh.add(inkMesh);
    }
    if (parent) parent.add(mesh);
    return mesh;
  }

  // Clean Heroic Graphic-Novel Torso & Pelvis (sculpted V-taper + shoulder deltoid transition)
  static buildCartoonTorso(chest, hips, mats, opts = {}) {
    const sc = opts.scale || 1.0;
    const wFem = opts.feminine ? 0.84 : 1.0;
    const torsoMat = mats.torsoMat;
    const legMat = mats.legMat || torsoMat;
    const beltMat = mats.beltMat || torsoMat;
    const accentMat = mats.accentMat || beltMat;

    const pelvisGeo = SculptGeo.cartoonLoft([
      { y: -0.10, rx: 0.165 * sc, rz: 0.132 * sc, gluteCurve: 0.018 },
      { y: 0.01,  rx: 0.212 * sc, rz: 0.158 * sc, frontFlat: 0.10, gluteCurve: 0.028 },
      { y: 0.13,  rx: 0.194 * sc * wFem, rz: 0.146 * sc, frontFlat: 0.12 }
    ], 20);
    this.addOutlined(hips, pelvisGeo, legMat, 0.011);

    const beltGeo = SculptGeo.cartoonLoft([
      { y: 0.088, rx: 0.208 * sc * wFem, rz: 0.156 * sc, frontFlat: 0.08 },
      { y: 0.162, rx: 0.212 * sc * wFem, rz: 0.160 * sc, frontFlat: 0.08 }
    ], 18);
    this.addOutlined(hips, beltGeo, beltMat, 0.009);

    if (opts.beltBuckle !== false) {
      const buckle = new THREE.Mesh(
        SculptGeo.beveledShape([[-0.048 * sc, -0.032 * sc], [0.048 * sc, -0.032 * sc], [0.038 * sc, 0.032 * sc], [-0.038 * sc, 0.032 * sc]], 0.028, 0.006),
        accentMat
      );
      buckle.position.set(0, 0.125, 0.152 * sc);
      hips.add(buckle);
    }

    const torsoGeo = SculptGeo.cartoonLoft([
      { y: -0.15, rx: 0.188 * sc * wFem, rz: 0.138 * sc, frontFlat: 0.10 },
      { y: 0.03,  rx: 0.218 * sc * wFem, rz: 0.148 * sc, frontFlat: 0.12, latV: 0.012 },
      { y: 0.22,  rx: 0.292 * sc * wFem, rz: 0.172 * sc, frontFlat: 0.10, pecShelf: 0.038 * (opts.feminine ? 1.15 : 1.0), latV: 0.026, chestCrease: 0.020 },
      { y: 0.37,  rx: 0.326 * sc * wFem, rz: 0.178 * sc, frontFlat: 0.08, pecShelf: 0.022, latV: 0.018 },
      { y: 0.45,  rx: 0.148 * sc,        rz: 0.128 * sc }
    ], 22);
    this.addOutlined(chest, torsoGeo, torsoMat, 0.012);

    // Sculpted deltoid shoulder caps + dorsal scapula armor & spine plates
    [-1, 1].forEach(side => {
      const deltGeo = SculptGeo.cartoonLoft([
        { y: -0.075 * sc, rx: 0.095 * sc, rz: 0.096 * sc },
        { y: 0.015 * sc,  rx: 0.118 * sc, rz: 0.112 * sc, pecShelf: 0.012 },
        { y: 0.075 * sc,  rx: 0.078 * sc, rz: 0.082 * sc }
      ], 14);
      const delt = this.addOutlined(chest, deltGeo, torsoMat, 0.008);
      delt.position.set(side * 0.325 * sc * wFem, 0.365, 0);
      delt.rotation.z = side * -0.44;
    });
    const spineGeo = SculptGeo.cartoonLoft([
      { y: -0.08, rx: 0.048 * sc, rz: 0.034 * sc },
      { y: 0.16,  rx: 0.068 * sc, rz: 0.042 * sc },
      { y: 0.35,  rx: 0.076 * sc, rz: 0.040 * sc }
    ], 10);
    const spine = this.addOutlined(chest, spineGeo, accentMat, 0.006);
    spine.position.set(0, 0.0, -0.155 * sc);
  }

  // Sculpted 3D Head Features (bridge of nose, hairline volume, jawline continuity)
  static addSculptedFacialDetail(headGroup, skinMat, hairMat, opts = {}) {
    if (!opts.coveredNose) {
      const noseGeo = SculptGeo.cartoonLoft([
        { y: -0.022, rx: 0.022, rz: 0.036, oz: 0.165 },
        { y: 0.008,  rx: 0.018, rz: 0.026, oz: 0.168 },
        { y: 0.055,  rx: 0.014, rz: 0.018, oz: 0.162 }
      ], 8);
      const nose = new THREE.Mesh(noseGeo, skinMat);
      headGroup.add(nose);
    }
    if (opts.ears !== false) {
      [-1, 1].forEach(side => {
        const earGeo = SculptGeo.cartoonLoft([
          { y: -0.035, rx: 0.018, rz: 0.028 },
          { y: 0.005,  rx: 0.024, rz: 0.036 },
          { y: 0.042,  rx: 0.019, rz: 0.026 }
        ], 8);
        const ear = new THREE.Mesh(earGeo, skinMat);
        ear.position.set(side * 0.170, 0.01, -0.01);
        headGroup.add(ear);
      });
    }
    if (opts.hairStyle && hairMat) {
      const hs = opts.hairStyle;
      if (hs === 'swept' || hs === 'long' || hs === 'flowing') {
        const crown = this.addOutlined(headGroup, SculptGeo.cartoonLoft([
          { y: 0.06,  rx: 0.184, rz: 0.194, oz: -0.012 },
          { y: 0.18,  rx: 0.194, rz: 0.205, oz: -0.016, browRidge: 0.018 },
          { y: 0.27,  rx: 0.148, rz: 0.168, oz: -0.022 },
          { y: 0.30,  rx: 0.065, rz: 0.085, oz: -0.020 }
        ], 16), hairMat, 0.009);
        crown.rotation.x = -0.06;
        // Layered sculpted comic hair locks framing forehead & sides
        for (let i = -2; i <= 2; i++) {
          const lock = this.addOutlined(headGroup, SculptGeo.cartoonLoft([
            { y: hs === 'long' ? -0.32 : hs === 'flowing' ? -0.26 : -0.04, rx: 0.035, rz: 0.038 },
            { y: 0.08,  rx: 0.056, rz: 0.052 },
            { y: 0.21,  rx: 0.042, rz: 0.044 }
          ], 8), hairMat, 0.007);
          const ang = Math.PI + i * 0.42;
          lock.position.set(Math.sin(ang) * 0.168, 0.02, Math.cos(ang) * 0.172 - 0.01);
          lock.rotation.z = i * 0.14;
        }
        if (hs === 'swept' || hs === 'long') {
          const quiff = this.addOutlined(headGroup, SculptGeo.beveledShape([
            [-0.10, -0.01], [0.0, 0.08], [0.11, 0.02], [0.06, -0.03], [-0.07, -0.03]
          ], 0.12, 0.016), hairMat, 0.007);
          quiff.position.set(0.01, 0.22, 0.09);
          quiff.rotation.x = 0.35;
        }
      }
      if (opts.beardMat) {
        const bStyle = opts.beardStyle || 'goatee';
        if (bStyle === 'full') {
          const beard = this.addOutlined(headGroup, SculptGeo.cartoonLoft([
            { y: -0.20, rx: 0.075, rz: 0.095, oz: 0.045, jawChisel: 0.22 },
            { y: -0.11, rx: 0.132, rz: 0.145, oz: 0.025, frontFlat: 0.08 },
            { y: -0.04, rx: 0.144, rz: 0.152, oz: 0.018 }
          ], 14), opts.beardMat, 0.006);
          beard.position.z = 0.008;
        } else {
          const goat = new THREE.Mesh(SculptGeo.beveledShape([
            [-0.045, -0.07], [0.045, -0.07], [0.032, 0.025], [-0.032, 0.025]
          ], 0.035, 0.008), opts.beardMat);
          goat.position.set(0, -0.105, 0.148);
          headGroup.add(goat);
        }
      }
    }
  }

  // Sculpted Graphic-Novel Limbs with continuous muscle S-curves, 3D curved hands & boots
  static createLimb(opts = {}) {
    const root = new THREE.Group();
    const upperLen = opts.upperLen || (opts.isLeg ? 0.47 : 0.34);
    const lowerLen = opts.lowerLen || (opts.isLeg ? 0.45 : 0.32);
    const rTop = opts.rTop || 0.11;
    const rMid = opts.rMid || 0.09;
    const rBot = opts.rBot || 0.074;
    const upperMat = opts.upperMat || this.stylized(0x334155);
    const lowerMat = opts.lowerMat || upperMat;
    const jointMat = opts.jointMat || lowerMat;
    const outline = opts.outline !== undefined ? opts.outline : 0.010;

    const upperGeo = SculptGeo.muscleLimb(upperLen, rTop, rMid, rBot, { isLeg: !!opts.isLeg, isUpper: true });
    this.addOutlined(root, upperGeo, upperMat, outline);

    const joint = new THREE.Group();
    joint.position.y = -upperLen;
    root.add(joint);

    if (opts.kneePad === true && opts.isLeg) {
      const padGeo = SculptGeo.beveledShape([
        [-rMid * 0.46, -rMid * 0.38], [rMid * 0.46, -rMid * 0.38], [rMid * 0.38, rMid * 0.44], [0, rMid * 0.56], [-rMid * 0.38, rMid * 0.44]
      ], rMid * 0.35, 0.015);
      const pad = new THREE.Mesh(padGeo, jointMat);
      pad.position.set(0, 0.01, rMid * 0.88);
      joint.add(pad);
    }

    const lowerGeo = SculptGeo.muscleLimb(lowerLen, rTop, rMid, rBot, { isLeg: !!opts.isLeg, isUpper: false, gauntlet: !!opts.gauntlet });
    this.addOutlined(joint, lowerGeo, lowerMat, outline);

    if (opts.cuffMat) {
      const cuffGeo = SculptGeo.cartoonLoft([
        { y: -lowerLen * 0.55, rx: rMid * 1.12, rz: rMid * 1.08 },
        { y: -lowerLen * 0.96, rx: rBot * 1.16, rz: rBot * 1.12 }
      ], 14);
      this.addOutlined(joint, cuffGeo, opts.cuffMat, outline * 0.65);
    }

    const tip = new THREE.Group();
    tip.position.y = -lowerLen;
    joint.add(tip);

    if (opts.isLeg) {
      const soleMat = opts.soleMat || this.stylized(0x0f172a, { roughness: 0.72 });
      const bootGeo = SculptGeo.cartoonLoft([
        { y: 0.03,   rx: rBot * 1.12, rz: rBot * 1.14, oz: 0.01 },
        { y: -0.035, rx: rBot * 1.16, rz: rBot * 1.48, oz: 0.048, jawChisel: 0.12 },
        { y: -0.095, rx: rBot * 1.18, rz: rBot * 1.82, oz: 0.078, jawChisel: 0.14 },
        { y: -0.118, rx: rBot * 1.12, rz: rBot * 1.76, oz: 0.075 }
      ], 16);
      this.addOutlined(tip, bootGeo, lowerMat, outline * 0.85);

      const soleGeo = SculptGeo.cartoonLoft([
        { y: -0.105, rx: rBot * 1.19, rz: rBot * 1.86, oz: 0.078 },
        { y: -0.125, rx: rBot * 1.16, rz: rBot * 1.84, oz: 0.076 }
      ], 14);
      tip.add(new THREE.Mesh(soleGeo, soleMat));

      const shinCuff = this.addOutlined(joint, SculptGeo.cartoonLoft([
        { y: -lowerLen * 0.42, rx: rMid * 1.13, rz: rMid * 1.12 },
        { y: -lowerLen * 0.56, rx: rMid * 1.18, rz: rMid * 1.18 }
      ], 12), jointMat, outline * 0.55);
      shinCuff.position.y = 0;
    } else if (!opts.noHand) {
      const handMat = opts.handMat || lowerMat;
      // Sculpted palm + 4 curled individual fingers + opposable thumb
      const palmGeo = SculptGeo.cartoonLoft([
        { y: 0.01,        rx: rBot * 1.04, rz: rBot * 0.84 },
        { y: -rBot * 0.9, rx: rBot * 1.16, rz: rBot * 0.90, frontFlat: 0.16, oz: 0.012 },
        { y: -rBot * 1.55, rx: rBot * 1.06, rz: rBot * 0.78, frontFlat: 0.14, oz: 0.020 }
      ], 12);
      this.addOutlined(tip, palmGeo, handMat, outline * 0.6);

      const fingerBase = SculptGeo.cartoonLoft([
        { y: 0.0,         rx: rBot * 0.24, rz: rBot * 0.24 },
        { y: -rBot * 0.65, rx: rBot * 0.21, rz: rBot * 0.22, oz: 0.016 },
        { y: -rBot * 1.12, rx: rBot * 0.16, rz: rBot * 0.17, oz: 0.040 }
      ], 7);
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(fingerBase, handMat);
        const fOffset = (f - 1.5) * rBot * 0.52;
        const fScale = f === 1 || f === 2 ? 1.05 : f === 0 ? 0.95 : 0.82;
        finger.position.set(fOffset * (opts.isRight ? -1 : 1), -rBot * 1.44, 0.018);
        finger.scale.set(fScale, fScale, fScale);
        finger.rotation.x = 0.24 + f * 0.04;
        tip.add(finger);
      }

      const thumbGeo = SculptGeo.cartoonLoft([
        { y: 0.0,         rx: rBot * 0.35, rz: rBot * 0.35 },
        { y: -rBot * 0.72, rx: rBot * 0.32, rz: rBot * 0.32 },
        { y: -rBot * 1.22, rx: rBot * 0.22, rz: rBot * 0.22 }
      ], 8);
      const thumb = new THREE.Mesh(thumbGeo, handMat);
      thumb.position.set((opts.isRight ? -1 : 1) * rBot * 0.96, -rBot * 0.62, 0.038);
      thumb.rotation.set(-0.22, 0, (opts.isRight ? 0.38 : -0.38));
      tip.add(thumb);
    }

    return { root, joint, tip };
  }

  static buildCapShieldMesh() {
    const g = new THREE.Group();
    const redMat = this.stylized(0xdc2626, { metalness: 0.72, roughness: 0.24, rimColor: 0xfca5a5 });
    const whiteMat = this.stylized(0xf8fafc, { metalness: 0.70, roughness: 0.24, rimColor: 0xffffff });
    const blueMat = this.stylized(0x1d4ed8, { metalness: 0.76, roughness: 0.22, rimColor: 0x93c5fd });

    const r1 = this.addOutlined(g, new THREE.CylinderGeometry(0.46, 0.44, 0.042, 24), redMat, 0.011);
    r1.rotation.x = Math.PI / 2;
    const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.35, 0.05, 24), whiteMat);
    r2.rotation.x = Math.PI / 2;
    const r3 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.058, 24), redMat);
    r3.rotation.x = Math.PI / 2;
    const center = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.066, 24), blueMat);
    center.rotation.x = Math.PI / 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), whiteMat);
    star.scale.set(1, 1, 0.35);
    star.position.z = 0.044;
    g.add(r2, r3, center, star);
    return g;
  }

  static buildMjolnirMesh() {
    const mjolnir = new THREE.Group();
    const steelMat = this.stylized(0x94a3b8, { roughness: 0.22, metalness: 0.88, rimColor: 0xe2e8f0 });
    const leatherMat = this.stylized(0x78350f, { roughness: 0.72, metalness: 0.1 });
    const goldMat = this.stylized(0xf59e0b, { roughness: 0.22, metalness: 0.88, rimColor: 0xfef08a });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    this.addOutlined(mjolnir, new THREE.BoxGeometry(0.36, 0.25, 0.58), steelMat, 0.012);
    [-1, 1].forEach(side => {
      const cap = this.addOutlined(mjolnir, new THREE.CylinderGeometry(0.12, 0.17, 0.07, 8), steelMat, 0.01);
      cap.rotation.x = (side > 0 ? 1 : -1) * Math.PI / 2;
      cap.position.z = side * 0.31;
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.10, 0.34), runeMat);
      rune.position.set(side * 0.185, 0, 0);
      mjolnir.add(rune);
    });

    const handle = this.addOutlined(mjolnir, new THREE.CylinderGeometry(0.036, 0.036, 0.58, 10), leatherMat, 0.008);
    handle.position.y = -0.36;
    const pommel = this.addOutlined(mjolnir, new THREE.CylinderGeometry(0.055, 0.042, 0.07, 10), goldMat, 0.008);
    pommel.position.y = -0.66;
    return mjolnir;
  }

  static mat(color, roughness = 0.42, metalness = 0.2, emissive = 0x000000, emissiveIntensity = 0) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity
    });
  }

  // ==========================================================================
  // 5 CORE HEROES — CLEAN CARTOON LOW-POLY WITH VECTOR COSTUME & FACE TEXTURES
  // ==========================================================================
  static buildHeroMesh(heroId) {
    const group = new THREE.Group();
    group.userData = {
      heroId,
      attackTimer: 0,
      comboStep: 1,
      skillTimer: 0,
      dashTimer: 0,
      entranceTimer: 0.85,
      isFlying: false,
      isSwinging: false,
      elasticStretch: 0,
      kineticCharge: 0,
      channelType: null,
      clothSim: null,
      waldoes: [],
      mandalas: [],
      energyParts: [],
      parts: {}
    };

    group.add(this.createContactShadow(0.92));

    const hips = new THREE.Group();
    hips.position.y = 1.08;
    group.add(hips);
    const spine = new THREE.Group();
    hips.add(spine);
    const chest = new THREE.Group();
    chest.position.y = 0.34;
    spine.add(chest);
    const neck = new THREE.Group();
    neck.position.y = 0.44;
    chest.add(neck);
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.14;
    neck.add(headGroup);

    const torsoTex = HeroCartoonTextures.getTorsoTex(heroId);
    const headTex = HeroCartoonTextures.getHeadTex(heroId);

    const skinMat = this.stylized(0xeeb48c, { roughness: 0.62, rimColor: 0xffd7b5, rimStrength: 0.24 });
    const goldMat = this.stylized(0xf59e0b, { metalness: 0.85, roughness: 0.20, rimColor: 0xfef08a });
    const silverMat = this.stylized(0xe2e8f0, { metalness: 0.88, roughness: 0.18, rimColor: 0xffffff });
    const darkInkMat = this.stylized(0x0f172a, { roughness: 0.48, metalness: 0.22 });

    const isSpider = heroId === 'spider_man';
    const isThor = heroId === 'thor';
    const isStrange = heroId === 'doctor_strange';
    const isReed = heroId === 'reed_richards';
    const isPanther = heroId === 'black_panther';

    const torsoMat = this.stylized(0xffffff, {
      map: torsoTex,
      metalness: isPanther ? 0.72 : isThor ? 0.42 : 0.16,
      roughness: isPanther ? 0.26 : 0.42,
      rimColor: isSpider ? 0xfca5a5 : isPanther ? 0xc084fc : 0xffe4b5
    });
    const headMat = this.stylized(0xffffff, {
      map: headTex,
      metalness: isPanther ? 0.65 : 0.08,
      roughness: isPanther ? 0.30 : 0.50,
      rimStrength: 0.35
    });

    let legMat, upperArmMat, forearmMat, bootMat, beltMat;
    if (isSpider) {
      const redSuit = this.stylized(0xdc2626, { roughness: 0.38, metalness: 0.22, rimColor: 0xfca5a5 });
      const navySuit = this.stylized(0x1e3a8a, { roughness: 0.42, metalness: 0.25, rimColor: 0x60a5fa });
      legMat = navySuit; upperArmMat = redSuit; forearmMat = redSuit; bootMat = redSuit; beltMat = goldMat;
    } else if (isThor) {
      const armorNavy = this.stylized(0x1e293b, { metalness: 0.55, roughness: 0.35 });
      const chainSilver = this.stylized(0x94a3b8, { metalness: 0.82, roughness: 0.22 });
      legMat = armorNavy; upperArmMat = skinMat; forearmMat = chainSilver;
      bootMat = this.stylized(0x78350f, { roughness: 0.52 }); beltMat = goldMat;
    } else if (isStrange) {
      const mysticBlue = this.stylized(0x1d4ed8, { roughness: 0.46, rimColor: 0x93c5fd });
      const darkBlue = this.stylized(0x0f172a, { roughness: 0.54 });
      legMat = darkBlue; upperArmMat = mysticBlue; forearmMat = mysticBlue;
      bootMat = this.stylized(0x1e293b, { roughness: 0.5 }); beltMat = this.stylized(0xb91c1c, { roughness: 0.44 });
    } else if (isReed) {
      const ffBlue = this.stylized(0x0284c7, { roughness: 0.38, rimColor: 0x7dd3fc });
      const ffNavy = this.stylized(0x0f172a, { roughness: 0.46 });
      const ffWhite = this.stylized(0xf8fafc, { roughness: 0.36 });
      legMat = ffNavy; upperArmMat = ffBlue; forearmMat = ffWhite; bootMat = ffWhite; beltMat = ffWhite;
    } else {
      const vibranium = this.stylized(0x14161f, { metalness: 0.80, roughness: 0.24, rimColor: 0xc084fc });
      legMat = vibranium; upperArmMat = vibranium; forearmMat = vibranium; bootMat = vibranium; beltMat = silverMat;
    }

    const chestScale = isThor ? 1.12 : isSpider ? 0.96 : 1.03;
    const shoulderHalfW = isThor ? 0.41 : isSpider ? 0.34 : 0.37;

    hips.position.y = 1.10;
    this.buildCartoonTorso(chest, hips, {
      torsoMat, legMat, beltMat, accentMat: isReed ? darkInkMat : beltMat
    }, { scale: chestScale, beltBuckle: !isStrange });

    const neckGeo = SculptGeo.limbSegment(0.18, 0.092, 0.118, 12);
    this.addOutlined(neck, neckGeo, (isSpider || isPanther) ? legMat : skinMat, 0.009);
    this.addOutlined(headGroup, SculptGeo.heroHead(isThor ? 1.03 : 1.0), headMat, 0.011);

    // Sculpted 3D Facial Features, Hair & Lenses per Hero
    if (isSpider) {
      const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const eyeRimMat = this.stylized(0x090b15, { roughness: 0.32 });
      const eyeLensMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      [-1, 1].forEach(side => {
        const rimGeo = SculptGeo.beveledShape([[0, -0.018], [0.068, 0.025], [0.058, 0.058], [0.004, 0.015]], 0.018, 0.005);
        const rim = new THREE.Mesh(rimGeo, eyeRimMat);
        rim.position.set(side * 0.034, 0.028, 0.168);
        rim.rotation.y = side * 0.24;
        if (side < 0) rim.scale.x = -1;
        const inner = new THREE.Mesh(SculptGeo.beveledShape([[0.01, -0.008], [0.056, 0.022], [0.048, 0.044], [0.012, 0.012]], 0.016, 0.002), eyeLensMat);
        inner.position.z = 0.006;
        rim.add(inner);
        headGroup.add(rim);
      });
      // Sculpted aerodynamic hexagonal back Waldo housing + 3-segment curved Iron-Spider Waldoes + front/back emblems
      const pack = this.addOutlined(chest, new THREE.CylinderGeometry(0.125, 0.105, 0.036, 6), goldMat, 0.005);
      pack.rotation.x = Math.PI / 2;
      pack.position.set(0, 0.27, -0.165);
      pack.add(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.040, 6), cyanGlow));

      [0.24, -0.162].forEach((zPos, isBack) => {
        const emblem = this.addOutlined(chest, new THREE.OctahedronGeometry(0.065, 0), goldMat, 0.005);
        emblem.scale.set(0.85, 1.35, 0.28);
        emblem.position.set(0, 0.25, zPos);
        [-1, 1].forEach(side => {
          for (let leg = 0; leg < 2; leg++) {
            const legBar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.16, 5), goldMat);
            legBar.position.set(side * (0.08 + leg * 0.03), 0.24 + (leg === 0 ? 0.07 : -0.04), zPos + (isBack ? -0.01 : 0.01));
            legBar.rotation.z = side * (leg === 0 ? -0.95 : -0.55);
            chest.add(legBar);
          }
        });
      });

      const waldoConfigs = [
        { x: -0.12, y: 0.34, rz: 0.65, rx: -0.28 },
        { x:  0.12, y: 0.34, rz: -0.65, rx: -0.28 },
        { x: -0.14, y: 0.20, rz: 1.05, rx: -0.16 },
        { x:  0.14, y: 0.20, rz: -1.05, rx: -0.16 }
      ];
      waldoConfigs.forEach(wc => {
        const wRoot = new THREE.Group();
        wRoot.position.set(wc.x, wc.y, -0.170);
        wRoot.rotation.set(wc.rx, 0, wc.rz);
        const s1 = this.addOutlined(wRoot, new THREE.CylinderGeometry(0.036, 0.028, 0.56, 8), goldMat, 0.006);
        s1.position.y = 0.28;
        const elbow = new THREE.Group();
        elbow.position.y = 0.56;
        wRoot.add(elbow);
        elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), cyanGlow));
        const s2 = this.addOutlined(elbow, new THREE.CylinderGeometry(0.030, 0.024, 0.44, 8), upperArmMat, 0.006);
        s2.position.set(0, 0.16, 0.16);
        s2.rotation.x = 0.74;
        const wrist = new THREE.Group();
        wrist.position.set(0, 0.31, 0.32);
        wrist.rotation.x = 0.72;
        elbow.add(wrist);
        wrist.add(new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.010, 6, 12), cyanGlow));
        const claw = this.addOutlined(wrist, new THREE.ConeGeometry(0.028, 0.42, 7), goldMat, 0.005);
        claw.position.set(0, 0.20, 0.04);
        claw.rotation.x = 0.55;
        wRoot.scale.set(0, 0, 0); // Recolhidas por padrão no nano-pack
        chest.add(wRoot);
        group.userData.waldoes.push({ root: wRoot, elbow, baseRx: wc.rx, baseRz: wc.rz });
      });

    } else if (isThor) {
      const blondeMat = this.stylized(0xeab308, { roughness: 0.48, rimColor: 0xfef08a });
      const beardBlonde = this.stylized(0xd99b06, { roughness: 0.56 });
      this.addSculptedFacialDetail(headGroup, skinMat, blondeMat, {
        hairStyle: 'long', beardMat: beardBlonde, beardStyle: 'full'
      });

      const helmBand = this.addOutlined(headGroup, SculptGeo.cartoonLoft([
        { y: 0.11, rx: 0.184, rz: 0.194 },
        { y: 0.18, rx: 0.188, rz: 0.198 }
      ], 16), silverMat, 0.009);
      helmBand.position.y = 0.0;
      [-1, 1].forEach(side => {
        const wingGeo = SculptGeo.beveledShape([[0, 0], [0.19, 0.15], [0.12, 0.28], [0, 0.12]], 0.022, 0.005);
        const wing = this.addOutlined(headGroup, wingGeo, silverMat, 0.009);
        wing.position.set(side * 0.18, 0.12, -0.02);
        wing.rotation.y = side * 0.45;
        if (side < 0) wing.scale.x = -1;

        const pld = this.addOutlined(chest, SculptGeo.beveledShape([[0, -0.04], [0.17, -0.02], [0.16, 0.11], [0, 0.10]], 0.18, 0.015), silverMat, 0.01);
        pld.position.set(side * 0.35, 0.39, 0);
        if (side < 0) pld.scale.x = -1;
      });
      // 3D Sculpted Asgardian Armor Discs & Stormbreaker Arc Cores on chest
      [-0.125, 0.125].forEach(dx => {
        [0.14, 0.29].forEach(dy => {
          const disc = this.addOutlined(chest, new THREE.CylinderGeometry(0.062, 0.066, 0.032, 12), silverMat, 0.005);
          disc.rotation.x = Math.PI / 2;
          disc.position.set(dx, dy, 0.172);
          const rune = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.038, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
          rune.rotation.x = Math.PI / 2;
          rune.position.set(dx, dy, 0.176);
          chest.add(rune);
          group.userData.energyParts.push(rune);
        });
      });

      const redCapeMat = this.stylized(0xb91c1c, { doubleSided: true, roughness: 0.52, rimColor: 0xfca5a5 });
      group.userData.clothSim = new ClothSim({
        cols: 7, rows: 9, widthTop: 0.78, widthBot: 1.38, length: 1.56, material: redCapeMat
      });

    } else if (isStrange) {
      const hairBlack = this.stylized(0x1c1917, { roughness: 0.62, rimColor: 0x94a3b8 });
      const silverTempleMat = this.stylized(0xe2e8f0, { roughness: 0.45 });
      this.addSculptedFacialDetail(headGroup, skinMat, hairBlack, {
        hairStyle: 'swept', beardMat: hairBlack, beardStyle: 'goatee'
      });
      [-1, 1].forEach(side => {
        const streak = new THREE.Mesh(SculptGeo.beveledShape([[0, -0.04], [0.016, 0], [0.012, 0.06], [0, 0.04]], 0.055, 0.004), silverTempleMat);
        streak.position.set(side * 0.165, 0.06, 0.04);
        headGroup.add(streak);
      });

      const collarMat = this.stylized(0xb91c1c, { doubleSided: true, roughness: 0.44, rimColor: 0xfca5a5 });
      const skirt = this.addOutlined(hips, SculptGeo.cartoonLoft([
        { y: -0.26, rx: 0.28, rz: 0.24 },
        { y: -0.04, rx: 0.23, rz: 0.18 },
        { y: 0.10,  rx: 0.21, rz: 0.16 }
      ], 16), this.stylized(0x1d4ed8), 0.01);
      skirt.position.set(0, 0, 0);
      const collar = this.addOutlined(chest, new THREE.CylinderGeometry(0.36, 0.24, 0.34, 16, 1, true, Math.PI * 0.24, Math.PI * 1.52), collarMat, 0.01);
      collar.position.set(0, 0.45, -0.05);
      group.userData.collarMesh = collar;

      const eyeRing = this.addOutlined(chest, new THREE.OctahedronGeometry(0.082, 0), goldMat, 0.008);
      eyeRing.scale.set(1.18, 0.92, 0.42);
      eyeRing.position.set(0, 0.28, 0.205);
      const timeGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      timeGem.position.set(0, 0.28, 0.232);
      chest.add(timeGem);
      group.userData.energyParts.push(timeGem);

      group.userData.clothSim = new ClothSim({
        cols: 7, rows: 9, widthTop: 0.74, widthBot: 1.32, length: 1.52, material: collarMat
      });

    } else if (isReed) {
      const hairBrown = this.stylized(0x292524, { roughness: 0.62, rimColor: 0x78716c });
      this.addSculptedFacialDetail(headGroup, skinMat, hairBrown, {
        hairStyle: 'swept', beardMat: hairBrown, beardStyle: 'goatee'
      });
      const ffWhite = this.stylized(0xf8fafc, { roughness: 0.34 });
      const collar = this.addOutlined(chest, SculptGeo.cartoonLoft([
        { y: 0.41, rx: 0.195, rz: 0.165 },
        { y: 0.48, rx: 0.170, rz: 0.145 }
      ], 16), ffWhite, 0.008);
      const badge = this.addOutlined(chest, new THREE.CylinderGeometry(0.082, 0.082, 0.024, 16), ffWhite, 0.005);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0, 0.26, 0.192);
      const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 8, 18), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      bRing.position.set(0, 0.26, 0.205);
      chest.add(bRing);

    } else if (isPanther) {
      const pantherEyes = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      const vibGlow = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
      [-1, 1].forEach(side => {
        const ear = this.addOutlined(headGroup, SculptGeo.beveledShape([[0, -0.02], [0.045, 0.0], [0.015, 0.14], [-0.028, 0.02]], 0.042, 0.006), legMat, 0.008);
        ear.position.set(side * 0.128, 0.195, -0.02);
        ear.rotation.z = side * -0.16;
        if (side < 0) ear.scale.x = -1;

        const eye = new THREE.Mesh(SculptGeo.beveledShape([[-0.022, -0.005], [0.022, 0.010], [0.014, 0.016], [-0.018, 0.006]], 0.012, 0.002), pantherEyes);
        eye.position.set(side * 0.056, 0.036, 0.172);
        eye.rotation.y = side * 0.25;
        if (side < 0) eye.scale.x = -1;
        headGroup.add(eye);

        const trim = this.addOutlined(chest, SculptGeo.beveledShape([[0, -0.03], [0.14, -0.02], [0.13, 0.08], [0, 0.07]], 0.14, 0.01), silverMat, 0.006);
        trim.position.set(side * 0.34, 0.38, 0);
        if (side < 0) trim.scale.x = -1;
      });
      const collarRing = this.addOutlined(chest, new THREE.TorusGeometry(0.192, 0.024, 8, 18), silverMat, 0.006);
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.set(0, 0.43, 0.01);
      for (let a = -0.95; a <= 0.95; a += 0.27) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.095, 5), silverMat);
        tooth.position.set(Math.sin(a) * 0.205, 0.375, Math.cos(a) * 0.205);
        tooth.rotation.x = 2.65;
        chest.add(tooth);
      }
      const coreLine = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 16), vibGlow);
      coreLine.position.set(0, 0.25, 0.190);
      chest.add(coreLine);
      group.userData.energyParts.push(coreLine);
    }

    const handColMat = (isThor || isStrange || isReed) ? (isReed ? forearmMat : skinMat) : forearmMat;
    const armL = this.createLimb({
      isRight: false, upperLen: 0.35, lowerLen: 0.33, rTop: 0.098 * chestScale, rMid: 0.082 * chestScale, rBot: 0.064 * chestScale,
      upperMat: upperArmMat, lowerMat: forearmMat, jointMat: isSpider ? goldMat : forearmMat,
      cuffMat: (isThor || isSpider) ? goldMat : null, handMat: handColMat, gauntlet: isThor
    });
    armL.root.position.set(-shoulderHalfW, 0.37, 0);
    chest.add(armL.root);

    const armR = this.createLimb({
      isRight: true, upperLen: 0.35, lowerLen: 0.33, rTop: 0.098 * chestScale, rMid: 0.082 * chestScale, rBot: 0.064 * chestScale,
      upperMat: upperArmMat, lowerMat: forearmMat, jointMat: isSpider ? goldMat : forearmMat,
      cuffMat: (isThor || isSpider) ? goldMat : null, handMat: handColMat, gauntlet: isThor
    });
    armR.root.position.set(shoulderHalfW, 0.37, 0);
    chest.add(armR.root);

    const legL = this.createLimb({
      isLeg: true, upperLen: 0.47, lowerLen: 0.45, rTop: 0.125 * chestScale, rMid: 0.096 * chestScale, rBot: 0.076 * chestScale,
      upperMat: legMat, lowerMat: bootMat, jointMat: isSpider ? goldMat : bootMat, soleMat: darkInkMat
    });
    legL.root.position.set(-0.145 * chestScale, -0.06, 0);
    hips.add(legL.root);

    const legR = this.createLimb({
      isLeg: true, upperLen: 0.47, lowerLen: 0.45, rTop: 0.125 * chestScale, rMid: 0.096 * chestScale, rBot: 0.076 * chestScale,
      upperMat: legMat, lowerMat: bootMat, jointMat: isSpider ? goldMat : bootMat, soleMat: darkInkMat
    });
    legR.root.position.set(0.145 * chestScale, -0.06, 0);
    hips.add(legR.root);

    if (isThor) {
      const mjolnir = this.buildMjolnirMesh();
      mjolnir.position.set(0, -0.10, 0.17);
      mjolnir.rotation.x = Math.PI / 2;
      armR.tip.add(mjolnir);
      group.userData.mjolnir = mjolnir;
    } else if (isStrange) {
      const mandalaMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true, transparent: true, opacity: 0.85 });
      [armL.tip, armR.tip].forEach(hand => {
        const mandala = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.32, 8), mandalaMat);
        mandala.position.set(0, -0.08, 0.08);
        hand.add(mandala);
        group.userData.mandalas.push(mandala);
      });
    } else if (isPanther) {
      [armL.tip, armR.tip].forEach(hand => {
        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.20, 4), silverMat);
          claw.rotation.x = Math.PI;
          claw.position.set(c * 0.026, -0.17, 0.045);
          hand.add(claw);
        }
      });
    }

    const capeAnchorL = new THREE.Object3D();
    capeAnchorL.position.set(-0.28, 0.40, -0.18);
    const capeAnchorR = new THREE.Object3D();
    capeAnchorR.position.set(0.28, 0.40, -0.18);
    chest.add(capeAnchorL, capeAnchorR);

    group.userData.parts = {
      hips, spine, chest, neck, head: headGroup,
      armL, armR, legL, legR,
      handL: armL.tip, handR: armR.tip,
      capeAnchorL, capeAnchorR
    };
    return group;
  }

  // ==========================================================================
  // DOCTOR VICTOR VON DOOM — AAA SOVEREIGN TITANIUM EMPEROR (MCU DOOMSDAY LOOK)
  // ==========================================================================
  static buildDoctorDoomMesh() {
    const group = new THREE.Group();
    const titaniumMat = this.stylized(0x94a3b8, { map: HeroCartoonTextures.getDoomTitaniumTex(), metalness: 0.92, roughness: 0.20, rimColor: 0xe2e8f0, rimStrength: 0.5 });
    const darkSteelMat = this.stylized(0x18181b, { metalness: 0.75, roughness: 0.45, rimColor: 0x71717a });
    const emeraldArmorMat = this.stylized(0x064e3b, { map: HeroCartoonTextures.getDoomTorsoTex(), metalness: 0.32, roughness: 0.45, rimColor: 0x34d399, rimStrength: 0.35 });
    const emeraldFabricMat = this.stylized(0x043828, { map: HeroCartoonTextures.getDoomFabricTex(), roughness: 0.68, metalness: 0.10, rimColor: 0x10b981, rimStrength: 0.35 });
    const goldMat = this.stylized(0xb45309, { metalness: 0.90, roughness: 0.25, rimColor: 0xfde047, rimStrength: 0.4 });
    const leatherMat = this.stylized(0x18181b, { roughness: 0.78, metalness: 0.15 });
    const maskMat = this.stylized(0xb0bccd, { map: HeroCartoonTextures.getDoomFaceTex(), metalness: 0.96, roughness: 0.16, rimColor: 0xf8fafc, rimStrength: 0.6 });
    const sunMedalMat = this.stylized(0xa16207, { map: HeroCartoonTextures.getDoomSunMedallionTex(), metalness: 0.90, roughness: 0.22, rimColor: 0xfef08a });
    const crossMedalMat = this.stylized(0xa16207, { map: HeroCartoonTextures.getDoomCrossMedallionTex(), metalness: 0.90, roughness: 0.22, rimColor: 0xfef08a });
    const glowGreen = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const cavityBlack = new THREE.MeshBasicMaterial({ color: 0x050811 });

    group.add(this.createContactShadow(1.4));

    const hips = new THREE.Group();
    hips.position.y = 1.12;
    group.add(hips);
    const spine = new THREE.Group();
    hips.add(spine);
    const chest = new THREE.Group();
    chest.position.y = 0.34;
    spine.add(chest);
    const neck = new THREE.Group();
    neck.position.y = 0.44;
    chest.add(neck);
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.14;
    neck.add(headGroup);

    this.buildCartoonTorso(chest, hips, {
      torsoMat: darkSteelMat, legMat: titaniumMat, beltMat: leatherMat, accentMat: goldMat
    }, { scale: 1.18 });

    // 1. Quilted Brigandine Cuirass Overplate (Avengers Doomsday Studded Grid)
    const surcoat = this.addOutlined(chest, SculptGeo.cartoonLoft([
      { y: -0.27, rx: 0.252, rz: 0.182, frontFlat: 0.14 },
      { y: 0.05,  rx: 0.255, rz: 0.178, frontFlat: 0.12 },
      { y: 0.26,  rx: 0.318, rz: 0.202, pecShelf: 0.034, chestCrease: 0.020 },
      { y: 0.42,  rx: 0.352, rz: 0.206, pecShelf: 0.022 },
      { y: 0.48,  rx: 0.202, rz: 0.170 }
    ], 22), emeraldArmorMat, 0.012);
    surcoat.position.z = 0.012;

    // 3D Metallic Trim Framing the Brigandine Plate
    const chestBorderL = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.52, 0.018), goldMat);
    chestBorderL.position.set(-0.21, 0.14, 0.198);
    const chestBorderR = chestBorderL.clone();
    chestBorderR.position.x = 0.21;
    chest.add(chestBorderL, chestBorderR);

    // 2. Sovereign Waist Tassets / Skirt Flaps with Gold Edging
    const tassets = this.addOutlined(hips, SculptGeo.cartoonLoft([
      { y: -0.32, rx: 0.295, rz: 0.235, frontFlat: 0.12 },
      { y: 0.02,  rx: 0.252, rz: 0.192, frontFlat: 0.10 },
      { y: 0.12,  rx: 0.238, rz: 0.180 }
    ], 16), emeraldFabricMat, 0.011);

    // 3. Dual Official Avengers: Doomsday Brooch Medallions + Twin Linked Catenary Chains
    // Left Medallion: 8-Pointed Solar Star Sigil (Doom's right shoulder)
    const leftMedalGroup = new THREE.Group();
    leftMedalGroup.position.set(-0.25, 0.36, 0.206);
    const leftRim = this.addOutlined(leftMedalGroup, new THREE.CylinderGeometry(0.104, 0.104, 0.034, 18), goldMat, 0.009);
    leftRim.rotation.x = Math.PI / 2;
    const leftCore = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.038, 18), sunMedalMat);
    leftCore.rotation.x = Math.PI / 2;
    leftCore.position.z = 0.008;
    leftMedalGroup.add(leftCore);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const riv = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), goldMat);
      riv.position.set(Math.cos(ang) * 0.096, Math.sin(ang) * 0.096, 0.018);
      leftMedalGroup.add(riv);
    }
    chest.add(leftMedalGroup);

    // Right Medallion: Geometric Cross / Grid Sigil (Doom's left shoulder)
    const rightMedalGroup = new THREE.Group();
    rightMedalGroup.position.set(0.25, 0.36, 0.206);
    const rightRim = this.addOutlined(rightMedalGroup, new THREE.CylinderGeometry(0.104, 0.104, 0.034, 18), goldMat, 0.009);
    rightRim.rotation.x = Math.PI / 2;
    const rightCore = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.038, 18), crossMedalMat);
    rightCore.rotation.x = Math.PI / 2;
    rightCore.position.z = 0.008;
    rightMedalGroup.add(rightCore);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const riv = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), goldMat);
      riv.position.set(Math.cos(ang) * 0.096, Math.sin(ang) * 0.096, 0.018);
      rightMedalGroup.add(riv);
    }
    chest.add(rightMedalGroup);

    // Twin Draped Gold Catenary Chains across chest connecting medallions
    const chainPts1 = [];
    const chainPts2 = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10 - 0.5;
      chainPts1.push(new THREE.Vector3(u * 0.50, 0.36 - Math.cos(u * Math.PI) * 0.075, 0.218 + Math.cos(u * Math.PI) * 0.020));
      chainPts2.push(new THREE.Vector3(u * 0.50, 0.33 - Math.cos(u * Math.PI) * 0.105, 0.222 + Math.cos(u * Math.PI) * 0.024));
    }
    chest.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts1), 18, 0.013, 6, false), goldMat));
    chest.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts2), 18, 0.011, 6, false), goldMat));

    // Double-Tiered Articulated Gothic Pauldrons on Shoulders
    [-0.37, 0.37].forEach(px => {
      const pTop = this.addOutlined(chest, SculptGeo.beveledShape([[0, -0.07], [0.24, -0.05], [0.22, 0.14], [0, 0.13]], 0.26, 0.020), titaniumMat, 0.012);
      pTop.position.set(px, 0.42, 0);
      pTop.rotation.z = px > 0 ? -0.16 : 0.16;
      if (px < 0) pTop.scale.x = -1;

      const pMid = this.addOutlined(chest, SculptGeo.beveledShape([[0, -0.06], [0.18, -0.04], [0.16, 0.08], [0, 0.07]], 0.22, 0.015), goldMat, 0.009);
      pMid.position.set(px, 0.33, 0.01);
      pMid.rotation.z = px > 0 ? -0.22 : 0.22;
      if (px < 0) pMid.scale.x = -1;
    });

    // Neck ring
    this.addOutlined(neck, SculptGeo.limbSegment(0.18, 0.108, 0.132, 12), darkSteelMat, 0.01);

    // 4. HIGH FIDELITY TITANIUM SOVEREIGN MASK
    this.addOutlined(headGroup, SculptGeo.heroHead(1.08, { chiseled: 1.45 }), maskMat, 0.014);

    // Forehead / Brow Visor Plate with Central Crest & Aggressive Downward Slant
    const browPlate = new THREE.Mesh(SculptGeo.beveledShape([
      [-0.125, 0.016], [0, -0.024], [0.125, 0.016], [0.112, 0.058], [0, 0.035], [-0.112, 0.058]
    ], 0.048, 0.010), titaniumMat);
    browPlate.position.set(0, 0.082, 0.192);

    // Forehead Central Vertical Ridge
    const foreRidge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.075, 0.028), titaniumMat);
    foreRidge.position.set(0, 0.142, 0.186);

    // Deep Dark Eye Cavities
    [-0.068, 0.068].forEach(ex => {
      const darkOrbit = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.034), cavityBlack);
      darkOrbit.position.set(ex, 0.046, 0.188);
      if (ex < 0) darkOrbit.rotation.y = 0.15;
      else darkOrbit.rotation.y = -0.15;
      headGroup.add(darkOrbit);

      const eyeSlit = new THREE.Mesh(SculptGeo.beveledShape([
        [-0.034, -0.008], [0.034, 0.005], [0.028, 0.018], [-0.028, 0.008]
      ], 0.016, 0.002), glowGreen);
      eyeSlit.position.set(ex, 0.047, 0.198);
      if (ex < 0) eyeSlit.scale.x = -1;
      headGroup.add(eyeSlit);
    });

    // Sculpted Triangular Titanium Nose Bridge
    const noseBridge = new THREE.Mesh(SculptGeo.beveledShape([
      [-0.026, -0.062], [0.026, -0.062], [0.016, 0.052], [-0.016, 0.052]
    ], 0.038, 0.007), maskMat);
    noseBridge.position.set(0, 0.022, 0.204);

    // Faceted Cheekbone Armor Plates
    [-1, 1].forEach(s => {
      const cheekGeo = SculptGeo.beveledShape([
        [0, 0.045], [0.068, 0.015], [0.048, -0.055], [-0.012, -0.035]
      ], 0.030, 0.006);
      const cheek = new THREE.Mesh(cheekGeo, titaniumMat);
      cheek.position.set(s * 0.092, -0.018, 0.184);
      cheek.rotation.y = s * -0.25;
      if (s < 0) cheek.scale.x = -1;
      headGroup.add(cheek);

      const jawBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 8), darkSteelMat);
      jawBolt.rotation.z = Math.PI / 2;
      jawBolt.position.set(s * 0.148, -0.088, 0.085);
      headGroup.add(jawBolt);
    });

    // Rectangular Radiator Mouth Grille with Vertical Metallic Bars
    const grilleBox = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.065, 0.024), cavityBlack);
    grilleBox.position.set(0, -0.096, 0.188);
    headGroup.add(grilleBox);
    for (let gx = -0.045; gx <= 0.045; gx += 0.015) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.058, 0.028), titaniumMat);
      bar.position.set(gx, -0.096, 0.194);
      headGroup.add(bar);
    }

    // Stepped Titanium Chin Block
    const chinPlate = new THREE.Mesh(SculptGeo.beveledShape([
      [-0.048, -0.032], [0.048, -0.032], [0.042, 0.024], [-0.042, 0.024]
    ], 0.034, 0.006), titaniumMat);
    chinPlate.position.set(0, -0.158, 0.184);

    headGroup.add(browPlate, foreRidge, noseBridge, chinPlate);

    // 5. GOTHIC SOVEREIGN HOOD (OPEN-FACE DESIGN REVEALING SCULPTED TITANIUM MASK)
    // A. Dome covering top, crown, temples, and cranium back (phiStart leaves +Z face open)
    const hoodDomeGeo = new THREE.SphereGeometry(0.252, 22, 16, Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI * 0.74);
    const hoodDome = this.addOutlined(headGroup, hoodDomeGeo, emeraldFabricMat, 0.010);
    hoodDome.position.set(0, 0.04, -0.03);

    // B. Prominent Forward Peaked Cowl Visor (Movie Signature: overhang casting brow shadow)
    const hoodPeakGeo = SculptGeo.beveledShape([
      [-0.17, -0.04], [-0.11, 0.03], [0, 0.075], [0.11, 0.03], [0.17, -0.04],
      [0.13, -0.06], [0, -0.01], [-0.13, -0.06]
    ], 0.070, 0.012);
    const hoodPeak = this.addOutlined(headGroup, hoodPeakGeo, emeraldFabricMat, 0.009);
    hoodPeak.position.set(0, 0.150, 0.165);
    hoodPeak.rotation.x = 0.32;

    // C. Draped Side Cowl Flaps Framing Cheeks and Temples
    [-1, 1].forEach(s => {
      const flapGeo = SculptGeo.beveledShape([
        [0, 0.13], [0.06, 0.11], [0.05, -0.13], [-0.02, -0.15], [-0.05, 0.0]
      ], 0.030, 0.007);
      const flap = this.addOutlined(headGroup, flapGeo, emeraldFabricMat, 0.008);
      flap.position.set(s * 0.155, 0.01, 0.04);
      flap.rotation.y = s * 0.18;
      flap.rotation.z = s * -0.06;
      if (s < 0) flap.scale.x = -1;
    });

    // D. Draped Emerald Cowl Collar at Base of Neck (Sitting Below the Chin & Mouth Grille)
    const cowlRing = this.addOutlined(chest, new THREE.TorusGeometry(0.22, 0.045, 8, 20), emeraldFabricMat, 0.007);
    cowlRing.rotation.x = Math.PI * 0.48;
    cowlRing.position.set(0, 0.38, 0.06);

    const chinDrape = this.addOutlined(chest, SculptGeo.beveledShape([
      [-0.14, 0.04], [0.14, 0.04], [0.10, -0.08], [-0.10, -0.08]
    ], 0.04, 0.008), emeraldFabricMat, 0.006);
    chinDrape.position.set(0, 0.37, 0.17);
    chinDrape.rotation.x = -0.25;

    // 6. ARMS WITH CONTOURED TITANIUM GAUNTLETS & ARTICULATED CLAWS
    const armL = this.createLimb({ isRight: false, upperLen: 0.36, lowerLen: 0.34, rTop: 0.120, rMid: 0.100, rBot: 0.082, upperMat: darkSteelMat, lowerMat: titaniumMat, gauntlet: true, cuffMat: darkSteelMat });
    armL.root.position.set(-0.45, 0.39, 0);
    const armShieldL = new THREE.Mesh(SculptGeo.beveledShape([[-0.035, -0.14], [0.035, -0.14], [0.045, 0.14], [-0.045, 0.14]], 0.025, 0.005), titaniumMat);
    armShieldL.position.set(-0.065, -0.16, 0.02);
    armL.joint.add(armShieldL);
    chest.add(armL.root);

    const armR = this.createLimb({ isRight: true, upperLen: 0.36, lowerLen: 0.34, rTop: 0.120, rMid: 0.100, rBot: 0.082, upperMat: darkSteelMat, lowerMat: titaniumMat, gauntlet: true, cuffMat: darkSteelMat });
    armR.root.position.set(0.45, 0.39, 0);
    const armShieldR = new THREE.Mesh(SculptGeo.beveledShape([[-0.035, -0.14], [0.035, -0.14], [0.045, 0.14], [-0.045, 0.14]], 0.025, 0.005), titaniumMat);
    armShieldR.position.set(0.065, -0.16, 0.02);
    armR.joint.add(armShieldR);
    chest.add(armR.root);

    // 7. LEGS WITH HEAVY TITANIUM GREAVES & SABATONS
    const legL = this.createLimb({ isLeg: true, kneePad: true, upperLen: 0.48, lowerLen: 0.46, rTop: 0.145, rMid: 0.112, rBot: 0.088, upperMat: darkSteelMat, lowerMat: titaniumMat, jointMat: goldMat });
    legL.root.position.set(-0.165, -0.06, 0);
    hips.add(legL.root);

    const legR = this.createLimb({ isLeg: true, kneePad: true, upperLen: 0.48, lowerLen: 0.46, rTop: 0.145, rMid: 0.112, rBot: 0.088, upperMat: darkSteelMat, lowerMat: titaniumMat, jointMat: goldMat });
    legR.root.position.set(0.165, -0.06, 0);
    hips.add(legR.root);

    // 8. FLOATING MULTIVERSAL RELIC ORBS
    const orbsGroup = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), glowGreen);
      orb.position.set(Math.cos(angle) * 1.45, 1.85, Math.sin(angle) * 1.45);
      orbsGroup.add(orb);
    }
    group.add(orbsGroup);

    // 9. CAPE ANCHORS & EMERALD CLOTHSIM
    const capeAnchorL = new THREE.Object3D();
    capeAnchorL.position.set(-0.35, 0.42, -0.22);
    const capeAnchorR = new THREE.Object3D();
    capeAnchorR.position.set(0.35, 0.42, -0.22);
    chest.add(capeAnchorL, capeAnchorR);

    const cloakMat = this.stylized(0x064e3b, { map: HeroCartoonTextures.getDoomFabricTex(), doubleSided: true, roughness: 0.58, rimColor: 0x34d399, rimStrength: 0.4 });
    const clothSim = new ClothSim({
      cols: 8, rows: 10, widthTop: 0.92, widthBot: 1.68, length: 1.85, material: cloakMat
    });

    group.scale.setScalar(1.35);
    group.userData = {
      heroId: 'doctor_doom',
      isBoss: true,
      orbsGroup,
      clothSim,
      attackTimer: 0,
      windupType: null,
      staggered: false,
      bossIntroTimer: 0,
      parts: {
        hips, spine, chest, neck, head: headGroup,
        armL, armR, legL, legR,
        handL: armL.tip, handR: armR.tip,
        capeAnchorL, capeAnchorR
      }
    };
    return group;
  }

  // ==========================================================================
  // DOOMBots (LEAN CARTOON RIG FOR 32 ACTIVE SOLDIERS)
  // ==========================================================================
  static doombotMaterials(variant) {
    // Shared per-variant materials: 46 bots used to build 184+ separate shaders.
    if (!CharacterBuilder._doombotMats) CharacterBuilder._doombotMats = new Map();
    if (CharacterBuilder._doombotMats.has(variant)) return CharacterBuilder._doombotMats.get(variant);

    const isArcane = variant === 'arcane';
    const isSniper = variant === 'sniper';
    const isBruiser = variant === 'bruiser';
    const set = {
      steelMat: this.stylized(isBruiser ? 0x334155 : isSniper ? 0x475569 : 0x64748b, { metalness: 0.82, roughness: 0.25 }),
      darkJointMat: this.stylized(0x1e293b, { metalness: 0.75, roughness: 0.32 }),
      emeraldMat: this.stylized(isArcane ? 0x581c87 : isSniper ? 0x7f1d1d : isBruiser ? 0x7c2d12 : 0x064e3b, { roughness: 0.52 }),
      glowHex: isArcane ? 0xa855f7 : isSniper ? 0xef4444 : isBruiser ? 0xf97316 : 0x10b981
    };
    set.eyeMat = new THREE.MeshBasicMaterial({ color: set.glowHex });
    CharacterBuilder._doombotMats.set(variant, set);
    return set;
  }

  static buildDoombotMesh(variant = 'vanguard') {
    const root = new THREE.Group();
    const isArcane = variant === 'arcane';
    const isSniper = variant === 'sniper';
    const isBruiser = variant === 'bruiser';

    const shared = this.doombotMaterials(variant);
    const steelMat = shared.steelMat;
    const darkJointMat = shared.darkJointMat;
    const emeraldMat = shared.emeraldMat;
    const glowHex = shared.glowHex;
    const eyeMat = shared.eyeMat;

    const hips = new THREE.Group();
    hips.position.y = 1.04;
    root.add(hips);
    const spine = new THREE.Group();
    hips.add(spine);
    const chest = new THREE.Group();
    chest.position.y = 0.34;
    spine.add(chest);
    const neck = new THREE.Group();
    neck.position.y = 0.42;
    chest.add(neck);
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.13;
    neck.add(headGroup);

    const sc = isBruiser ? 1.18 : isSniper ? 0.92 : 1.0;

    this.addOutlined(hips, SculptGeo.cartoonLoft([
      { y: -0.10, rx: 0.16 * sc, rz: 0.13 * sc },
      { y: 0.24,  rx: 0.20 * sc, rz: 0.15 * sc }
    ], 8), darkJointMat, 0.011);

    this.addOutlined(chest, SculptGeo.cartoonLoft([
      { y: -0.22, rx: 0.19 * sc, rz: 0.14 * sc },
      { y: 0.22,  rx: 0.29 * sc, rz: 0.19 * sc },
      { y: 0.42,  rx: 0.31 * sc, rz: 0.18 * sc }
    ], 8), steelMat, 0.012);

    const tabard = this.addOutlined(chest, new THREE.BoxGeometry(0.32 * sc, 0.54, 0.28 * sc), emeraldMat, 0.009);
    tabard.position.y = 0.12;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), eyeMat);
    core.scale.set(1, 1, 0.4);
    core.position.set(0, 0.22, 0.19 * sc);
    chest.add(core);

    this.addOutlined(headGroup, SculptGeo.heroHead(0.95), steelMat, 0.011);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.042, 0.05), eyeMat);
    visor.position.set(0, 0.045, 0.175);
    headGroup.add(visor);

    this.addOutlined(headGroup, SculptGeo.cartoonLoft([
      { y: -0.02, rx: 0.195, rz: 0.205, oz: -0.02 },
      { y: 0.22,  rx: 0.135, rz: 0.145, oz: -0.02 }
    ], 8), emeraldMat, 0.01);

    const armL = this.createLimb({ noHand: true, upperLen: 0.34, lowerLen: 0.32, rTop: 0.095 * sc, rMid: 0.078 * sc, rBot: 0.062 * sc, upperMat: darkJointMat, lowerMat: steelMat });
    armL.root.position.set(-0.37 * sc, 0.36, 0);
    chest.add(armL.root);

    const armR = this.createLimb({ noHand: true, upperLen: 0.34, lowerLen: 0.32, rTop: 0.095 * sc, rMid: 0.078 * sc, rBot: 0.062 * sc, upperMat: darkJointMat, lowerMat: steelMat });
    armR.root.position.set(0.37 * sc, 0.36, 0);
    chest.add(armR.root);

    const barrel = this.addOutlined(armR.tip, new THREE.CylinderGeometry(0.042, 0.058, 0.46, 6), darkJointMat, 0.008);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.05, 0.21);

    const legL = this.createLimb({ isLeg: true, upperLen: 0.46, lowerLen: 0.44, rTop: 0.118 * sc, rMid: 0.092 * sc, rBot: 0.074 * sc, upperMat: darkJointMat, lowerMat: steelMat });
    legL.root.position.set(-0.145 * sc, -0.06, 0);
    hips.add(legL.root);

    const legR = this.createLimb({ isLeg: true, upperLen: 0.46, lowerLen: 0.44, rTop: 0.118 * sc, rMid: 0.092 * sc, rBot: 0.074 * sc, upperMat: darkJointMat, lowerMat: steelMat });
    legR.root.position.set(0.145 * sc, -0.06, 0);
    hips.add(legR.root);

    const hpBarBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x090b15, side: THREE.DoubleSide })
    );
    hpBarBg.position.set(0, 2.35 * sc, 0);
    const hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.10, 0.075),
      new THREE.MeshBasicMaterial({ color: glowHex, side: THREE.DoubleSide })
    );
    hpBarFill.position.z = 0.01;
    hpBarBg.add(hpBarFill);
    root.add(hpBarBg);

    root.scale.setScalar(isBruiser ? 1.18 : 1.04);
    root.userData = {
      heroId: 'doombot',
      variant,
      attackTimer: 0,
      windupType: null,
      hpBarBg,
      hpBarFill,
      parts: {
        hips, spine, chest, neck, head: headGroup,
        armL, armR, legL, legR,
        handL: armL.tip, handR: armR.tip
      }
    };
    return root;
  }

  static playPowerAnim(mesh, id, duration = 0.55) {
    if (!mesh || !mesh.userData) return;
    mesh.userData.powerAnim = { id, timer: duration, duration };
  }

  // ==========================================================================
  // DAMPED ACTION-RPG SKELETAL ANIMATION + SWIMMING + PER-POWER CHOREOGRAPHY
  // ==========================================================================
  static animateCharacter(mesh, delta, isMoving, isGrounded, time, bank = 0) {
    if (!mesh || !mesh.userData) return;
    const ud = mesh.userData;
    const dt = Math.min(delta || 0.016, 0.05);

    if (ud.orbsGroup) ud.orbsGroup.rotation.y += dt * 1.45;
    if (ud.timeRingsGroup) {
      ud.timeRingsGroup.children.forEach((r, i) => {
        r.rotation.z += dt * (i % 2 === 0 ? 1.8 : -2.3);
        r.rotation.x += dt * 0.7;
      });
    }

    const p = ud.parts;
    if (!p || !p.hips) return;

    const hid = ud.heroId || 'default';
    const rawSpeed = ud.moveSpeedRatio !== undefined
      ? THREE.MathUtils.clamp(ud.moveSpeedRatio, 0, 1.35)
      : (isMoving ? 1.0 : 0.0);
    ud._speedSmooth = THREE.MathUtils.lerp(ud._speedSmooth || 0, rawSpeed, 1 - Math.exp(-10 * dt));
    const speedRatio = ud._speedSmooth;
    const animSpeed = ud.isSwimming
      ? (isMoving ? 8.2 : 3.0)
      : (isMoving ? (4.6 + speedRatio * 7.6) : 2.2);
    ud._animPhase = (ud._animPhase || 0) + dt * animSpeed;
    const onGroundMove = (isMoving && isGrounded && !ud.isFlying && !ud.isSwinging && !ud.isSwimming) ? 1 : 0;
    const prevMoveW = ud._moveW || 0;
    if (prevMoveW > 0.35 && onGroundMove === 0 && !ud.isSwimming) {
      ud._stopSettle = 1.0;
      ud._stopForwardVel = prevMoveW;
    }
    ud._moveW = THREE.MathUtils.lerp(prevMoveW, onGroundMove, 1 - Math.exp(-12 * dt));
    ud._stopSettle = Math.max(0, (ud._stopSettle || 0) - dt * 4.2);
    if (ud._wasAir && isGrounded && !ud.isSwimming) ud._landSquash = 1.0;
    ud._wasAir = !isGrounded;
    ud._landSquash = Math.max(0, (ud._landSquash || 0) - dt * 5.0);
    if (ud.jumpSquashTimer > 0) ud.jumpSquashTimer = Math.max(0, ud.jumpSquashTimer - dt * 10);
    if (ud.doubleJumpFlip > 0) ud.doubleJumpFlip = Math.max(0, ud.doubleJumpFlip - dt * 2.2);
    if (ud.swingReleaseFlip > 0) ud.swingReleaseFlip = Math.max(0, ud.swingReleaseFlip - dt * 2.2);

    const t = {
      hipX: 0, hipY: 1.10, hipRx: 0, hipRy: 0, hipRz: 0,
      spRx: 0, spRy: 0, spRz: 0, chRx: 0, chRy: 0, chRz: 0, hdRx: 0, hdRy: 0, hdRz: 0,
      aLRx: 0, aLRy: 0, aLRz: -0.18, aLJx: -0.24,
      aRRx: 0, aRRy: 0, aRRz: 0.18,  aRJx: -0.24,
      lLRx: 0, lLRz: -0.07, lLJx: 0.04,
      lRRx: 0, lRRz: 0.07,  lRJx: 0.04,
      footPitchL: 0, footPitchR: 0
    };

    const w = ud._moveW;
    const idle = 1 - w;
    const breath = Math.sin(time * 2.5);

    // 1. Hero-Specific Grounded Stances / Crouch / Slide + Deceleration Braking Settle
    if (isGrounded && !ud.isFlying && !ud.isSwinging && !ud.isSwimming && !ud.staggered) {
      if (ud.isSliding) {
        // High-Speed Low-Profile Kinetic Slide
        t.hipY = 0.44;
        t.hipRx = -0.24;
        t.spRx = -0.38;
        t.chRx = -0.16;
        t.hdRx = 0.44;
        t.lLRx = -1.35;
        t.lLJx = 0.05;
        t.lLRz = -0.16;
        t.footPitchL = 0.48;
        t.lRRx = 0.72;
        t.lRJx = 1.58;
        t.lRRz = 0.24;
        t.footPitchR = -0.36;
        t.aRRx = 0.62;
        t.aRRz = 0.44;
        t.aRJx = -0.35;
        t.aLRx = -0.95;
        t.aLRz = -0.38;
        t.aLJx = -0.85;
      } else if (ud.isCrouching) {
        if (w > 0.01) {
          // Tactical Crouch Walk
          const phase = ud._animPhase;
          const strideL = -Math.sin(phase);
          const strideR = -Math.sin(phase + Math.PI);
          const swingL = Math.max(0, -Math.cos(phase));
          const swingR = Math.max(0, -Math.cos(phase + Math.PI));
          t.hipY = 0.62 + Math.sin(phase * 2.0) * 0.02;
          t.hipRy = -strideL * 0.12;
          t.spRx = 0.46;
          t.chRx = 0.20;
          t.hdRx = -0.40;
          t.lLRx = -0.92 + strideL * 0.30;
          t.lLJx = 1.82 + swingL * 0.36;
          t.lLRz = -0.18;
          t.lRRx = -0.92 + strideR * 0.30;
          t.lRJx = 1.82 + swingR * 0.36;
          t.lRRz = 0.18;
          t.aLRx = -0.62 + strideR * 0.28;
          t.aLJx = -1.15;
          t.aLRz = -0.35;
          t.aRRx = -0.62 + strideL * 0.28;
          t.aRJx = -1.15;
          t.aRRz = 0.35;
          t.footPitchL = 0.38;
          t.footPitchR = 0.38;
        } else {
          // Stealth Crouch Idle
          t.hipY = 0.62 + breath * 0.012;
          t.spRx = 0.44;
          t.chRx = 0.18;
          t.hdRx = -0.38;
          t.lLRx = -0.96;
          t.lLJx = 1.88;
          t.lLRz = -0.18;
          t.lRRx = -0.96;
          t.lRJx = 1.88;
          t.lRRz = 0.18;
          t.aLRx = -0.65;
          t.aLRz = -0.36;
          t.aLJx = -1.18;
          t.aRRx = -0.65;
          t.aRRz = 0.36;
          t.aRJx = -1.18;
          t.footPitchL = 0.42;
          t.footPitchR = 0.42;
        }
      } else if (ud.seatedOnThrone) {
        const rise = ud.throneRiseProgress || 0.0;
        t.hipY = THREE.MathUtils.lerp(0.55, 1.14, rise);
        t.spRx = THREE.MathUtils.lerp(0.14 * Math.sin(rise * Math.PI), -0.04, rise);
        t.lLRx = THREE.MathUtils.lerp(-1.54, 0.08, rise);
        t.lLJx = THREE.MathUtils.lerp(1.54, 0.22, rise);
        t.lLRz = THREE.MathUtils.lerp(-0.16, -0.09, rise);
        t.lRRx = THREE.MathUtils.lerp(-1.54, -0.10, rise);
        t.lRJx = THREE.MathUtils.lerp(1.54, 0.26, rise);
        t.lRRz = THREE.MathUtils.lerp(0.16, 0.09, rise);
        t.aLRx = THREE.MathUtils.lerp(-0.85, -0.42, rise);
        t.aLJx = THREE.MathUtils.lerp(-0.95, -0.58, rise);
        t.aLRz = THREE.MathUtils.lerp(-0.45, -0.28, rise);
        t.aRRx = THREE.MathUtils.lerp(-0.85, -0.42, rise);
        t.aRJx = THREE.MathUtils.lerp(-0.95, -0.58, rise);
        t.aRRz = THREE.MathUtils.lerp(0.45, 0.28, rise);
      } else if (hid === 'spider_man') {
        t.hipY = 1.02 + breath * 0.02 * idle;
        t.spRx = 0.22 * idle; t.chRy = 0.22 * idle; t.hdRx = -0.16 * idle; t.hdRy = -0.18 * idle;
        t.lLRx = -0.34 * idle; t.lLJx = 0.56 * idle; t.lLRz = -0.13;
        t.lRRx = 0.18 * idle;  t.lRJx = 0.36 * idle; t.lRRz = 0.13;
        t.aRRx = -0.78 * idle; t.aRJx = -0.45 * idle; t.aRRz = 0.26;
        t.aLRx = 0.28 * idle;  t.aLJx = -0.68 * idle; t.aLRz = -0.34;
      } else if (hid === 'iron_man' || hid === 'doctor_strange' || hid === 'scarlet_witch' || hid === 'the_void' || hid === 'magneto') {
        t.hipY = 1.16 + Math.sin(time * 2.8) * 0.045 * idle;
        t.spRx = -0.04 * idle;
        t.lLRx = 0.06 * idle;  t.lLJx = 0.18 * idle; t.lLRz = -0.09;
        t.lRRx = -0.12 * idle; t.lRJx = 0.28 * idle; t.lRRz = 0.09;
        t.aLRx = -0.36 * idle; t.aLJx = -0.60 * idle; t.aLRz = -0.28;
        t.aRRx = -0.46 * idle; t.aRJx = -0.52 * idle; t.aRRz = 0.28;
      } else if (hid === 'wolverine' || hid === 'black_panther') {
        t.hipY = 1.04 + breath * 0.018 * idle;
        t.spRx = 0.22 * idle; t.hdRx = -0.16 * idle;
        t.lLRx = -0.28 * idle; t.lLJx = 0.44 * idle; t.lLRz = -0.12;
        t.lRRx = 0.20 * idle;  t.lRJx = 0.30 * idle; t.lRRz = 0.12;
        t.aLRx = -0.66 * idle; t.aLJx = -0.78 * idle; t.aLRz = -0.32;
        t.aRRx = -0.72 * idle; t.aRJx = -0.70 * idle; t.aRRz = 0.32;
      } else if (hid === 'doctor_doom') {
        t.hipY = 1.14 + breath * 0.014 * idle;
        t.spRx = -0.04 * idle; t.chRx = -0.06 * idle; t.hdRx = -0.10 * idle;
        t.lLRx = -0.08 * idle; t.lLJx = 0.14 * idle; t.lLRz = -0.12;
        t.lRRx = 0.08 * idle;  t.lRJx = 0.14 * idle; t.lRRz = 0.12;
        if (ud.cinematicPose === 'doomsday_trailer' || ud.bossIntroTimer > 0) {
          t.aLRx = -0.20; t.aLRz = -0.76; t.aLJx = -0.16;
          t.aRRx = -0.20; t.aRRz = 0.76;  t.aRJx = -0.16;
        } else {
          t.aLRx = -0.36 * idle; t.aLJx = -0.52 * idle; t.aLRz = -0.22;
          t.aRRx = -0.36 * idle; t.aRJx = -0.52 * idle; t.aRRz = 0.22;
        }
      } else {
        t.hipY = 1.10 + breath * 0.016 * idle;
        t.hipRy = 0.14 * idle; t.chRy = -0.12 * idle;
        t.lLRx = -0.12 * idle; t.lLJx = 0.20 * idle; t.lLRz = -0.10;
        t.lRRx = 0.14 * idle;  t.lRJx = 0.16 * idle; t.lRRz = 0.10;
        t.aLRx = -0.44 * idle; t.aLJx = -0.68 * idle; t.aLRz = -0.26;
        t.aRRx = -0.24 * idle; t.aRJx = -0.42 * idle; t.aRRz = 0.26;
      }

      if (ud._stopSettle > 0.01 && !isMoving && !ud.isCrouching && !ud.isSliding) {
        const st = Math.sin(ud._stopSettle * Math.PI) * (ud._stopForwardVel || 1.0);
        // Frenagem com joelhos absorvendo o impacto: o quadril desce, mas os pés continuam no chão.
        t.hipY -= 0.03 * st;
        t.spRx += 0.16 * st;
        t.chRx += 0.08 * st;
        t.lLRx -= 0.12 * st;
        t.lRRx -= 0.10 * st;
        t.lLJx += 0.45 * st;
        t.lRJx += 0.40 * st;
        t.aLRx -= 0.18 * st;
        t.aRRx += 0.14 * st;
      }
    }

    // 2. Pro Biomechanical Locomotion Cycle (Figure-8 Pelvis Sway, True Elbow Pump, Foot Roll, Dynamic Banking & Hero Sprints)
    if (w > 0.01 && !ud.isCrouching && !ud.isSliding) {
      const phase = ud._animPhase;
      const spdN = Math.max(0.20, speedRatio);
      const strideL = -Math.sin(phase);
      const strideR = -Math.sin(phase + Math.PI);
      const swingL = Math.max(0, -Math.cos(phase));
      const swingR = Math.max(0, -Math.cos(phase + Math.PI));
      const stanceL = Math.max(0, Math.cos(phase)) * (1.0 - Math.abs(strideL));
      const stanceR = Math.max(0, Math.cos(phase + Math.PI)) * (1.0 - Math.abs(strideR));

      // Speed modulation parameters: Walk (spdN < 0.45) -> Jog (0.45-0.95) -> Sprint (>0.95)
      const isWalk = spdN < 0.45;
      const isSprint = spdN >= 0.95;
      const vertAmp = isWalk ? 0.05 : (isSprint ? 0.105 : 0.075);
      const swayAmp = isWalk ? 0.024 : (isSprint ? 0.046 : 0.036);
      const thighAmp = isWalk ? 0.35 : (isSprint ? 0.88 : 0.44 + 0.38 * spdN);
      const armAmp = isWalk ? 0.32 : (isSprint ? 0.92 : 0.44 + 0.38 * spdN);
      const fwdLean = isWalk ? 0.06 : (isSprint ? 0.34 : 0.13 + 0.14 * spdN);

      // Double-frequency vertical bob: the pelvis only drops at double support (legs spread),
      // never above the straight-leg height, so the boots never float or sink through the floor.
      const landSq = ud._landSquash || 0;
      t.hipX += Math.sin(phase) * swayAmp * w;
      t.hipY -= ((0.5 - 0.5 * Math.cos(phase * 2.0)) * vertAmp + landSq * 0.16) * w;
      // Landing absorption: knees and thighs bend to keep the feet planted while the hips drop.
      t.lLRx -= landSq * 0.45 * w; t.lRRx -= landSq * 0.45 * w;
      t.lLJx += landSq * 1.10 * w; t.lRJx += landSq * 1.10 * w;

      // Pelvis twist & roll follows advancing leg; spine & chest counter-rotate smoothly
      const strafe = THREE.MathUtils.clamp(ud.strafeX || 0, -1, 1);
      t.hipRy += (-strideL * (isWalk ? 0.10 : 0.18) + strafe * 0.18) * w;
      t.hipRz += (Math.sin(phase) * 0.065 - strafe * 0.08) * w;
      t.spRy += strideL * 0.12 * w;
      t.chRy += (strideL * (isWalk ? 0.12 : 0.22) - strafe * 0.15) * w;

      // Forward drive lean + natural cornering bank from turnRate/bank (Athlete Cornering Tilt)
      const turnBank = THREE.MathUtils.clamp((bank || 0) * 0.42 + (ud.turnRate || 0) * 0.075, -0.42, 0.42);
      t.spRx += fwdLean * w;
      t.chRx += (fwdLean * 0.42) * w;
      t.spRz += (turnBank * 1.05 + strafe * 0.08) * w;
      t.hipRz += turnBank * 0.65 * w;
      t.chRz += turnBank * 0.55 * w;

      // Leg flexion/extension & ankle roll + lateral stride clearance
      t.lLRx += strideL * thighAmp * w;
      t.lRRx += strideR * thighAmp * w;
      const kneeLift = isSprint ? 1.68 : (isWalk ? 0.95 : 1.38);
      t.lLJx += (0.08 + swingL * kneeLift + stanceL * 0.20) * w;
      t.lRJx += (0.08 + swingR * kneeLift + stanceR * 0.20) * w;
      t.lLRz = -0.07 - swingL * 0.03 * w + Math.max(0, -strafe) * 0.10 * w;
      t.lRRz = 0.07 + swingR * 0.03 * w - Math.max(0, strafe) * 0.10 * w;

      // Organic foot roll: heel strike -> plant -> toe push-off
      const strikeL = Math.max(0, -strideL) * (isWalk ? 0.18 : 0.28);
      const pushL = Math.max(0, strideL) * (isSprint ? 0.58 : 0.42);
      const strikeR = Math.max(0, -strideR) * (isWalk ? 0.18 : 0.28);
      const pushR = Math.max(0, strideR) * (isSprint ? 0.58 : 0.42);
      t.footPitchL = (pushL - strikeL) * w;
      t.footPitchR = (pushR - strikeR) * w;

      // Contralateral arm drive: elbow bends sharply on FORWARD swing, extends on BACK swing
      const armSwingL = -strideL * armAmp;
      const armSwingR = -strideR * armAmp;
      t.aLRx += armSwingL * w;
      t.aRRx += armSwingR * w;
      t.aLJx = THREE.MathUtils.lerp(t.aLJx, -0.32 + Math.min(0, armSwingL) * (isSprint ? 1.05 : 0.75), w);
      t.aRJx = THREE.MathUtils.lerp(t.aRJx, -0.32 + Math.min(0, armSwingR) * (isSprint ? 1.05 : 0.75), w);
      t.aLRy = Math.max(0, -armSwingL) * 0.22 * w;
      t.aRRy = -Math.max(0, -armSwingR) * 0.22 * w;
      t.aLRz = -0.22 - Math.max(0, armSwingL) * 0.15 * w;
      t.aRRz = 0.22 + Math.max(0, armSwingR) * 0.15 * w;

      // Reflexive head horizon stabilization (compensates spine and bank)
      t.hdRx += (-0.08 - t.spRx * 0.65) * w;
      t.hdRy += (-t.chRy * 0.58) * w;
      t.hdRz += -turnBank * 0.65 * w;

      // Hero-Specific Pro Locomotion Signatures (Bespoke Signatures for All 9 Heroes)
      if (hid === 'spider_man') {
        // Homem-Aranha: Centro de massa rebaixado, postura ágil e flexível de aracnídeo,
        // passadas elásticas na ponta dos pés, cotovelos flexionados em prontidão acrobática com punhos soltos na altura do quadril
        t.hipY -= 0.02 * w;
        t.spRx += 0.24 * w;
        t.aLJx = THREE.MathUtils.lerp(t.aLJx, -1.25, w * 0.85);
        t.aRJx = THREE.MathUtils.lerp(t.aRJx, -1.25, w * 0.85);
        t.aLRz = THREE.MathUtils.lerp(t.aLRz, -0.32, w * 0.85);
        t.aRRz = THREE.MathUtils.lerp(t.aRRz, 0.32, w * 0.85);
        t.lLJx += 0.24 * w;
        t.lRJx += 0.24 * w;
      } else if (hid === 'iron_man') {
        if (spdN > 0.72) {
          // Sprint Skim: propulsores nos pés sustentando um vôo rasante rente ao solo
          const skim = Math.min(1, (spdN - 0.72) * 2.8) * w;
          t.hipY += 0.16 * skim;
          t.spRx = THREE.MathUtils.lerp(t.spRx, 0.42, skim);
          t.hdRx = THREE.MathUtils.lerp(t.hdRx, -0.42, skim);
          t.aLRx = THREE.MathUtils.lerp(t.aLRx, 0.65, skim); t.aLRz = THREE.MathUtils.lerp(t.aLRz, -0.32, skim);
          t.aRRx = THREE.MathUtils.lerp(t.aRRx, 0.65, skim); t.aRRz = THREE.MathUtils.lerp(t.aRRz, 0.32, skim);
          t.lLRx = THREE.MathUtils.lerp(t.lLRx, 0.22, skim); t.lLJx = THREE.MathUtils.lerp(t.lLJx, 0.16, skim);
          t.lRRx = THREE.MathUtils.lerp(t.lRRx, 0.14, skim); t.lRJx = THREE.MathUtils.lerp(t.lRJx, 0.26, skim);
        } else {
          // Marcha mecânica pesada e imponente, peito do Reator Arc expandido e servos firmes
          t.chRx -= 0.08 * w;
          t.aLRz = THREE.MathUtils.lerp(t.aLRz, -0.28, w * 0.8);
          t.aRRz = THREE.MathUtils.lerp(t.aRRz, 0.28, w * 0.8);
          t.aLRy = 0.25 * w;
          t.aRRy = -0.25 * w;
        }
      } else if (hid === 'thor') {
        // Thor: Postura colossal de Deus Nórdico, passadas largas que estremecem a terra,
        // braço direito segurando firmemente o cabo do Mjolnir com inércia marcial, braço esquerdo em punho cerrado heroico
        t.lLRz -= 0.08 * w;
        t.lRRz += 0.08 * w;
        t.chRx -= 0.06 * w;
        // Mjolnir pesado no braço direito: balanço tático controlado
        t.aRRx = THREE.MathUtils.lerp(t.aRRx, -0.35 + armSwingR * 0.45, w * 0.85);
        t.aRJx = THREE.MathUtils.lerp(t.aRJx, -0.45, w * 0.85);
        t.aRRz = THREE.MathUtils.lerp(t.aRRz, 0.36, w * 0.85);
        // Braço esquerdo firme em punho de guerreiro
        t.aLRx = THREE.MathUtils.lerp(t.aLRx, armSwingL * 1.15, w * 0.85);
        t.aLJx = THREE.MathUtils.lerp(t.aLJx, -0.65, w * 0.85);
      } else if (hid === 'doctor_strange') {
        if (spdN > 0.68) {
          // Gliding dimensional com manto de levitação
          const glide = Math.min(1, (spdN - 0.68) * 2.4) * w;
          t.hipY += (0.18 + Math.sin(time * 4.5) * 0.04) * glide;
          t.lLRx = THREE.MathUtils.lerp(t.lLRx, 0.24, glide * 0.7);
          t.lRRx = THREE.MathUtils.lerp(t.lRRx, -0.08, glide * 0.7);
          t.lRJx = THREE.MathUtils.lerp(t.lRJx, 0.42, glide * 0.7);
        } else {
          // Andar meditativo e aristocrático, passos serenos e mãos tecendo sutis mudras arcanos no ar
          t.chRx -= 0.04 * w;
          t.aLRx = THREE.MathUtils.lerp(t.aLRx, -0.95 + Math.sin(time * 3.2) * 0.12, w * 0.85);
          t.aRRx = THREE.MathUtils.lerp(t.aRRx, -0.95 - Math.sin(time * 3.2) * 0.12, w * 0.85);
          t.aLJx = THREE.MathUtils.lerp(t.aLJx, -1.22, w * 0.85);
          t.aRJx = THREE.MathUtils.lerp(t.aRJx, -1.22, w * 0.85);
          t.aLRz = THREE.MathUtils.lerp(t.aLRz, -0.32, w * 0.85);
          t.aRRz = THREE.MathUtils.lerp(t.aRRz, 0.32, w * 0.85);
        }
      } else if (hid === 'black_panther') {
        // Pantera Negra: Marcha predatória felina e rasteira, tronco curvado para frente em caça,
        // passos silenciosos e garras de vibranium curvadas e expostas
        t.hipY -= 0.02 * w;
        t.spRx += 0.30 * w;
        t.chRx += 0.12 * w;
        t.hdRx -= 0.22 * w;
        t.aLRz -= 0.26 * w;
        t.aRRz += 0.26 * w;
        t.aLJx = THREE.MathUtils.lerp(t.aLJx, -1.15, w * 0.85);
        t.aRJx = THREE.MathUtils.lerp(t.aRJx, -1.15, w * 0.85);
        t.lLJx += 0.28 * w;
        t.lRJx += 0.28 * w;
      } else if (hid === 'captain_america') {
        // Capitão América: Marcha marcial impecável de infantaria, peito estufado,
        // braço esquerdo sustentando firmemente o Escudo de Vibranium empunhado em guarda tática, braço direito com punho cerrado
        t.spRx = THREE.MathUtils.lerp(t.spRx, 0.08, w * 0.75);
        t.chRx = THREE.MathUtils.lerp(t.chRx, -0.06, w * 0.75);
        // Braço esquerdo trava o escudo junto ao flanco/peitoral
        t.aLRx = THREE.MathUtils.lerp(t.aLRx, -0.78, w * 0.85);
        t.aLJx = THREE.MathUtils.lerp(t.aLJx, -1.25, w * 0.85);
        t.aLRz = THREE.MathUtils.lerp(t.aLRz, -0.22, w * 0.85);
        // Braço direito marcha cadenciada com punho militar
        t.aRRx = THREE.MathUtils.lerp(t.aRRx, armSwingR * 1.25, w * 0.85);
        t.aRJx = THREE.MathUtils.lerp(t.aRJx, -0.65, w * 0.85);
      } else if (hid === 'wolverine') {
        // Wolverine: Andar corcunda, visceral, raivoso e animalesco de Logan, base pesada e aberta,
        // cabeça projetada farejando a presa e garras de adamantium apontadas para frente
        t.hipY -= 0.02 * w;
        t.spRx += 0.34 * w;
        t.chRx += 0.14 * w;
        t.hdRx -= 0.24 * w;
        t.aLRz -= 0.32 * w;
        t.aRRz += 0.32 * w;
        t.aLJx = THREE.MathUtils.lerp(t.aLJx, -0.92, w * 0.85);
        t.aRJx = THREE.MathUtils.lerp(t.aRJx, -0.92, w * 0.85);
        t.lLJx += 0.30 * w;
        t.lRJx += 0.30 * w;
        t.lLRz -= 0.08 * w;
        t.lRRz += 0.08 * w;
      } else if (hid === 'scarlet_witch') {
        if (spdN > 0.68) {
          // Flutuação espectral de sprint
          const glide = Math.min(1, (spdN - 0.68) * 2.4) * w;
          t.hipY += (0.18 + Math.sin(time * 4.8) * 0.05) * glide;
          t.lLRx = THREE.MathUtils.lerp(t.lLRx, 0.22, glide * 0.7);
          t.lRRx = THREE.MathUtils.lerp(t.lRRx, -0.06, glide * 0.7);
          t.lRJx = THREE.MathUtils.lerp(t.lRJx, 0.45, glide * 0.7);
        } else {
          // Caminhada espectral perturbadora da Magia do Caos: passos etéreos e braços ondulando em fluxos caóticos
          t.hipY += Math.sin(time * 3.5) * 0.02 * w;
          t.aLRx = THREE.MathUtils.lerp(t.aLRx, -0.55 + Math.sin(time * 3.6) * 0.22, w * 0.85);
          t.aRRx = THREE.MathUtils.lerp(t.aRRx, -0.55 - Math.sin(time * 3.6) * 0.22, w * 0.85);
          t.aLRz = -0.55 + Math.cos(time * 3.6) * 0.18;
          t.aRRz = 0.55 - Math.cos(time * 3.6) * 0.18;
          t.aLJx = -0.65;
          t.aRJx = -0.65;
        }
      } else if (hid === 'reed_richards') {
        // Senhor Fantástico: Passadas elásticas alongadas com leve recuo de borracha nos joelhos e tornozelos,
        // cabeça ligeiramente inclinada em reflexão científica
        t.spRx = THREE.MathUtils.lerp(t.spRx, 0.10, w * 0.75);
        t.hdRz = 0.12 * w;
        t.aLRx = THREE.MathUtils.lerp(t.aLRx, armSwingL * 1.15, w * 0.8);
        t.aRRx = THREE.MathUtils.lerp(t.aRRx, armSwingR * 1.15, w * 0.8);
      }
    }

    // 2B. Realistic Water Swimming & Treading-Water Physics Animation
    if (ud.isSwimming && !ud.isFlying && !ud.isSwinging) {
      const sw = Math.sin(ud._animPhase);
      const cw = Math.cos(ud._animPhase);
      if (isMoving) {
        t.hipY = 1.02 + cw * 0.05;
        t.hipRx = 0.96;
        t.hipRz = sw * 0.12;
        t.spRx = 0.22;
        t.chRy = sw * 0.28;
        t.hdRx = -0.94;
        t.aLRx = -1.65 + sw * 1.15; t.aLRz = -0.35 - Math.max(0, sw) * 0.45; t.aLJx = -0.32;
        t.aRRx = -1.65 - sw * 1.15; t.aRRz = 0.35 + Math.max(0, -sw) * 0.45;  t.aRJx = -0.32;
        t.lLRx = sw * 0.55; t.lLJx = Math.max(0, -sw) * 0.55; t.lLRz = -0.09;
        t.lRRx = -sw * 0.55; t.lRJx = Math.max(0, sw) * 0.55; t.lRRz = 0.09;
      } else {
        t.hipY = 0.95 + Math.sin(time * 2.6) * 0.06;
        t.spRx = 0.14;
        t.hdRx = -0.14;
        t.aLRx = -0.75 + Math.sin(time * 3.0) * 0.22; t.aLRz = -0.55 - Math.cos(time * 3.0) * 0.25; t.aLJx = -0.5;
        t.aRRx = -0.75 - Math.sin(time * 3.0) * 0.22; t.aRRz = 0.55 + Math.cos(time * 3.0) * 0.25;  t.aRJx = -0.5;
        t.lLRx = Math.sin(time * 3.4) * 0.42; t.lLJx = 0.52; t.lLRz = -0.11;
        t.lRRx = -Math.sin(time * 3.4) * 0.42; t.lRJx = 0.52; t.lRRz = 0.11;
      }
    }

    // 3. Dynamic Airborne Arcs (Jump Anticipation, Double-Jump Flip Variations, Apex, Falling Tuck & Land Compression)
    if (ud.jumpSquashTimer > 0) {
      const jsq = ud.jumpSquashTimer / 0.09;
      t.hipY -= 0.22 * jsq;
      t.lLJx += 0.68 * jsq;
      t.lRJx += 0.68 * jsq;
      t.spRx += 0.28 * jsq;
      t.aLRx -= 0.42 * jsq;
      t.aRRx -= 0.42 * jsq;
    }

    if (ud.doubleJumpFlip > 0) {
      const flipU = 1.0 - (ud.doubleJumpFlip / 0.52);
      const flipSin = Math.sin(flipU * Math.PI);
      const style = ud.doubleJumpStyle || 0;
      if (style === 1) {
        // Variação 1: Corkscrew Barrel Roll acrobático em 360°
        t.hipRy += flipU * Math.PI * 2.0;
        t.spRx += flipSin * 0.42;
        t.spRz += flipSin * 0.65;
      } else if (style === 2) {
        // Variação 2: Aerial Gainer / Salto mortal de costas com peito expandido
        t.hipRx -= flipU * Math.PI * 2.0;
        t.spRx -= flipSin * 0.45;
        t.chRx -= flipSin * 0.35;
      } else {
        // Variação 0: Salto mortal acrobático frontal com pernas recolhidas
        t.hipRx += flipU * Math.PI * 2.0;
        t.spRx += flipSin * 0.55;
      }
      t.hipY += flipSin * 0.38;
      t.lLRx = THREE.MathUtils.lerp(t.lLRx, -1.45, flipSin);
      t.lLJx = THREE.MathUtils.lerp(t.lLJx, 2.10, flipSin);
      t.lRRx = THREE.MathUtils.lerp(t.lRRx, -1.45, flipSin);
      t.lRJx = THREE.MathUtils.lerp(t.lRJx, 2.10, flipSin);
      t.aLRx = THREE.MathUtils.lerp(t.aLRx, -1.85, flipSin);
      t.aLJx = THREE.MathUtils.lerp(t.aLJx, -1.25, flipSin);
      t.aRRx = THREE.MathUtils.lerp(t.aRRx, -1.85, flipSin);
      t.aRJx = THREE.MathUtils.lerp(t.aRJx, -1.25, flipSin);
    }

    if (!isGrounded && !ud.isFlying && !ud.isSwinging && !ud.isSwimming && (ud.doubleJumpFlip || 0) <= 0) {
      const vv = ud.vertVel || 0;
      if (vv > 2.5) {
        // High-velocity Jump Rise: impulso vertical explosivo por arquétipo
        if (hid === 'spider_man') {
          t.spRx = 0.22;
          t.lLRx = -1.15; t.lLJx = 1.75;
          t.lRRx = -0.45; t.lRJx = 0.85;
          t.aLRx = -1.85; t.aLRz = -0.45; t.aLJx = -0.75;
          t.aRRx = -1.25; t.aRRz = 0.55;  t.aRJx = -0.95;
        } else if (hid === 'thor') {
          t.spRx = 0.08;
          t.aRRx = -2.85; t.aRRz = 0.22; t.aRJx = -0.15; // Mjolnir erguido puxando para cima
          t.aLRx = -0.65; t.aLRz = -0.45;
          t.lLRx = -0.75; t.lLJx = 1.25;
          t.lRRx = 0.22;  t.lRJx = 0.42;
        } else if (hid === 'iron_man') {
          t.spRx = 0.05;
          t.aLRx = 0.55; t.aLRz = -0.32; // Repulsores direcionados ao chão
          t.aRRx = 0.55; t.aRRz = 0.32;
          t.lLRx = 0.15; t.lLJx = 0.15;
          t.lRRx = 0.15; t.lRJx = 0.15;
          t.footPitchL = -0.55; t.footPitchR = -0.55;
        } else {
          t.spRx = 0.08;
          t.chRx = -0.08;
          t.lLRx = -0.86; t.lLJx = 1.35;
          t.lRRx = 0.22;  t.lRJx = 0.42;
          t.aLRx = -1.55; t.aLRz = -0.38;
          t.aRRx = -0.95; t.aRRz = 0.38;
        }
      } else if (vv >= -2.5) {
        // Jump Apex: silhueta heroica suspensa na gravidade zero
        t.spRx = 0.12;
        t.chRx = 0.04;
        t.lLRx = -0.58; t.lLJx = 1.08;
        t.lRRx = 0.16;  t.lRJx = 0.48;
        t.aLRx = -0.95; t.aLRz = -0.52;
        t.aRRx = -0.95; t.aRRz = 0.52;
      } else {
        // High-velocity Fall: queda aerodinâmica cortando o vento relativo
        t.spRx = 0.26;
        t.chRx = 0.12;
        t.hdRx = -0.28;
        t.lLRx = -0.32; t.lLJx = 0.65;
        t.lRRx = 0.22;  t.lRJx = 0.50;
        t.aLRx = -0.45; t.aLRz = -0.78;
        t.aRRx = -0.45; t.aRRz = 0.78;
      }
    }

    if (ud._landSquash > 0.01 && isGrounded && !ud.isSwimming) {
      const lsq = ud._landSquash;
      t.hipY -= 0.18 * lsq;
      t.spRx += 0.26 * lsq;
      t.lLJx += 0.55 * lsq;
      t.lRJx += 0.55 * lsq;
      t.aLRx -= 0.32 * lsq;
      t.aRRx -= 0.32 * lsq;
    }

    // 4. Hero-Specific Professional Fluid Flight Animations
    if (ud.isFlying) {
      const vv = ud.vertVel || 0;
      const pitchByVelY = THREE.MathUtils.clamp(-vv * 0.035, -0.45, 0.45);
      const turnBank = THREE.MathUtils.clamp((bank || 0) * 0.65 + (ud.turnRate || 0) * 0.10, -0.65, 0.65);

      if (hid === 'iron_man') {
        if (isMoving) {
          // Supersonic Jet Propulsion Flight (Homem de Ferro)
          const isSprintFly = ud.flyFast || speedRatio > 0.85;
          const bodyLean = isSprintFly ? 0.92 : 0.76;
          t.hipY = 1.12;
          t.spRx = bodyLean + pitchByVelY;
          t.chRx = 0.24;
          t.hdRx = -0.92 - pitchByVelY * 0.8;
          t.spRz = turnBank * 0.75;
          t.hipRz = turnBank;

          // Repulsor Palms apontados para trás gerando empuxo contínuo
          t.aLRx = 0.78; t.aLRz = -0.24; t.aLJx = -0.10;
          t.aRRx = 0.78; t.aRRz = 0.24;  t.aRJx = -0.10;

          // Pernas retas e alinhadas em flecha supersônica
          t.lLRx = 0.36; t.lLJx = 0.06; t.lLRz = -0.06; t.footPitchL = -0.58;
          t.lRRx = 0.36; t.lRJx = 0.06; t.lRRz = 0.06;  t.footPitchR = -0.58;
        } else {
          // Hover servo-mecânico com micro-pulsos de compensação
          const hoverBob = Math.sin(time * 3.5) * 0.045;
          t.hipY = 1.15 + hoverBob;
          t.spRx = 0.08;
          t.hdRx = -0.10;
          t.aLRx = 0.32; t.aLRz = -0.42; t.aLJx = -0.22;
          t.aRRx = 0.32; t.aRRz = 0.42;  t.aRJx = -0.22;
          t.lLRx = 0.12; t.lLJx = 0.22; t.lLRz = -0.08; t.footPitchL = -0.25;
          t.lRRx = -0.06; t.lRJx = 0.28; t.lRRz = 0.08; t.footPitchR = -0.25;
        }
      } else if (hid === 'thor') {
        if (isMoving) {
          // Thor: Deus do Trovão puxado pelo Mjolnir em ponta de lança
          t.spRx = 0.68 + pitchByVelY;
          t.chRx = 0.22;
          t.hdRx = -0.76 - pitchByVelY * 0.6;
          t.spRz = turnBank * 0.6;
          t.hipRz = turnBank * 0.85;

          // Braço direito estendido liderando a trajetória com o Mjolnir
          t.aRRx = -2.92; t.aRRy = -0.08; t.aRRz = 0.06; t.aRJx = -0.05;
          // Braço esquerdo mantido para trás em contra-peso aerodinâmico
          t.aLRx = 0.52;  t.aLRz = -0.68; t.aLJx = -0.38;

          // Silhueta poderosa de guerreiro (um joelho dobrado, perna oposta estendida)
          t.lLRx = 0.42;  t.lLJx = 0.58; t.lLRz = -0.12;
          t.lRRx = 0.18;  t.lRJx = 0.25; t.lRRz = 0.12;
        } else {
          // Hover do Deus da Tempestade
          const thBob = Math.sin(time * 2.8) * 0.04;
          t.hipY = 1.16 + thBob;
          t.spRx = 0.08;
          t.aRRx = -0.85; t.aRRz = 0.35; t.aRJx = -0.65;
          t.aLRx = -0.35; t.aLRz = -0.45; t.aLJx = -0.55;
          t.lLRx = -0.08; t.lLJx = 0.24; t.lLRz = -0.10;
          t.lRRx = 0.12;  t.lRJx = 0.32; t.lRRz = 0.10;
        }
      } else if (hid === 'doctor_strange') {
        // Doutor Estranho: Levitação mística nobre sustentada pelo Manto de Levitação
        const mysticFloat = Math.sin(time * 3.2);
        const mysticCos = Math.cos(time * 2.8);
        t.hipY = 1.18 + mysticFloat * 0.07;
        t.spRx = 0.22 + (isMoving ? 0.18 : 0) + pitchByVelY * 0.4;
        t.chRx = 0.08;
        t.hdRx = -0.22 - pitchByVelY * 0.3;
        t.spRz = turnBank * 0.5;
        t.hipRz = turnBank * 0.7;

        // Mãos tecendo círculos e mudras arcanos dinâmicos em tempo real
        t.aLRx = -0.92 + mysticFloat * 0.22;
        t.aLRz = -0.62 + mysticCos * 0.14;
        t.aLJx = -0.58;
        t.aRRx = -0.92 - mysticFloat * 0.22;
        t.aRRz = 0.62 - mysticCos * 0.14;
        t.aRJx = -0.58;

        // Pernas em drapeado elegante e semi-lótus assimétrico
        t.lLRx = 0.28 + Math.sin(time * 2.4) * 0.06;
        t.lLJx = 0.72;
        t.lLRz = -0.18;
        t.lRRx = -0.06 + Math.cos(time * 2.4) * 0.06;
        t.lRJx = 0.38;
        t.lRRz = 0.15;
      } else if (hid === 'scarlet_witch') {
        // Feiticeira Escarlate: Levitação espectral e perturbadora da Magia do Caos
        const chaosSin1 = Math.sin(time * 3.8);
        const chaosCos1 = Math.cos(time * 3.2);
        const chaosSin2 = Math.sin(time * 4.4 + 1.2);
        t.hipY = 1.20 + chaosSin1 * 0.08;
        t.spRx = 0.24 + (isMoving ? 0.22 : 0) + pitchByVelY * 0.45;
        t.chRx = 0.10;
        t.hdRx = -0.26 - pitchByVelY * 0.3;
        t.spRz = turnBank * 0.65;
        t.hipRz = turnBank * 0.85;

        // Braços ondulando em frequências assimétricas hipnóticas de hex mágico
        t.aLRx = -0.78 + chaosSin1 * 0.28;
        t.aLRz = -0.68 + chaosCos1 * 0.18;
        t.aLJx = -0.65 + chaosSin2 * 0.22;
        t.aRRx = -0.78 - chaosSin2 * 0.28;
        t.aRRz = 0.68 - chaosCos1 * 0.18;
        t.aRJx = -0.65 - chaosSin1 * 0.22;

        // Pés em ponta de bailarina mística descendente
        t.lLRx = 0.32 + chaosSin1 * 0.08;
        t.lLJx = 0.58;
        t.lLRz = -0.16;
        t.footPitchL = -0.45;
        t.lRRx = 0.12 - chaosSin1 * 0.08;
        t.lRJx = 0.42;
        t.lRRz = 0.16;
        t.footPitchR = -0.45;
      } else {
        // Universal / Chefes (Doctor Doom, The Void, Magneto)
        t.spRx = 0.45 + pitchByVelY;
        t.chRx = 0.16;
        t.hdRx = -0.48;
        t.hipRz = turnBank * 0.8;
        t.aLRx = -0.45; t.aLRz = -0.52; t.aLJx = -0.35;
        t.aRRx = -0.45; t.aRRz = 0.52;  t.aRJx = -0.35;
        t.lLRx = 0.22 + Math.sin(time * 4) * 0.05;
        t.lRRx = 0.10 + Math.cos(time * 4) * 0.05;
        t.lLJx = 0.35;
        t.lRJx = 0.45;
      }
    }

    // 5. Dynamic 3D Acrobatic Web-Swing Pose & Release Flip (Spider-Man)
    if (ud.isSwinging) {
      const swV = ud.swingVelocity || new THREE.Vector3();
      const isAscending = swV.y > 1.5;
      const isDiving = swV.y < -1.5;
      const pitch = THREE.MathUtils.clamp(-swV.y * 0.045, -0.68, 0.68);
      const bankSwing = THREE.MathUtils.clamp((ud.swingAnchorRel ? (ud.swingAnchorRel.x * 0.045) : 0), -0.52, 0.52);
      const isBoth = ud.swingArm === 'both';
      const isLeftArm = ud.swingArm === 'left';
      const swingStyle = (((ud.swingIndex || 1) - 1) % 7 + 7) % 7;
      const sway = Math.sin((ud._animPhase || 0) * 1.15);

      // IK analítico: converte a âncora para o espaço local do peito e alinha o braço
      // inteiro (ombro -> cotovelo -> punho) exatamente na direção da teia.
      mesh.updateMatrixWorld(true);
      const chest = p.chest;
      const localAnchor = ud.swingAnchor
        ? chest.worldToLocal(ud.swingAnchor.clone())
        : new THREE.Vector3(0, 4.0, 2.0);
      const downVec = new THREE.Vector3(0, -1, 0);
      const aimQ = new THREE.Quaternion();
      const aimE = new THREE.Euler();
      const aimArm = (arm, leftSide) => {
        const dir = localAnchor.clone().sub(arm.root.position);
        if (dir.lengthSq() < 0.0001) return;
        dir.normalize();
        aimQ.setFromUnitVectors(downVec, dir);
        aimE.setFromQuaternion(aimQ, 'XYZ');
        if (leftSide) {
          t.aLRx = aimE.x; t.aLRy = aimE.y; t.aLRz = aimE.z; t.aLJx = -0.03;
        } else {
          t.aRRx = aimE.x; t.aRRy = aimE.y; t.aRRz = aimE.z; t.aRJx = -0.03;
        }
      };

      t.hipY = 1.05 + (isAscending ? 0.16 : (isDiving ? -0.12 : 0));
      t.spRx = 0.32 + pitch;
      t.chRx = 0.18;
      t.spRz = bankSwing;
      t.hipRz = bankSwing * 0.65;
      t.hdRx = -0.28 - pitch * 0.55;
      t.hdRz = -bankSwing * 0.5;

      // Braço(s) de sustentação: mira IK exata na âncora
      if (isBoth) {
        aimArm(p.armL, true);
        aimArm(p.armR, false);
      } else if (isLeftArm) {
        aimArm(p.armL, true);
      } else {
        aimArm(p.armR, false);
      }

      // Braço livre: pose acrobática própria de cada estilo (sempre o lado oposto ao da teia)
      const freeLeft = !isLeftArm;
      const freeArm = (leftSide, rx, ry, rz, jx) => {
        if (leftSide) { t.aLRx = rx; t.aLRy = ry; t.aLRz = rz; t.aLJx = jx; }
        else { t.aRRx = rx; t.aRRy = ry; t.aRRz = rz; t.aRJx = jx; }
      };
      if (!isBoth) {
        if (swingStyle === 0) {
          // Clássico: braço livre aberto em arco estabilizador
          freeArm(freeLeft, 0.68, 0, freeLeft ? 0.85 : -0.85, -0.45);
        } else if (swingStyle === 2) {
          // Hang-time: mão livre perto da máscara
          freeArm(freeLeft, -1.25, 0, freeLeft ? 0.42 : -0.42, -1.45);
        } else if (swingStyle === 3) {
          // Torpedo: braço recolhido junto ao corpo
          freeArm(freeLeft, 0.95, 0, freeLeft ? 0.32 : -0.32, -0.12);
        } else if (swingStyle === 4) {
          // Tesoura: braço em cruz
          freeArm(freeLeft, -0.45, 0, freeLeft ? 0.95 : -0.95, -0.35);
        } else if (swingStyle === 5) {
          // Superman: braço livre estendido à frente cortando o vento
          freeArm(freeLeft, -2.75, 0, freeLeft ? 0.16 : -0.16, -0.04);
        } else if (swingStyle === 6) {
          // Air tuck: braço livre cruzado sobre o peito
          freeArm(freeLeft, -1.65, freeLeft ? 0.35 : -0.35, freeLeft ? 0.55 : -0.55, -1.65);
        } else {
          freeArm(freeLeft, -0.85, 0, freeLeft ? 0.55 : -0.55, -1.15);
        }
      }

      // 7 Variações Acrobáticas de Pernas e Tronco
      if (swingStyle === 0) {
        // Clássico: perna interna recolhida, externa esticada em cauda
        if (isLeftArm) {
          t.lLRx = -1.25; t.lLJx = 1.82; t.lLRz = -0.18; t.footPitchL = 0.42;
          t.lRRx = 0.52;  t.lRJx = 0.35; t.lRRz = 0.18;  t.footPitchR = -0.35;
        } else {
          t.lRRx = -1.25; t.lRJx = 1.82; t.lRRz = 0.18;  t.footPitchR = 0.42;
          t.lLRx = 0.52;  t.lLJx = 0.35; t.lLRz = -0.18; t.footPitchL = -0.35;
        }
      } else if (swingStyle === 1) {
        // Slingshot duplo: joelhos recolhidos prontos para o disparo
        t.spRx = 0.45;
        t.lLRx = -1.55 + sway * 0.08; t.lLJx = 2.15; t.lLRz = -0.15;
        t.lRRx = -1.55 - sway * 0.08; t.lRJx = 2.15; t.lRRz = 0.15;
        t.footPitchL = 0.35; t.footPitchR = 0.35;
      } else if (swingStyle === 2) {
        // Hang-time invertido: coluna arqueada para trás
        t.spRx = -0.28 + pitch * 0.5;
        t.hdRx = 0.35;
        t.lLRx = -1.35 + sway * 0.06; t.lLJx = 1.65; t.lLRz = -0.25;
        t.lRRx = -0.85 - sway * 0.06; t.lRJx = 1.25; t.lRRz = 0.25;
      } else if (swingStyle === 3) {
        // Torpedo: corpo horizontal, pernas esticadas para trás
        t.spRx = 0.65 + pitch;
        t.lLRx = 0.38; t.lLJx = 0.12; t.lLRz = -0.08; t.footPitchL = -0.45;
        t.lRRx = 0.38; t.lRJx = 0.12; t.lRRz = 0.08;  t.footPitchR = -0.45;
      } else if (swingStyle === 4) {
        // Tesoura: perna externa chutando alto em arco centrífugo
        if (isLeftArm) {
          t.lLRx = -0.65; t.lLJx = 0.85; t.lLRz = -0.12;
          t.lRRx = -1.45; t.lRJx = 0.45; t.lRRz = 0.45; t.footPitchR = 0.45;
        } else {
          t.lRRx = -0.65; t.lRJx = 0.85; t.lRRz = 0.12;
          t.lLRx = -1.45; t.lLJx = 0.45; t.lLRz = -0.45; t.footPitchL = 0.45;
        }
      } else if (swingStyle === 5) {
        // Superman: tronco deitado no vetor de voo, pernas juntas e esticadas
        t.spRx = 0.82 + pitch * 0.6;
        t.chRx = 0.10;
        t.hdRx = -0.85;
        t.lLRx = 0.30 + sway * 0.04; t.lLJx = 0.08; t.lLRz = -0.05; t.footPitchL = -0.55;
        t.lRRx = 0.30 - sway * 0.04; t.lRJx = 0.10; t.lRRz = 0.05;  t.footPitchR = -0.55;
      } else {
        // Air tuck spin: joelhos no peito e giro de ombros no balanço
        t.spRx = 0.52 + pitch * 0.4;
        t.chRy = sway * 0.35;
        t.hipRz = bankSwing * 0.65 + sway * 0.22;
        t.lLRx = -1.85 + sway * 0.10; t.lLJx = 2.30; t.lLRz = -0.22;
        t.lRRx = -1.85 - sway * 0.10; t.lRJx = 2.30; t.lRRz = 0.22;
        t.footPitchL = 0.50; t.footPitchR = 0.50;
      }
    }

    if (ud.swingReleaseFlip > 0) {
      const flipU = 1.0 - (ud.swingReleaseFlip / 0.52);
      const flipSin = Math.sin(flipU * Math.PI);
      const rStyle = (ud.swingReleaseStyle || 0) % 3;
      if (rStyle === 1) {
        // Release 1: Corkscrew Barrel Roll 360°
        t.hipRy += flipU * Math.PI * 2.0;
        t.spRx += flipSin * 0.45;
        t.spRz += flipSin * 0.65;
      } else if (rStyle === 2) {
        // Release 2: High-Altitude Gainer / Back Somersault
        t.hipRx -= flipU * Math.PI * 2.0;
        t.spRx -= flipSin * 0.45;
      } else {
        // Release 0: Acrobatic Front Somersault
        t.hipRx += flipU * Math.PI * 2.0;
        t.spRx += flipSin * 0.55;
      }
      t.hipY += flipSin * 0.32;
      t.lLRx = THREE.MathUtils.lerp(t.lLRx, -1.35, flipSin);
      t.lLJx = THREE.MathUtils.lerp(t.lLJx, 1.95, flipSin);
      t.lRRx = THREE.MathUtils.lerp(t.lRRx, -1.35, flipSin);
      t.lRJx = THREE.MathUtils.lerp(t.lRJx, 1.95, flipSin);
      t.aLRx = THREE.MathUtils.lerp(t.aLRx, -1.65, flipSin);
      t.aRRx = THREE.MathUtils.lerp(t.aRRx, -1.65, flipSin);
    }

    // 6. Aerodynamic Forward Sprint-Dash (never flips upside-down on unwind)
    if (ud.dashTimer > 0) {
      ud.dashTimer = Math.max(0, ud.dashTimer - dt * 3.6);
      const dArc = Math.sin(ud.dashTimer * Math.PI);
      t.hipY -= 0.14 * dArc;
      t.hipRx = 0.22 * dArc;
      t.spRx = 0.36 * dArc;
      t.chRx = 0.14 * dArc;
      t.hdRx = -0.32 * dArc;
      t.lLRx = -0.72 * dArc; t.lLJx = 1.18 * dArc;
      t.lRRx = 0.58 * dArc;  t.lRJx = 0.36 * dArc;
      t.aLRx = 0.62 * dArc;  t.aLRz = -0.34 * dArc;
      t.aRRx = -0.54 * dArc; t.aRRz = 0.34 * dArc;
    }

    // Snapshot lower body before Combat / Power Animations for Upper-body Blending
    const canBlendUpperBody = onGroundMove === 1 && !ud.isSliding && !ud.isCrouching;
    const lowerBodySnapshot = canBlendUpperBody ? {
      hipX: t.hipX,
      hipY: t.hipY,
      hipRz: t.hipRz,
      lLRx: t.lLRx,
      lLJx: t.lLJx,
      lLRz: t.lLRz,
      lRRx: t.lRRx,
      lRJx: t.lRJx,
      lRRz: t.lRRz,
      footPitchL: t.footPitchL,
      footPitchR: t.footPitchR
    } : null;

    // 7. Expressive 3-Hit Combo Choreography
    if (ud.attackTimer > 0) {
      ud.attackTimer = Math.max(0, ud.attackTimer - dt * 4.4);
      const u = 1 - ud.attackTimer;
      const swing = u < 0.22 ? -Math.sin((u / 0.22) * Math.PI) * 0.35 : Math.sin(((u - 0.22) / 0.78) * Math.PI);
      const step = ud.comboStep || 1;

      if (hid === 'spider_man') {
        if (step === 1) {
          t.chRy = -0.62 * swing; t.aRRx = -1.68 * swing; t.aRRy = -0.28 * swing; t.aRRz = 0.38;
        } else if (step === 2 && w < 0.25) {
          t.hipRy = u * Math.PI * 1.5; t.hipY += 0.22 * Math.max(0, swing);
          t.lRRx = -1.55 * Math.max(0, swing); t.lRRz = 0.44; t.lRJx = 0.22;
          t.aLRz = -0.78; t.aRRz = 0.78;
        } else if (step === 2) {
          t.chRy = 0.72 * swing; t.aLRx = -1.68 * swing; t.aLRy = 0.32 * swing; t.aLRz = -0.38;
        } else {
          if (w < 0.25) t.hipY += 0.26 * Math.max(0, swing);
          t.spRx = THREE.MathUtils.lerp(t.spRx, 0.32 * swing, 1 - w * 0.5);
          t.aLRx = -1.98 * swing; t.aLRz = -0.52 * swing;
          t.aRRx = -1.98 * swing; t.aRRz = 0.52 * swing;
        }
      } else if (hid === 'wolverine' || hid === 'black_panther') {
        if (step === 1) {
          t.chRy = -0.72 * swing; t.aRRx = -1.70 * swing; t.aRRy = -0.5 * swing; t.aRRz = 0.45;
        } else if (step === 2) {
          t.chRy = 0.74 * swing;  t.aLRx = -1.72 * swing; t.aLRy = 0.5 * swing;  t.aLRz = -0.45;
        } else {
          t.hipY += 0.24 * Math.max(0, swing); t.spRx = 0.36 * swing;
          t.aLRx = -1.92 * swing; t.aLRy = -0.42 * swing; t.aLRz = -0.25;
          t.aRRx = -1.92 * swing; t.aRRy = 0.42 * swing;  t.aRRz = 0.25;
        }
      } else if (hid === 'thor' || hid === 'captain_america') {
        if (step === 1) {
          t.chRy = -0.68 * swing; t.aRRx = -1.76 * swing; t.aRRy = -0.35 * swing; t.aRRz = 0.45;
        } else if (step === 2) {
          t.chRy = 0.68 * swing;  t.aLRx = -1.68 * swing; t.aLRy = 0.42 * swing; t.aLRz = -0.35;
        } else {
          t.hipRy = u * Math.PI * 2;
          t.aRRx = -2.18 * Math.max(0, swing); t.aRRz = 0.48;
          t.aLRx = -1.48 * Math.max(0, swing); t.aLRz = -0.55;
        }
      } else {
        if (step === 1) {
          t.chRy = -0.40 * swing; t.aRRx = -1.56 * swing; t.aRJx = -0.10;
        } else if (step === 2) {
          t.chRy = 0.44 * swing;  t.aLRx = -1.58 * swing; t.aLJx = -0.10;
        } else {
          t.chRx = -0.18 * swing;
          t.aLRx = -1.66 * swing; t.aLRz = -0.30 * swing; t.aLJx = -0.08;
          t.aRRx = -1.66 * swing; t.aRRz = 0.30 * swing;  t.aRJx = -0.08;
        }
      }
    }

    // 7B. Unique Per-Power Cast Choreographies (playPowerAnim)
    if (ud.powerAnim && ud.powerAnim.timer > 0) {
      ud.powerAnim.timer = Math.max(0, ud.powerAnim.timer - dt);
      const pa = ud.powerAnim;
      const pN = 1.0 - (pa.timer / Math.max(0.1, pa.duration));
      const arc = pN < 0.22 ? (pN / 0.22) * -0.32 : Math.sin(((pN - 0.22) / 0.78) * Math.PI);
      const pid = pa.id;

      if (pid === 'web_catapult' || pid === 'spin_tornado' || pid === 'cap_bastion') {
        t.hipRy = pN * Math.PI * 4; t.hipY += 0.22 * Math.max(0, arc);
        t.aLRx = -1.55; t.aLRz = -1.05; t.aRRx = -1.55; t.aRRz = 1.05;
      } else if (pid === 'iron_unibeam' || pid === 'iron_bleeding' || pid === 'cap_worthy') {
        t.chRx = -0.24 * Math.max(0, arc);
        t.aLRx = -1.25 * Math.max(0, arc); t.aLRz = -0.82 * Math.max(0, arc);
        t.aRRx = -1.25 * Math.max(0, arc); t.aRRz = 0.82 * Math.max(0, arc);
      } else if (pid === 'thor_stormbreaker' || pid === 'wolv_fissure' || pid === 'panther_spears') {
        t.hipY += (pN < 0.5 ? Math.sin(pN * Math.PI * 2) * 0.45 : 0);
        t.spRx = 0.42 * arc;
        t.aLRx = -2.45 * arc; t.aLRz = -0.25; t.aRRx = -2.45 * arc; t.aRRz = 0.25;
      } else if (pid === 'strange_mirror' || pid === 'strange_ikonn' || pid === 'wanda_crown' || pid === 'wanda_obelisks') {
        t.hipY += 0.28 * Math.sin(pN * Math.PI);
        t.aLRx = -1.55; t.aLRz = -0.65 - Math.cos(pN * 9) * 0.35;
        t.aRRx = -1.55; t.aRRz = 0.65 + Math.cos(pN * 9) * 0.35;
      } else if (pid === 'wolv_roar' || pid === 'cap_rally') {
        t.chRx = -0.35 * Math.sin(pN * Math.PI); t.hdRx = -0.32 * Math.sin(pN * Math.PI);
        t.aLRx = -0.6; t.aLRz = -1.18 * Math.sin(pN * Math.PI);
        t.aRRx = -0.6; t.aRRz = 1.18 * Math.sin(pN * Math.PI);
      } else if (pid === 'reed_wall' || pid === 'reed_cannon' || pid === 'reed_hyper') {
        t.spRx = 0.18 * arc;
        t.aLRx = -1.55 * arc; t.aLRz = -0.55 * arc; t.aLJx = -0.05;
        t.aRRx = -1.55 * arc; t.aRRz = 0.55 * arc;  t.aRJx = -0.05;
      } else {
        t.chRx = -0.18 * arc;
        t.aLRx = -1.65 * arc; t.aLRz = -0.42; t.aRRx = -1.65 * arc; t.aRRz = 0.42;
      }
      if (pa.timer <= 0) ud.powerAnim = null;
    }

    // Restore lower-body locomotion stride when attacking while running (Upper-Body Blending)
    if (lowerBodySnapshot && (ud.attackTimer > 0 || (ud.powerAnim && ud.powerAnim.timer > 0))) {
      t.hipX = lowerBodySnapshot.hipX;
      t.hipY = lowerBodySnapshot.hipY;
      t.hipRz = lowerBodySnapshot.hipRz;
      t.lLRx = lowerBodySnapshot.lLRx;
      t.lLJx = lowerBodySnapshot.lLJx;
      t.lLRz = lowerBodySnapshot.lLRz;
      t.lRRx = lowerBodySnapshot.lRRx;
      t.lRJx = lowerBodySnapshot.lRJx;
      t.lRRz = lowerBodySnapshot.lRRz;
      t.footPitchL = lowerBodySnapshot.footPitchL;
      t.footPitchR = lowerBodySnapshot.footPitchR;
    }

    // 8. Special Skills, Elastic Stretch, Channels & Boss Windups
    if (ud.elasticStretch > 0) {
      ud.elasticStretch = Math.max(0, ud.elasticStretch - dt * 3.0);
      const s = Math.sin(ud.elasticStretch * Math.PI);
      p.armR.joint.scale.set(1 + s * 0.45, 1 + s * 2.5, 1 + s * 0.45);
      p.armL.joint.scale.set(1 + s * 0.45, 1 + s * 2.1, 1 + s * 0.45);
      p.armR.tip.scale.setScalar(1 + s * 1.55);
      p.armL.tip.scale.setScalar(1 + s * 1.55);
    } else {
      p.armL.joint.scale.set(1, 1, 1); p.armR.joint.scale.set(1, 1, 1);
      p.armL.tip.scale.set(1, 1, 1);   p.armR.tip.scale.set(1, 1, 1);
    }

    if (ud.skillTimer > 0) {
      ud.skillTimer = Math.max(0, ud.skillTimer - dt * 2.2);
      const skProg = 1.0 - ud.skillTimer; // 0.0 -> 1.0
      const skHero = ud.activeSkillHero || hid;
      const isUlt = !!ud.isUltimate;

      if (skHero === 'spider_man') {
        if (skProg < 0.35) {
          const u = skProg / 0.35;
          const crouch = Math.sin(u * Math.PI * 0.5);
          t.hipY -= 0.30 * crouch;
          t.spRx += 0.44 * crouch;
          t.chRx += 0.22 * crouch;
          t.lLJx += 0.95 * crouch;
          t.lRJx += 0.85 * crouch;
          t.aLRx = -0.65 * crouch; t.aLJx = -1.45 * crouch; t.aLRz = -0.35 * crouch;
          t.aRRx = -0.65 * crouch; t.aRJx = -1.45 * crouch; t.aRRz = 0.35 * crouch;
        } else if (skProg < 0.75) {
          const u = (skProg - 0.35) / 0.40;
          const spring = Math.sin(u * Math.PI);
          t.hipY += 0.42 * spring;
          t.spRx = THREE.MathUtils.lerp(0.44, -0.15, u);
          t.aLRx = -1.95; t.aLRz = -0.22; t.aLJx = -0.10;
          t.aRRx = -1.95; t.aRRz = 0.22;  t.aRJx = -0.10;
          t.lLRx = -0.45 * spring; t.lLJx = 0.65 * spring;
          t.lRRx = 0.35 * spring;  t.lRJx = 0.45 * spring;
        } else {
          const u = (skProg - 0.75) / 0.25;
          const settle = 1.0 - u;
          t.hipY -= 0.22 * settle;
          t.spRx += 0.32 * settle;
          t.lLJx += 0.75 * settle;
          t.lRJx += 0.65 * settle;
          t.aRRx = -0.85 * settle; t.aRJx = -0.95 * settle;
          t.aLRx = 0.40 * settle;  t.aLJx = -0.35 * settle;
        }
      } else if (skHero === 'thor') {
        if (isUlt) {
          const u = Math.sin(skProg * Math.PI);
          t.hipY += 0.75 * u;
          t.chRx = -0.35 * u;
          t.aLRx = -2.35 * u; t.aLRz = -0.75 * u;
          t.aRRx = -2.65 * u; t.aRRz = 0.75 * u;
          t.lLRx = 0.25 * u; t.lLJx = 0.35 * u;
          t.lRRx = -0.15 * u; t.lRJx = 0.55 * u;
        } else {
          if (skProg < 0.42) {
            const u = skProg / 0.42;
            const wind = Math.sin(u * Math.PI * 0.5);
            t.hipY -= 0.14 * wind;
            t.spRx = -0.32 * wind; t.chRx = -0.28 * wind;
            t.aRRx = -2.75 * wind; t.aRRz = 0.42 * wind; t.aRJx = -0.25 * wind;
            t.aLRx = -0.85 * wind; t.aLJx = -1.25 * wind; t.aLRz = -0.35 * wind;
          } else if (skProg < 0.75) {
            const u = (skProg - 0.42) / 0.33;
            t.hipY = THREE.MathUtils.lerp(-0.14, -0.38, u);
            t.spRx = THREE.MathUtils.lerp(-0.32, 0.55, u);
            t.chRx = THREE.MathUtils.lerp(-0.28, 0.35, u);
            t.aRRx = THREE.MathUtils.lerp(-2.75, 0.78, u);
            t.aRJx = -0.20;
            t.aLRx = THREE.MathUtils.lerp(-0.85, 0.85, u);
            t.lLJx += 0.85 * u; t.lRJx += 1.25 * u;
          } else {
            const u = (skProg - 0.75) / 0.25;
            const rec = 1.0 - u;
            t.hipY -= 0.38 * rec;
            t.spRx += 0.40 * rec;
            t.aRRx = 0.78 * rec;
            t.lLJx += 0.85 * rec; t.lRJx += 1.25 * rec;
          }
        }
      } else if (skHero === 'iron_man') {
        if (skProg < 0.32) {
          const u = skProg / 0.32;
          t.hipY -= 0.12 * u;
          t.lLRz = -0.28 * u; t.lRRz = 0.28 * u;
          t.aLRx = -0.75 * u; t.aRRx = -0.75 * u;
          t.aLRz = -0.45 * u; t.aRRz = 0.45 * u;
          t.aLJx = -1.35 * u; t.aRJx = -1.35 * u;
        } else if (skProg < 0.78) {
          const u = (skProg - 0.32) / 0.46;
          const kick = Math.sin(u * Math.PI);
          t.chRx = -0.18;
          t.spRx = 0.14 * kick;
          t.aLRx = -1.75; t.aRRx = -1.75;
          t.aLRz = -0.15; t.aRRz = 0.15;
          t.aLJx = -0.05; t.aRJx = -0.05;
          t.lLRz = -0.28; t.lRRz = 0.28;
        } else {
          const u = (skProg - 0.78) / 0.22;
          const settle = 1.0 - u;
          t.aLRx = -1.75 * settle; t.aRRx = -1.75 * settle;
        }
      } else if (skHero === 'captain_america') {
        if (skProg < 0.45) {
          const u = skProg / 0.45;
          t.hipY -= 0.18 * u;
          t.spRx = 0.42 * u;
          t.aLRx = -1.55 * u; t.aLRz = -0.38 * u; t.aLJx = -1.35 * u;
          t.aRRx = 0.45 * u;  t.aRJx = -1.40 * u;
        } else if (skProg < 0.80) {
          const u = (skProg - 0.45) / 0.35;
          t.hipY = THREE.MathUtils.lerp(-0.18, 0.18, u);
          t.spRx = THREE.MathUtils.lerp(0.42, -0.20, u);
          t.aLRx = THREE.MathUtils.lerp(-1.55, -2.15, u);
          t.aLRz = -0.65;
          t.aRRx = THREE.MathUtils.lerp(0.45, -1.75, u);
          t.aRJx = -0.25;
        } else {
          const u = (skProg - 0.80) / 0.20;
          const rec = 1.0 - u;
          t.aLRx = -2.15 * rec; t.aRRx = -1.75 * rec;
        }
      } else if (skHero === 'wolverine') {
        if (skProg < 0.35) {
          const u = skProg / 0.35;
          t.hipY -= 0.28 * u;
          t.spRx = 0.40 * u;
          t.hdRx = -0.42 * u;
          t.aLRx = -1.35 * u; t.aLRz = 0.55 * u; t.aLJx = -1.25 * u;
          t.aRRx = -1.35 * u; t.aRRz = -0.55 * u; t.aRJx = -1.25 * u;
        } else if (skProg < 0.72) {
          const u = (skProg - 0.35) / 0.37;
          t.hipY = THREE.MathUtils.lerp(-0.28, 0.08, u);
          t.spRx = 0.44;
          t.chRx = 0.25;
          t.aLRx = -1.70; t.aLRz = -0.98; t.aLJx = -0.15;
          t.aRRx = -1.70; t.aRRz = 0.98;  t.aRJx = -0.15;
        } else {
          const u = (skProg - 0.72) / 0.28;
          const rec = 1.0 - u;
          t.aLRx = -1.70 * rec; t.aLRz = -0.98 * rec;
          t.aRRx = -1.70 * rec; t.aRRz = 0.98 * rec;
        }
      } else if (skHero === 'doctor_strange') {
        const lev = Math.sin(skProg * Math.PI);
        t.hipY += 0.38 * lev;
        t.lLRx = 0.30 * lev; t.lLJx = 0.60 * lev;
        t.lRRx = -0.15 * lev; t.lRJx = 0.45 * lev;
        t.aLRx = -1.55 + Math.sin(skProg * 14) * 0.25;
        t.aLRz = -0.65 - Math.cos(skProg * 14) * 0.35;
        t.aRRx = -1.55 - Math.sin(skProg * 14) * 0.25;
        t.aRRz = 0.65 + Math.cos(skProg * 14) * 0.35;
        t.aLJx = -0.55; t.aRJx = -0.55;
      } else if (skHero === 'scarlet_witch') {
        const lev = Math.sin(skProg * Math.PI);
        t.hipY += 0.42 * lev;
        t.spRx = -0.22 * lev; t.chRx = -0.18 * lev;
        if (skProg < 0.55) {
          t.aLRx = -1.85 * lev; t.aLRz = -0.55 * lev;
          t.aRRx = -1.85 * lev; t.aRRz = 0.55 * lev;
        } else {
          t.aLRx = -0.75 * lev; t.aLRz = -0.95 * lev;
          t.aRRx = -0.75 * lev; t.aRRz = 0.95 * lev;
          t.chRx = 0.32 * lev;
        }
      } else if (skHero === 'black_panther') {
        if (skProg < 0.35) {
          const u = skProg / 0.35;
          t.hipY -= 0.35 * u;
          t.spRx = 0.48 * u;
          t.lLJx += 0.95 * u; t.lRJx += 0.95 * u;
          t.aLRx = -0.75 * u; t.aRRx = -0.75 * u;
        } else if (skProg < 0.75) {
          const u = (skProg - 0.35) / 0.40;
          t.hipY += 0.55 * Math.sin(u * Math.PI);
          t.hipRy = u * Math.PI * 3.5;
          t.aLRx = -1.65; t.aLRz = -0.95;
          t.aRRx = -1.65; t.aRRz = 0.95;
        } else {
          const u = (skProg - 0.75) / 0.25;
          t.hipY -= 0.18 * (1 - u);
          t.spRx = 0.25 * (1 - u);
        }
      } else if (skHero === 'reed_richards') {
        if (skProg < 0.4) {
          const u = skProg / 0.4;
          t.spRx = -0.32 * u; t.chRx = -0.24 * u;
          t.aLRx = 1.35 * u; t.aRRx = 1.35 * u;
          ud.elasticStretch = u;
        } else {
          const u = (skProg - 0.4) / 0.6;
          const str = 1.0 - u;
          t.spRx = 0.38 * str; t.chRx = 0.22 * str;
          t.aLRx = -2.15 * str; t.aRRx = -2.15 * str;
          t.aLJx = -0.05; t.aRJx = -0.05;
          ud.elasticStretch = str;
        }
      } else {
        const sk = Math.sin(skProg * Math.PI);
        t.aLRx = -1.95 * sk; t.aLRz = -0.55 * sk;
        t.aRRx = -1.95 * sk; t.aRRz = 0.55 * sk;
        t.chRx = -0.20 * sk;
      }
    }

    if (ud.channelType === 'unibeam') {
      t.chRx = -0.18; t.aLRx = -0.4; t.aLRz = -0.75; t.aRRx = -1.45; t.aRRz = 0.25;
    } else if (ud.channelType === 'whirlwind' || ud.channelType === 'berserker_drill') {
      t.hipRy = (time * 18) % (Math.PI * 2);
      t.aLRx = -1.45; t.aLRz = -1.15; t.aRRx = -1.45; t.aRRz = 1.15;
    } else if (ud.channelType === 'bifrost_ult' || ud.channelType === 'wanda_ult') {
      t.hipY += 0.35 + Math.sin(time * 5) * 0.1;
      t.aLRx = -2.5; t.aLRz = -0.45; t.aRRx = -2.5; t.aRRz = 0.45;
    }

    if (ud.bossIntroTimer > 0) {
      ud.bossIntroTimer = Math.max(0, ud.bossIntroTimer - dt * 0.5);
      t.chRx = -0.24; t.hdRx = -0.2;
      t.aLRx = -2.45; t.aLRz = -0.55; t.aRRx = -2.45; t.aRRz = 0.55;
    } else if (ud.staggered) {
      t.spRx = 0.42; t.hdRx = 0.35;
      t.aLRx = 0.3; t.aLRz = -0.35; t.aRRx = 0.3; t.aRRz = 0.35;
      t.lLJx = 0.35; t.lRJx = 0.35;
    } else if (ud.windupType === 'slam' || ud.windupType === 'execution') {
      t.chRx = -0.28; t.aLRx = -2.6; t.aLRz = -0.35; t.aRRx = -2.6; t.aRRz = 0.35;
    } else if (ud.windupType === 'sweep') {
      t.chRy = -0.75; t.aRRx = -1.2; t.aRRy = -0.6; t.aRRz = 1.1;
    } else if (ud.windupType === 'cast') {
      t.aLRx = -1.45; t.aLRz = -0.25; t.aRRx = -1.45; t.aRRz = 0.25;
    } else if (ud.windupType === 'lunge') {
      t.spRx = 0.32; t.aRRx = -1.8; t.aRRz = 0.2;
    }

    // Critically damped persistent pose interpolation with shortest-angle wrap on hipRy and hipRx
    if (!ud._rigPose) ud._rigPose = Object.assign({}, t);
    const rp = ud._rigPose;
    const isActiveAction = ud.attackTimer > 0 || ud.skillTimer > 0 || ud.powerAnim || ud.dashTimer > 0 || ud.windupType || (ud.doubleJumpFlip || 0) > 0 || (ud.swingReleaseFlip || 0) > 0;
    const damp = 1 - Math.exp(-(isActiveAction ? 26 : (isMoving || ud.isSwimming ? 16 : 10)) * dt);
    for (const k in t) {
      if (k === 'hipRy' || k === 'hipRx') {
        let diff = t[k] - rp[k];
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rp[k] += diff * damp;
      } else {
        rp[k] += (t[k] - rp[k]) * damp;
      }
    }
    while (rp.hipRy > Math.PI) rp.hipRy -= Math.PI * 2;
    while (rp.hipRy < -Math.PI) rp.hipRy += Math.PI * 2;
    while (rp.hipRx > Math.PI) rp.hipRx -= Math.PI * 2;
    while (rp.hipRx < -Math.PI) rp.hipRx += Math.PI * 2;

    p.hips.position.set(rp.hipX || 0, rp.hipY, 0);
    p.hips.rotation.set(rp.hipRx, rp.hipRy, rp.hipRz);
    p.spine.rotation.set(rp.spRx, rp.spRy, rp.spRz || 0);
    p.chest.rotation.set(rp.chRx, rp.chRy, rp.chRz);
    p.head.rotation.set(rp.hdRx, rp.hdRy, rp.hdRz);

    p.armL.root.rotation.set(rp.aLRx, rp.aLRy, rp.aLRz);
    p.armL.joint.rotation.set(rp.aLJx, 0, 0);
    p.armR.root.rotation.set(rp.aRRx, rp.aRRy, rp.aRRz);
    p.armR.joint.rotation.set(rp.aRJx, 0, 0);

    // Punhos fechados agarrando a teia durante o balanço (e relaxados fora dele)
    if (ud.isSwinging) {
      p.armL.tip.rotation.set(-0.55, 0, -0.10);
      p.armR.tip.rotation.set(-0.55, 0, 0.10);
    } else if (p.armL.tip.rotation.x !== 0 || p.armL.tip.rotation.z !== 0) {
      p.armL.tip.rotation.set(0, 0, 0);
      p.armR.tip.rotation.set(0, 0, 0);
    }

    p.legL.root.rotation.set(rp.lLRx, 0, rp.lLRz);
    p.legL.joint.rotation.set(rp.lLJx, 0, 0);
    p.legL.tip.rotation.set((rp.footPitchL || 0) - (rp.lLRx + rp.lLJx) * (isGrounded && !ud.isSwimming ? 0.85 : 0.2), 0, 0);

    p.legR.root.rotation.set(rp.lRRx, 0, rp.lRRz);
    p.legR.joint.rotation.set(rp.lRJx, 0, 0);
    p.legR.tip.rotation.set((rp.footPitchR || 0) - (rp.lRRx + rp.lRJx) * (isGrounded && !ud.isSwimming ? 0.85 : 0.2), 0, 0);

    // Trava de solo: mantém a bota mais baixa exatamente sobre o chão em
    // caminhada, corrida, agachamento e pouso. Corrige afundamento e flutuação
    // sem remover a fase aérea de corrida/salto.
    if (isGrounded && !ud.isFlying && !ud.isSwinging && !ud.isSwimming) {
      mesh.updateMatrixWorld(true);
      const footBox = CharacterBuilder._groundBox || (CharacterBuilder._groundBox = new THREE.Box3());
      footBox.setFromObject(p.legL.tip);
      let footBottom = footBox.min.y;
      footBox.setFromObject(p.legR.tip);
      footBottom = Math.min(footBottom, footBox.min.y) - mesh.position.y;
      if (footBottom < -0.004) {
        p.hips.position.y += (-0.004 - footBottom);
      } else if (footBottom > 0.002 && footBottom < 0.085) {
        p.hips.position.y -= (footBottom - 0.002);
      }
    }

    if (ud.waldoes && ud.waldoes.length) {
      // Waldoes (Iron Spider) recolhem 100% no pack das costas durante repouso/movimento,
      // desdobrando-se velozmente apenas durante ataques, combos e habilidades especiais!
      const isAttacking = ud.attackTimer > 0 || ud.skillTimer > 0 || ud.powerAnim;
      const targetScale = isAttacking ? 1.0 : 0.0;
      ud._waldoScale = THREE.MathUtils.lerp(ud._waldoScale || 0, targetScale, 1 - Math.exp(-16 * dt));
      const wScale = ud._waldoScale;

      ud.waldoes.forEach((wItem, idx) => {
        wItem.root.scale.set(wScale, wScale, wScale);
        if (wScale > 0.005) {
          const atkBoost = isAttacking ? 1.0 : 0.0;
          const isTop = idx < 2;
          const side = idx % 2 === 0 ? -1 : 1;
          if (isTop) {
            wItem.root.rotation.x = wItem.baseRx - 1.35 * atkBoost + Math.sin(time * 7.5 + idx) * 0.14;
            wItem.root.rotation.z = wItem.baseRz * 0.85 + side * Math.sin(time * 6.5) * 0.12;
            wItem.elbow.rotation.x = 1.45 * (atkBoost ? 1.15 : 0.6) + Math.cos(time * 8.0 + idx) * 0.15;
          } else {
            wItem.root.rotation.x = wItem.baseRx - 0.65 * atkBoost + Math.cos(time * 6.8 + idx) * 0.14;
            wItem.root.rotation.z = wItem.baseRz * 1.35 + side * 0.22;
            wItem.elbow.rotation.x = 0.95 + Math.sin(time * 7.2 + idx) * 0.12;
          }
        }
      });
    }
    if (ud.mandalas && ud.mandalas.length) {
      ud.mandalas.forEach((m, i) => {
        m.rotation.z += dt * (i % 2 === 0 ? 3.2 : -3.2);
        m.scale.setScalar((ud.attackTimer > 0 || ud.skillTimer > 0) ? 1.35 : 0.85);
      });
    }
  }
}
