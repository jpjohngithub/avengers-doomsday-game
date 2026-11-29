// ============================================================================
// AVENGERS: DOOMSDAY — LATVÉRIA 2.0 (AAA UPGRADED LATVERIA 1.0)
// EVOLUÇÃO DIRETA DO MAPA 1.0: 6 VARIAÇÕES DE ÁRVORES, VILAS EXPANDIDAS,
// FAROL COSTEIRO, MOINHO ANIMADO, MONASTÉRIO, BASTIÃO MILITAR E RUÍNAS
// ============================================================================

// ---------------------------------------------------------------------------
// Static batching: hundreds of little boxes/cylinders become one draw call per
// material. This is the main fix for the "heavy" village and its low FPS.
// ---------------------------------------------------------------------------
function v2MergeGeometries(geometries) {
  const prepared = [];
  let total = 0;
  for (let i = 0; i < geometries.length; i++) {
    let g = geometries[i];
    if (!g) continue;
    g = g.index !== null ? g.toNonIndexed() : g.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    }
    total += g.attributes.position.count;
    prepared.push(g);
  }
  if (total === 0) return null;
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let offset = 0;
  for (let i = 0; i < prepared.length; i++) {
    const g = prepared[i];
    pos.set(g.attributes.position.array, offset * 3);
    norm.set(g.attributes.normal.array, offset * 3);
    uv.set(g.attributes.uv.array, offset * 2);
    offset += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.computeBoundingSphere();
  return merged;
}

class V2StaticBatch {
  constructor() {
    this.buckets = new Map();
  }
  add(geometry, material, matrix) {
    if (!geometry || !material) return;
    const g = geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (!this.buckets.has(material.uuid)) {
      this.buckets.set(material.uuid, { material, geos: [] });
    }
    this.buckets.get(material.uuid).geos.push(g);
  }
  addGroup(group) {
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (o.isMesh) this.add(o.geometry, o.material, o.matrixWorld);
    });
  }
  build(parent) {
    let drawCalls = 0;
    this.buckets.forEach((bucket) => {
      const merged = v2MergeGeometries(bucket.geos);
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, bucket.material);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      parent.add(mesh);
      drawCalls++;
    });
    this.buckets.clear();
    return drawCalls;
  }
}

function v2DisposeGroup(group) {
  group.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
  });
}

// Gable end wall (two triangles, one per side), no roof tiles.
function v2GableWallGeometry(w, h, d) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const pos = [
    -hw, 0, hd, hw, 0, hd, 0, h, hd,
    hw, 0, -hd, -hw, 0, -hd, 0, h, -hd
  ];
  const uv = [
    0, 0, 1, 0, 0.5, 1,
    0, 0, 1, 0, 0.5, 1
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Two roof slopes with a real ridge; eaves overhang the walls.
function v2RoofSlopesGeometry(w, d, h) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const pos = [];
  const uv = [];
  const quad = (a, b, c, e) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    pos.push(a[0], a[1], a[2], c[0], c[1], c[2], e[0], e[1], e[2]);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };
  quad([-hw, 0, -hd], [-hw, 0, hd], [0, h, hd], [0, h, -hd]);
  quad([hw, 0, hd], [hw, 0, -hd], [0, h, -hd], [0, h, hd]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

class LatveriaWorldV2 extends LatveriaWorld {
  constructor(scene) {
    super(scene);
    this.isV2 = true;
    this._v2Objects = [];
    this._v2Searchlights = [];
    this._v2Airships = [];
    this._v2Birds = [];
    this._v2WindmillBlades = [];
    this._v2RadarDishes = [];
    this._v2LootCrystals = [];

    this.enhanceToVersion2();
  }

  // Helper para rastrear e descartar objetos da versão 2 sem memory leak
  addV2(obj) {
    if (!obj) return obj;
    this._v2Objects.push(obj);
    this.scene.add(obj);
    return obj;
  }

  enhanceToVersion2() {
    this.buildV2AtmosphereAndLighting();
    // Landmarks and their colliders come first so vegetation never grows through
    // a house, pier or ruin. Grass/trees are generated after the towns exist.
    this.buildV2DoomstadtVillageDetails();
    this.buildV2RiverAndBridgeEnhancements();
    this.buildV2CastleDoomEnhancements();
    this.buildV2BiomeAtmosphereDetails();
    this.buildV2LivingSkyElements();
    this.buildV2SchlosstadtArtisanVillage();
    this.buildV2KarststadtFisherHarbor();
    this.buildV2CelestialMonastery();
    this.buildV2StarkMilitaryBastion();
    this.buildV2AncientRuins();
    this.buildV2DenseVegetation();
    this.buildV2InteractiveLootAndAnchors();
  }

  // 1. ILUMINAÇÃO CINEMÁTICA & NÉBULA DO MULTIVERSO
  buildV2AtmosphereAndLighting() {
    // Anel cósmico de Battleworld no horizonte alto
    const ringGeo = new THREE.TorusGeometry(880, 16, 10, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      wireframe: true
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 360, -280);
    ring.rotation.x = Math.PI * 0.38;
    ring.rotation.y = Math.PI * 0.14;
    this.addV2(ring);
    this.animatedObjects.push({ type: 'spin', mesh: ring, speed: 0.012 });

    // Luz de preenchimento hemisférica rica (Sky: azul celeste, Ground: verde esmeralda)
    const fillLight = new THREE.HemisphereLight(0x60a5fa, 0x14532d, 0.45);
    this.addV2(fillLight);
  }

  // 2. VEGETAÇÃO ULTRA-DENSA PROCEDURAL (20.000 GRAMAS, 3.500 FLORES, 1.400 ARBUSTOS)
  buildV2DenseVegetation() {
    const dummy = new THREE.Object3D();

    // A) 20.000 Tufos de Grama Orgânicos Nativos (6 lâminas curvas em leque com inclinação natural)
    const makeTuftGeo = () => {
      const pos = [];
      const blades = [
        { a: 0.0,   ox: 0.0,   oz: 0.0,   h: 0.85, w: 0.10, lean: 0.16 },
        { a: 1.05,  ox: 0.08,  oz: 0.05,  h: 0.72, w: 0.09, lean: 0.18 },
        { a: 2.10,  ox: -0.08, oz: 0.04,  h: 0.76, w: 0.09, lean: 0.17 },
        { a: 3.14,  ox: 0.02,  oz: -0.09, h: 0.68, w: 0.08, lean: 0.15 },
        { a: 4.18,  ox: -0.06, oz: -0.06, h: 0.80, w: 0.09, lean: 0.19 },
        { a: 5.23,  ox: 0.07,  oz: -0.04, h: 0.65, w: 0.08, lean: 0.16 }
      ];
      blades.forEach(b => {
        const ca = Math.cos(b.a), sa = Math.sin(b.a);
        const rx = -sa, rz = ca;
        const p0x = b.ox - rx * b.w, p0z = b.oz - rz * b.w;
        const p1x = b.ox + rx * b.w, p1z = b.oz + rz * b.w;
        const midX = b.ox + ca * b.lean * 0.45, midZ = b.oz + sa * b.lean * 0.45, midY = b.h * 0.52;
        const m0x = midX - rx * b.w * 0.55, m0z = midZ - rz * b.w * 0.55;
        const m1x = midX + rx * b.w * 0.55, m1z = midZ + rz * b.w * 0.55;
        const tipX = b.ox + ca * b.lean, tipZ = b.oz + sa * b.lean, tipY = b.h;
        pos.push(p0x, 0, p0z, p1x, 0, p1z, m1x, midY, m1z);
        pos.push(p0x, 0, p0z, m1x, midY, m1z, m0x, midY, m0z);
        pos.push(m0x, midY, m0z, m1x, midY, m1z, tipX, tipY, tipZ);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    };
    const grassGeo = makeTuftGeo();

    const grassMat = this.mat(0xffffff, {
      instanceColors: true,
      roughness: 0.72,
      rimStrength: 0.18,
      doubleSided: true
    });
    const grassCount = 9000;
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    grassMesh.receiveShadow = false;
    grassMesh.frustumCulled = false;

    let gIdx = 0;
    for (let i = 0; i < grassCount * 1.8 && gIdx < grassCount; i++) {
      const gx = (Math.random() - 0.5) * 1150;
      const gz = (Math.random() - 0.5) * 1150;

      if (!this.canPlaceProp(gx, gz, 1.4)) continue;
      if (Math.hypot(gx + 135, gz - 228) < 28) continue;
      if (Math.hypot(gx - 330, gz - 30) < 118) continue; // Nunca spawnar grama na caldeira de lava

      const gy = this.getGroundHeight(gx, gz);
      if (gy < -0.15) continue;

      const s = 0.62 + Math.random() * 0.68;
      dummy.position.set(gx, gy - 0.03, gz);
      dummy.scale.set(s, s * (0.8 + Math.random() * 0.45), s);
      dummy.rotation.set((Math.random() - 0.5) * 0.16, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.16);
      dummy.updateMatrix();

      // Cor adaptativa orgânica por bioma
      const color = new THREE.Color(
        gz < -160 ? 0xcbd5e1 : // Tundra Glacial
        gx < -180 ? 0x1e4631 : // Floresta Negra
        gx > 180 ? 0x9a4a24 : // Cratera dos Sentinelas
        gz > 350 ? 0x2d6a3e : // Biomas do Sul
        0x367a3d // Vale de Doomstadt
      );
      grassMesh.setColorAt(gIdx, color);
      grassMesh.setMatrixAt(gIdx, dummy.matrix);
      gIdx++;
    }
    grassMesh.count = gIdx;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.addV2(grassMesh);

    // B) Flores Silvestres delicadas (corolas escalonadas, não esferas gigantes)
    const flowerGeo = new THREE.ConeGeometry(0.17, 0.14, 5);
    flowerGeo.rotateX(Math.PI);
    flowerGeo.translate(0, 0.34, 0);
    const flowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const flowerCount = 1400;
    const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    flowerMesh.frustumCulled = false;

    const fColors = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0xc084fc, 0xf8fafc, 0xf472b6];
    let fIdx = 0;
    for (let i = 0; i < flowerCount * 2 && fIdx < flowerCount; i++) {
      const fx = (Math.random() - 0.5) * 1050;
      const fz = (Math.random() - 0.5) * 1050;

      if (!this.canPlaceProp(fx, fz, 1.3)) continue;
      if (Math.hypot(fx + 135, fz - 228) < 26) continue;
      if (Math.hypot(fx - 330, fz - 30) < 118) continue; // Nunca spawnar flores na caldeira de lava
      const fy = this.getGroundHeight(fx, fz);
      if (fy < -0.15) continue;

      dummy.position.set(fx, fy, fz);
      const fs = 0.72 + Math.random() * 0.55;
      dummy.scale.set(fs, fs, fs);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.updateMatrix();

      flowerMesh.setColorAt(fIdx, new THREE.Color(fColors[fIdx % fColors.length]));
      flowerMesh.setMatrixAt(fIdx, dummy.matrix);
      fIdx++;
    }
    flowerMesh.count = fIdx;
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.addV2(flowerMesh);

    // C) Arbustos multi-lobulados orgânicos (em vez de bolotas lisas)
    const makeClusterBushGeo = () => {
      const lobes = [
        [0, 0.42, 0, 0.68, 0.52, 0.68],
        [0.42, 0.34, 0.24, 0.50, 0.42, 0.50],
        [-0.40, 0.36, 0.20, 0.48, 0.40, 0.48],
        [0.12, 0.35, -0.42, 0.52, 0.42, 0.50],
        [-0.18, 0.64, -0.06, 0.46, 0.40, 0.46]
      ];
      const geos = lobes.map(([lx, ly, lz, sx, sy, sz]) => {
        const g = new THREE.IcosahedronGeometry(1.0, 1);
        g.scale(sx, sy, sz);
        g.translate(lx, ly, lz);
        return g;
      });
      const merged = v2MergeGeometries(geos);
      geos.forEach(g => g.dispose());
      return merged;
    };
    const bushGeo = makeClusterBushGeo();
    const bushMat = this.mat(0xffffff, { instanceColors: true, roughness: 0.78, flatShading: true, rimColor: 0x86efac, rimStrength: 0.18 });
    const bushCount = 650;
    const bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    bushMesh.receiveShadow = false;
    bushMesh.frustumCulled = false;

    const bPalette = [new THREE.Color(0x1f5c2e), new THREE.Color(0x286b35), new THREE.Color(0x184a28), new THREE.Color(0x36692f)];
    let bIdx = 0;
    for (let i = 0; i < bushCount * 2.2 && bIdx < bushCount; i++) {
      const bx = (Math.random() - 0.5) * 1050;
      const bz = (Math.random() - 0.5) * 1050;

      if (!this.canPlaceProp(bx, bz, 2.5)) continue;
      if (Math.hypot(bx + 135, bz - 228) < 28) continue;
      const by = this.getGroundHeight(bx, bz);
      if (by < -0.2) continue;

      dummy.position.set(bx, by - 0.05, bz);
      const bs = 0.72 + Math.random() * 0.55;
      dummy.scale.set(bs, bs * 0.9, bs);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.updateMatrix();

      bushMesh.setColorAt(bIdx, bz < -155 ? new THREE.Color(0x94a3b8) : bPalette[bIdx % bPalette.length]);
      bushMesh.setMatrixAt(bIdx, dummy.matrix);
      bIdx++;
    }
    bushMesh.count = bIdx;
    bushMesh.instanceMatrix.needsUpdate = true;
    if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
    this.addV2(bushMesh);

    // D) 6 Variações Esculpidas de Árvores de Alta Fidelidade
    this.buildV2SculptedTrees();
  }

  // 3. SEIS CLASSES DE ÁRVORES PROCEDURAIS — LOTADAS EM INSTANCEDMESH
  // Antes: ~240 grupos com ~7 malhas cada (~1.700 draw calls só de árvores).
  // Agora: 1 InstancedMesh por material de cada espécie (~13 no total).
  buildV2SculptedTrees() {
    const woodDark = this.mat(0x3b2416, { roughness: 0.90 });
    const woodBirch = this.mat(0xd8dee6, { roughness: 0.82 });
    const woodArcane = this.mat(0x1e1b2e, { roughness: 0.72 });
    const oakLeaf = this.mat(0x1f6b32, { roughness: 0.68, flatShading: true, rimColor: 0x86efac, rimStrength: 0.18 });
    const pineLeaf = this.mat(0x16532e, { roughness: 0.72, flatShading: true, rimColor: 0x6ee7b7, rimStrength: 0.16 });
    const pineSnowLeaf = this.mat(0xdbeafe, { roughness: 0.62, flatShading: true, rimColor: 0xffffff, rimStrength: 0.20 });
    const cherryLeaf = this.mat(0xf472b6, { roughness: 0.58, flatShading: true, rimColor: 0xfce7f3, rimStrength: 0.22 });
    const cherryPetal = this.mat(0xfbcfe8, { roughness: 0.55 });
    const willowLeaf = this.mat(0x15803d, { roughness: 0.62, flatShading: true, rimColor: 0xa7f3d0, rimStrength: 0.18 });
    const birchLeaf = this.mat(0x65a30d, { roughness: 0.64, flatShading: true, rimColor: 0xd9f99d, rimStrength: 0.18 });
    const arcaneLeaf = this.mat(0x9333ea, { roughness: 0.52, flatShading: true, emissive: 0x581c87, emissiveIntensity: 0.28 });

    const part = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Matrix4();
      m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
      m.setPosition(x, y, z);
      return { geo, mat, matrix: m };
    };

    // A) Carvalho ancestral: raízes expostas e copa em 4 blocos
    const oakParts = [part(new THREE.CylinderGeometry(0.85, 1.45, 11, 8), woodDark, 0, 5.5, 0)];
    {
      const rootGeo = new THREE.ConeGeometry(0.45, 2.8, 5);
      for (let r = 0; r < 4; r++) {
        const a = (r / 4) * Math.PI * 2;
        oakParts.push(part(rootGeo, woodDark, Math.cos(a) * 1.3, 0.7, Math.sin(a) * 1.3, Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45));
      }
      const fol = [[0, 10.5, 0, 4.4], [2.2, 9.2, 1.4, 3.4], [-2.0, 9.4, -1.6, 3.2], [1.2, 11.8, -1.8, 2.8]];
      fol.forEach(([fx, fy, fz, fr]) => {
        oakParts.push(part(new THREE.DodecahedronGeometry(fr, 1), oakLeaf, fx, fy, fz));
      });
    }

    // B) Conífera nórdica em 5 camadas (verde e nevada)
    const pinePartsFor = (snowy) => {
      const parts = [part(new THREE.CylinderGeometry(0.48, 0.85, 14, 7), woodDark, 0, 7, 0)];
      const tiers = [
        [6.2, 4.2, 4.2, pineLeaf],
        [8.8, 3.5, 3.8, pineLeaf],
        [11.2, 2.8, 3.4, pineLeaf],
        [13.4, 2.1, 3.0, snowy ? pineSnowLeaf : pineLeaf],
        [15.4, 1.2, 2.5, snowy ? pineSnowLeaf : pineLeaf]
      ];
      tiers.forEach(([y, r, h, mat]) => {
        parts.push(part(new THREE.ConeGeometry(r, h, 7), mat, 0, y, 0));
      });
      return parts;
    };

    // C) Cerejeira oriental com tapete de pétalas
    const cherryParts = [
      part(new THREE.CylinderGeometry(0.65, 0.95, 5.5, 7), woodDark, 0, 2.7, 0, 0, 0, 0.14),
      part(new THREE.CylinderGeometry(0.45, 0.65, 5.0, 7), woodDark, 0.6, 7.0, 0, 0, 0, -0.18)
    ];
    [[0.8, 9.8, 0, 3.6], [-1.6, 8.8, 1.2, 2.8], [2.2, 9.2, -1.4, 2.6], [0.2, 11.2, 1.0, 2.4]].forEach(([cx, cy, cz, cr]) => {
      cherryParts.push(part(new THREE.DodecahedronGeometry(cr, 1), cherryLeaf, cx, cy, cz));
    });
    cherryParts.push(part(new THREE.CylinderGeometry(2.8, 3.2, 0.08, 8), cherryPetal, 0, 0.05, 0));

    // D) Salgueiro fluvial com cortinas pendentes
    const willowParts = [
      part(new THREE.CylinderGeometry(0.75, 1.35, 10, 8), woodDark, 0, 5, 0, 0, 0, 0.16),
      part(new THREE.SphereGeometry(5.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), willowLeaf, 0.6, 10.5, 0)
    ];
    {
      const vineGeo = new THREE.CylinderGeometry(0.28, 0.48, 4.6, 5);
      for (let w = 0; w < 6; w++) {
        const a = (w / 6) * Math.PI * 2;
        willowParts.push(part(vineGeo, willowLeaf, 0.6 + Math.cos(a) * 3.4, 7.4, Math.sin(a) * 3.4));
      }
    }

    // E) Bétula prateada esbelta
    const birchParts = [part(new THREE.CylinderGeometry(0.38, 0.62, 13, 7), woodBirch, 0, 6.5, 0)];
    {
      const ringGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 7);
      [3.0, 6.5, 9.5].forEach((ny) => birchParts.push(part(ringGeo, woodDark, 0, ny, 0)));
      [10.5, 12.8, 14.5].forEach((by, idx) => {
        birchParts.push(part(new THREE.DodecahedronGeometry(2.8 - idx * 0.6, 1), birchLeaf, (idx % 2 === 0 ? 0.4 : -0.4), by, 0));
      });
    }

    // F) Árvore arcana de Battleworld
    const arcaneParts = [part(new THREE.CylinderGeometry(0.55, 1.1, 11, 6), woodArcane, 0, 5.5, 0, 0, 0.4, 0)];
    [[0, 10.5, 0, 3.2], [1.8, 9.0, 1.2, 2.2], [-1.6, 8.8, -1.4, 2.0]].forEach(([ox, oy, oz, or]) => {
      arcaneParts.push(part(new THREE.OctahedronGeometry(or, 1), arcaneLeaf, ox, oy, oz));
    });

    const defs = {
      oak: { parts: oakParts, instances: [] },
      pine: { parts: pinePartsFor(false), instances: [] },
      pineSnow: { parts: pinePartsFor(true), instances: [] },
      cherry: { parts: cherryParts, instances: [] },
      willow: { parts: willowParts, instances: [] },
      birch: { parts: birchParts, instances: [] },
      arcane: { parts: arcaneParts, instances: [] }
    };

    const _pos = new THREE.Vector3();
    const _quat = new THREE.Quaternion();
    const _scl = new THREE.Vector3();
    const _axisY = new THREE.Vector3(0, 1, 0);
    const _mtx = new THREE.Matrix4();
    const place = (key, x, y, z, s) => {
      _pos.set(x, y, z);
      _quat.setFromAxisAngle(_axisY, Math.random() * Math.PI * 2);
      _scl.set(s, s, s);
      _mtx.compose(_pos, _quat, _scl);
      defs[key].instances.push(_mtx.clone());
    };

    let placed = 0;
    for (let i = 0; i < 480 && placed < 240; i++) {
      const tx = (Math.random() - 0.5) * 1150;
      const tz = (Math.random() - 0.5) * 1150;
      if (!this.canPlaceProp(tx, tz, 4.8)) continue;
      if (Math.hypot(tx + 135, tz - 228) < 34) continue;
      const ty = this.getGroundHeight(tx, tz);
      if (ty < -0.15) continue;

      const scale = 0.85 + Math.random() * 0.45;
      let key;
      if (tz < -180) key = 'pineSnow';
      else if (Math.abs(tz + 108) < 35 || (tx > 80 && tz > -120 && tz < 30)) key = 'willow';
      else if (tz > 40 && tz < 260 && Math.abs(tx) < 120) key = Math.random() < 0.55 ? 'cherry' : 'birch';
      else if (tx < -180) key = Math.random() < 0.65 ? 'pine' : 'arcane';
      else key = Math.random() < 0.60 ? 'oak' : 'birch';

      place(key, tx, ty, tz, key === 'pine' ? scale * 1.15 : scale);

      const h = key === 'birch' ? 15
        : key === 'oak' ? 13
        : key === 'arcane' ? 13
        : key === 'cherry' ? 12
        : key === 'willow' ? 12.5
        : 16;
      this.addCollider(tx, tz, 2.6 * scale, 2.6 * scale, h * scale);
      this.swingAnchors.push(new THREE.Vector3(tx, ty + h * scale, tz));
      placed++;
    }

    let treeMeshes = 0;
    Object.keys(defs).forEach((key) => {
      const def = defs[key];
      if (!def.instances.length) return;
      const byMat = new Map();
      def.parts.forEach((p) => {
        if (!byMat.has(p.mat.uuid)) byMat.set(p.mat.uuid, { mat: p.mat, geos: [] });
        const g = p.geo.clone();
        g.applyMatrix4(p.matrix);
        byMat.get(p.mat.uuid).geos.push(g);
      });
      byMat.forEach((bucket) => {
        const merged = v2MergeGeometries(bucket.geos);
        bucket.geos.forEach((g) => g.dispose());
        if (!merged) return;
        const im = new THREE.InstancedMesh(merged, bucket.mat, def.instances.length);
        for (let n = 0; n < def.instances.length; n++) im.setMatrixAt(n, def.instances[n]);
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = false;
        im.receiveShadow = true;
        im.frustumCulled = false;
        this.addV2(im);
        treeMeshes++;
      });
    });
    this._v2TreeInstances = placed;
    this._v2TreeMeshes = treeMeshes;
  }

  // 4. DETALHAMENTO URBANO DE DOOMSTADT (FLOREIRAS, BARRIS, ESTANDARTES & PRAÇAS)
  buildV2DoomstadtVillageDetails() {
    const woodMat = this.mat(0x3b251a, { roughness: 0.85 });
    const bannerGreen = this.mat(0x065f46, { metalness: 0.45, roughness: 0.55 });

    // Pilhas de Caixas e Barris de Comércio nos terraços da vila
    const propClusters = [
      { x: -32, z: 120 }, { x: 32, z: 120 },
      { x: -28, z: 75 },  { x: 36, z: 85 },
      { x: -35, z: 195 }, { x: 32, z: 195 }
    ];
    propClusters.forEach((cl) => {
      const g = new THREE.Group();
      g.position.set(cl.x, 0, cl.z);

      for (let b = 0; b < 3; b++) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 1.6, 8), woodMat);
        barrel.position.set((b - 1) * 1.5, 0.8, 0);
        g.add(barrel);
      }
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), woodMat);
      crate.position.set(0.5, 2.2, 0);
      g.add(crate);

      this.addV2(g);
      this.addCollider(cl.x, cl.z, 3.5, 2.5, 3.2);
    });

    // Estandartes de Latvéria suspensos por hastes de ferro nas fachadas de Doomstadt
    const ironRodMat = this.mat(0x1e2536, { metalness: 0.85, roughness: 0.28 });
    const goldTrimMat = this.mat(0xd4a848, { metalness: 0.85, roughness: 0.25 });
    const bannerMat = this.mat(0x065f46, { roughness: 0.62, doubleSided: true, clothWave: 0.5 });
    [-14.2, 14.2].forEach((bx) => {
      const dir = bx > 0 ? -1 : 1;
      [120, 86, 46].forEach((bz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 6.2, 6), ironRodMat);
        post.position.set(bx, 3.1, bz);
        const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.10, 0.10), goldTrimMat);
        crossArm.position.set(bx + dir * 0.7, 5.9, bz);
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.8, 1, 6), bannerMat);
        banner.position.set(bx + dir * 0.7, 4.45, bz);
        const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldTrimMat);
        crest.position.set(bx + dir * 0.7, 4.7, bz + 0.04);
        this.addV2(post);
        this.addV2(crossArm);
        this.addV2(banner);
        this.addV2(crest);
        this.swingAnchors.push(new THREE.Vector3(bx, 6.5, bz));
      });
    });
  }

  // 5. APRIMORAMENTO DO RIO LATVER E DA PONTE IMPERIAL
  buildV2RiverAndBridgeEnhancements() {
    const stoneMat = this.mat(0x334155, { roughness: 0.75 });
    const torchFlame = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    // Braseiros ornamentados na Ponte Imperial
    [-13.5, 13.5].forEach((px) => {
      [-135, -118, -98, -80].forEach((pz) => {
        const bz = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.2, 8), stoneMat);
        bz.position.set(px, 1.8, pz);
        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), torchFlame);
        flame.position.set(px, 2.6, pz);
        this.addV2(bz);
        this.addV2(flame);

        this.brazierLights.push({ pos: new THREE.Vector3(px, 2.6, pz), r: 0.96, g: 0.62, b: 0.14, range: 14.0 });
      });
    });

    // Seixos e rochas polidas nas margens do Rio Latver
    for (let rx = -260; rx <= 260; rx += 45) {
      if (Math.abs(rx) < 26) continue;
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), stoneMat);
      rk.scale.set(1.4, 0.6, 1.2);
      rk.position.set(rx, -0.2, -108 + Math.sin(rx * 0.05) * 12);
      this.addV2(rk);
      this.addCollider(rx, -108 + Math.sin(rx * 0.05) * 12, 3.5, 3.5, 2.5);
    }
  }

  // 6. CASTELO DE DOOM 2.0 (ESTÁTUA COLOSSAL DO SOBERANO, MURALHAS GÓTICAS E HOLOFOTES)
  buildV2CastleDoomEnhancements() {
    const darkIronMat = this.mat(0x0f172a, { metalness: 0.92, roughness: 0.24, rimColor: 0x34d399, rimStrength: 0.35 });
    const gothicStoneMat = this.mat(0x1e293b, { map: ProceduralTextures.createGothicStoneTexture(), roughness: 0.78, flatShading: true });
    const goldMat = this.mat(0xd97706, { metalness: 0.90, roughness: 0.20, rimColor: 0xfef08a });
    const emeraldCoreMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const capeEmeraldMat = this.mat(0x064e3b, { roughness: 0.58, rimColor: 0x34d399 });
    const bannerGreenMat = this.mat(0x065f46, { roughness: 0.65, side: THREE.DoubleSide });

    const statueGrp = new THREE.Group();
    statueGrp.position.set(0, 0, -395);

    // Pedestal monumental em degraus chanfrados com anéis de bronze
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 1.4, 8), darkIronMat);
    step1.position.y = 0.7;
    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 1.6, 8), gothicStoneMat);
    step2.position.y = 2.2;
    const step3 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 1.4, 8), darkIronMat);
    step3.position.y = 3.7;
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.22, 6, 16), goldMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 4.4;
    statueGrp.add(step1, step2, step3, trimRing);

    // Pernas monumentais blindadas em postura de soberania
    [-0.95, 0.95].forEach(sx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 4.8, 8), darkIronMat);
      leg.position.set(sx, 6.8, 0.05);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.78, 8, 8), goldMat);
      knee.position.set(sx, 7.8, 0.45);
      knee.scale.set(1.0, 1.0, 0.6);
      statueGrp.add(leg, knee);
    });

    // Tronco e couraça de titânio esculpida
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.8, 5.4, 8), darkIronMat);
    torso.position.set(0, 11.5, 0);
    torso.scale.set(1.15, 1.0, 0.88);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.05, 0.75, 8), goldMat);
    belt.position.set(0, 9.2, 0);
    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), goldMat);
    buckle.scale.set(1.0, 1.3, 0.4);
    buckle.position.set(0, 9.2, 1.7);
    statueGrp.add(torso, belt, buckle);

    // Peitoral ornamental com medalhões e corrente de ouro da capa
    const chain = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.16, 6, 12, Math.PI), goldMat);
    chain.position.set(0, 13.2, 1.4);
    chain.rotation.z = Math.PI;
    const medL = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.24, 8), goldMat);
    medL.rotation.x = Math.PI / 2;
    medL.position.set(-1.65, 13.2, 1.3);
    const medR = medL.clone();
    medR.position.x = 1.65;
    statueGrp.add(chain, medL, medR);

    // Capa monumental de Dr. Destino (volumétrica com dobras góticas)
    const capeGeo = new THREE.CylinderGeometry(2.4, 4.6, 9.8, 10, 1, true, -Math.PI * 0.78, Math.PI * 1.56);
    const cape = new THREE.Mesh(capeGeo, capeEmeraldMat);
    cape.position.set(0, 9.6, -0.6);
    statueGrp.add(cape);

    // Braço direito erguido para a frente empunhando o Orbe Arcano do Multiverso
    const armR1 = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.6, 3.2, 8), darkIronMat);
    armR1.position.set(2.4, 12.8, 1.1);
    armR1.rotation.set(-0.85, 0, -0.35);
    const gauntletR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 1.3), goldMat);
    gauntletR.position.set(3.1, 14.1, 2.7);
    const arcaneOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 1), emeraldCoreMat);
    arcaneOrb.position.set(3.1, 15.2, 2.7);
    statueGrp.add(armR1, gauntletR, arcaneOrb);
    this.animatedObjects.push({ type: 'spin', mesh: arcaneOrb, speed: 2.2 });

    // Braço esquerdo na cintura em postura imponente
    const armL1 = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.6, 3.2, 8), darkIronMat);
    armL1.position.set(-2.5, 11.2, 0.2);
    armL1.rotation.set(0.18, 0, 0.58);
    const gauntletL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 1.1), goldMat);
    gauntletL.position.set(-2.0, 9.6, 0.6);
    statueGrp.add(armL1, gauntletL);

    // Cabeça, Capuz Gótico e Máscara esculpida
    const hood = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.8, 8), capeEmeraldMat);
    hood.position.set(0, 15.6, -0.2);
    hood.rotation.x = -0.14;
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.05, 2.2, 6), darkIronMat);
    mask.position.set(0, 14.6, 0.65);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.6), darkIronMat);
    brow.position.set(0, 15.1, 1.25);
    brow.rotation.x = 0.25;
    [-0.42, 0.42].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.22), emeraldCoreMat);
      eye.position.set(ex, 14.85, 1.28);
      statueGrp.add(eye);
    });
    statueGrp.add(hood, mask, brow);
    this.addV2(statueGrp);
    this.addCollider(0, -395, 7.2, 7.2, 18);
    this.swingAnchors.push(new THREE.Vector3(0, 16.5, -395));

    // 4 Estandartes Imperiais ao longo da calçada da ponte do fosso
    [-30, 30].forEach(sx => {
      [-425, -465].forEach(sz => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 14, 8), darkIronMat);
        pole.position.set(sx, 7.0, sz);
        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), goldMat);
        finial.position.set(sx, 14.2, sz);
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 7.5), bannerGreenMat);
        banner.position.set(sx - Math.sign(sx) * 1.25, 9.8, sz);
        banner.rotation.y = Math.sign(sx) * Math.PI / 2;
        this.addV2(pole);
        this.addV2(finial);
        this.addV2(banner);
        this.addCollider(sx, sz, 1.2, 1.2, 14);
      });
    });

    // 2 Holofotes de busca nos baluartes
    [-48, 48].forEach((tx) => {
      const searchLight = new THREE.SpotLight(0x10b981, 2.8, 150, Math.PI * 0.2, 0.45);
      searchLight.position.set(tx, 52, -480);
      const targetObj = new THREE.Object3D();
      targetObj.position.set(tx, 0, -390);
      this.scene.add(targetObj);
      searchLight.target = targetObj;
      this.addV2(searchLight);
      this._v2Searchlights.push({ light: searchLight, target: targetObj, baseAngle: tx > 0 ? 0 : Math.PI });
      this.swingAnchors.push(new THREE.Vector3(tx, 52, -480));
    });
  }

  // 7. DETALHES DE AMBIENTAÇÃO NOS BIOMAS
  buildV2BiomeAtmosphereDetails() {
    // Cogumelos Mágicos Bioluminescentes na Floresta Negra (x ~ -330, z ~ 30)
    const mushMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    const woodMat = this.mat(0x271911);
    for (let m = 0; m < 8; m++) {
      const mang = (m / 8) * Math.PI * 2;
      const mx = -330 + Math.cos(mang) * 24;
      const mz = 30 + Math.sin(mang) * 24;

      const mStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 3.2, 8), woodMat);
      mStalk.position.set(mx, 1.6, mz);
      const mCap = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mushMat);
      mCap.position.set(mx, 3.2, mz);
      this.addV2(mStalk);
      this.addV2(mCap);

      this.brazierLights.push({ pos: new THREE.Vector3(mx, 3.2, mz), r: 0.75, g: 0.45, b: 0.98, range: 12.0 });
    }

    // Braço Colossal Articulado de Sentinela na Cratera (x ~ 330, z ~ 30)
    const armMat = this.mat(0x4c1d95, { metalness: 0.82, roughness: 0.28, rimColor: 0xf97316 });
    const steelMat = this.mat(0x334155, { metalness: 0.88, roughness: 0.25 });
    const armGrp = new THREE.Group();
    armGrp.position.set(362, this.getGroundHeight(362, 58), 58);
    armGrp.rotation.set(0.18, 0.45, -0.52);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.0, 14, 8), armMat);
    forearm.position.y = 7.0;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.8, 8), steelMat);
    cuff.position.y = 14.2;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 2.2), steelMat);
    palm.position.y = 16.5;
    const palmCore = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.4, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    palmCore.rotation.x = Math.PI / 2;
    palmCore.position.y = 16.5;
    armGrp.add(forearm, cuff, palm, palmCore);
    for (let f = -1.5; f <= 1.5; f += 1.0) {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.4, 0.85), armMat);
      finger.position.set(f * 1.05, 19.4, 0.4);
      finger.rotation.x = 0.35;
      armGrp.add(finger);
    }
    this.addV2(armGrp);
    this.addCollider(362, 58, 6.5, 6.5, 18);
    this.swingAnchors.push(new THREE.Vector3(362, 18, 58));
  }

  // 8. ELEMENTOS VIVOS NO CÉU (DIRIGÍVEIS E PÁSSAROS)
  buildV2LivingSkyElements() {
    for (let a = 0; a < 4; a++) {
      const g = new THREE.Group();

      // --- Envelope (casco) em fuso: lathe de perfil suave, nao cilindro ---
      const hullMat = this.mat(0x1c2b45, { metalness: 0.55, roughness: 0.42, rimColor: 0x7dd3fc });
      const trimMat = this.mat(0x0f766e, { metalness: 0.7, roughness: 0.32, emissive: 0x0d9488, emissiveIntensity: 0.25 });
      const brassMat = this.mat(0xb98b2e, { metalness: 0.9, roughness: 0.3, rimColor: 0xfde68a });
      const glassMat = new THREE.MeshBasicMaterial({ color: 0xffe08a });

      const profile = [
        [0.15, -17.5], [1.1, -15.8], [2.9, -13.0], [4.3, -9.0],
        [5.0, -3.5], [5.05, 1.0], [4.75, 5.5], [3.9, 9.5],
        [2.5, 13.0], [1.1, 15.6], [0.2, 17.2]
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const hullGeo = new THREE.LatheGeometry(profile, 16);
      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.rotation.z = -Math.PI / 2;
      hull.castShadow = true;
      g.add(hull);

      // Anéis de blindagem e faixa imperial
      for (const rx of [-11, -5, 2, 8.5]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(5.02, 0.16, 5, 20), rx === 2 ? brassMat : trimMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = rx;
        ring.scale.set(1, 1, 0.96);
        g.add(ring);
      }
      // Faixa de identificação no dorso
      const spineStripe = new THREE.Mesh(new THREE.BoxGeometry(24, 0.14, 2.6), trimMat);
      spineStripe.position.set(-1, 5.02, 0);
      spineStripe.rotation.z = 0.005;
      g.add(spineStripe);

      // --- Quatro lemes de cauda ---
      const finShape = new THREE.Shape();
      finShape.moveTo(0, 0);
      finShape.lineTo(-9.2, 0.4);
      finShape.lineTo(-8.4, 5.4);
      finShape.lineTo(-2.6, 3.0);
      finShape.lineTo(0, 0.8);
      const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.36, bevelEnabled: false });
      finGeo.translate(0, 0, -0.18);
      const finMat = this.mat(0x0e7490, { metalness: 0.6, roughness: 0.4, rimColor: 0x67e8f9 });
      for (let f = 0; f < 4; f++) {
        const fg = new THREE.Group();
        fg.rotation.x = Math.PI / 4 + f * Math.PI / 2;
        const fin = new THREE.Mesh(finGeo, finMat);
        fin.position.set(-8.6, 3.4, 0);
        fg.add(fin);
        g.add(fg);
      }
      // Pequena barbatana dorsal dianteira
      const trimFin = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.6, 0.3), finMat);
      trimFin.position.set(9.5, 4.9, 0);
      trimFin.rotation.z = -0.22;
      g.add(trimFin);

      // --- Nacele / gôndola com janelas acesas ---
      const gondola = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.9, 4.0), this.mat(0x111827, { roughness: 0.6 }));
      gondola.position.set(0.5, -5.1, 0);
      gondola.castShadow = true;
      g.add(gondola);
      const keel = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.6, 4.6), brassMat);
      keel.position.set(0.5, -6.55, 0);
      g.add(keel);
      for (let w = 0; w < 6; w++) {
        for (const side of [-1, 1]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.12), glassMat);
          win.position.set(-4.2 + w * 1.75, -4.9, side * 2.02);
          g.add(win);
        }
      }
      // Cabine de comando na proa, com visor curvo
      const bridge = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hullMat);
      bridge.position.set(7.2, -3.6, 0);
      bridge.rotation.x = Math.PI;
      g.add(bridge);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 2.1), glassMat);
      visor.position.set(8.6, -3.4, 0);
      g.add(visor);

      // --- Propulsores laterais com pás ---
      for (const side of [-1, 1]) {
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 5.2, 8), this.mat(0x1f2937, { metalness: 0.75, roughness: 0.3 }));
        nacelle.rotation.z = Math.PI / 2;
        nacelle.position.set(-1.5, -3.4, side * 4.2);
        g.add(nacelle);
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 1.0), hullMat);
        pylon.position.set(-1.5, -4.6, side * 3.2);
        g.add(pylon);
        const hub = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 8), brassMat);
        hub.rotation.z = -Math.PI / 2;
        hub.position.set(-4.4, -3.4, side * 4.2);
        g.add(hub);
        // Disco de pás (lê como hélice girando à distância)
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(1.7, 16),
          new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
        );
        disc.rotation.y = Math.PI / 2;
        disc.position.set(-4.95, -3.4, side * 4.2);
        g.add(disc);
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.3), brassMat);
          blade.position.set(-4.9, -3.4, side * 4.2);
          blade.rotation.x = (b / 3) * Math.PI * 2;
          blade.rotation.z = (b / 3) * Math.PI * 2;
          g.add(blade);
        }
      }

      // Emblema de Doom na lateral
      const crest = new THREE.Mesh(new THREE.CircleGeometry(1.5, 6), brassMat);
      crest.rotation.y = -Math.PI / 2;
      crest.position.set(1.5, 0.4, 4.85);
      g.add(crest);

      this.addV2(g);
      this._v2Airships.push({
        mesh: g,
        rad: 420 + a * 110,
        spd: 0.07 + a * 0.02,
        cy: 135 + a * 16,
        phase: a * 1.57
      });
    }

    for (let b = 0; b < 18; b++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.4, 4), this.mat(0x0f172a));
      body.rotation.x = Math.PI / 2;
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), this.mat(0x1e293b, { side: THREE.DoubleSide }));
      wL.position.x = -0.9;
      const wR = wL.clone();
      wR.position.x = 0.9;
      g.add(body, wL, wR);

      this.addV2(g);
      this._v2Birds.push({
        mesh: g,
        wL,
        wR,
        rad: 180 + Math.random() * 260,
        spd: 0.28 + Math.random() * 0.15,
        cy: 38 + Math.random() * 45,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  // 9. NOVO LOCAL: VILA DOS ARTESÃOS & FERREIROS (SCHLOSSTADT)
  // Praça com relógio, fonte, capela, 6 casas enxaimel detalhadas, moinho,
  // forja e mercado. Tudo é lotado por material: ~12 draw calls para a vila.
  buildV2SchlosstadtArtisanVillage() {
    const vx = -135, vz = 228;
    const vy = this.getGroundHeight(vx, vz);

    const stoneMat = this.mat(0xffffff, {
      map: ProceduralTextures.createGothicStoneTexture(),
      mapScale: [2, 2],
      roughness: 0.86
    });
    const plasterMats = [
      this.mat(0xffffff, { map: ProceduralTextures.createPlasterWallTexture('#e8dcc4'), mapScale: [2, 2], roughness: 0.82 }),
      this.mat(0xffffff, { map: ProceduralTextures.createPlasterWallTexture('#d9e0e6'), mapScale: [2, 2], roughness: 0.82 }),
      this.mat(0xffffff, { map: ProceduralTextures.createPlasterWallTexture('#e3d2b4'), mapScale: [2, 2], roughness: 0.82 })
    ];
    const woodMat = this.mat(0xffffff, {
      map: ProceduralTextures.createWoodPlankTexture('#4a3020'),
      mapScale: [2, 2],
      roughness: 0.82
    });
    const darkWoodMat = this.mat(0xffffff, {
      map: ProceduralTextures.createWoodPlankTexture('#2b1a10'),
      mapScale: [2, 2],
      roughness: 0.88
    });
    const roofMats = [
      this.mat(0xffffff, { map: ProceduralTextures.createTerracottaRoofTexture('#8f3b2e', '#c76148'), mapScale: [2, 3], roughness: 0.70 }),
      this.mat(0xffffff, { map: ProceduralTextures.createTerracottaRoofTexture('#3c4a6b', '#5b6f96'), mapScale: [2, 3], roughness: 0.66 }),
      this.mat(0xffffff, { map: ProceduralTextures.createTerracottaRoofTexture('#7c4a2a', '#b5713f'), mapScale: [2, 3], roughness: 0.74 })
    ];
    const glassMat = this.mat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 1.7, roughness: 0.22 });
    const ironMat = this.mat(0x1e2536, { metalness: 0.86, roughness: 0.28 });
    const clothMats = [
      this.mat(0xffffff, { map: ProceduralTextures.createAwningTexture('#b91c1c', '#f8fafc'), mapScale: [1, 1], roughness: 0.8 }),
      this.mat(0xffffff, { map: ProceduralTextures.createAwningTexture('#1d4ed8', '#f8fafc'), mapScale: [1, 1], roughness: 0.8 }),
      this.mat(0xffffff, { map: ProceduralTextures.createAwningTexture('#047857', '#f8fafc'), mapScale: [1, 1], roughness: 0.8 })
    ];
    const signMats = {
      bread: this.mat(0xffffff, { map: ProceduralTextures.createShopSignTexture('bread'), roughness: 0.7 }),
      anvil: this.mat(0xffffff, { map: ProceduralTextures.createShopSignTexture('anvil'), roughness: 0.7 }),
      mug: this.mat(0xffffff, { map: ProceduralTextures.createShopSignTexture('mug'), roughness: 0.7 }),
      key: this.mat(0xffffff, { map: ProceduralTextures.createShopSignTexture('key'), roughness: 0.7 })
    };
    const flowerMats = [
      this.mat(0xf43f5e, { emissive: 0x881337, emissiveIntensity: 0.12 }),
      this.mat(0xfbbf24, { emissive: 0x92400e, emissiveIntensity: 0.12 }),
      this.mat(0xa855f7, { emissive: 0x581c87, emissiveIntensity: 0.12 })
    ];
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xd1d5db, transparent: true, opacity: 0.17, depthWrite: false });
    const clockMat = this.mat(0xffffff, { map: ProceduralTextures.createClockFaceTexture(), emissive: 0xfef3c7, emissiveIntensity: 0.18, roughness: 0.5 });
    const stainedMat = this.mat(0xffffff, { map: ProceduralTextures.createStainedGlassTexture(), emissive: 0x7c3aed, emissiveIntensity: 0.45, roughness: 0.4 });
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    const batch = new V2StaticBatch();
    const root = new THREE.Group();

    // Pavimento de paralelepípedos na praça central de Schlosstadt
    const cobbleMat = this.mat(0xffffff, {
      map: ProceduralTextures.createCobblestoneTexture(),
      mapScale: [7, 7],
      roughness: 0.78
    });
    const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(28, 29, 0.26, 24), cobbleMat);
    plazaDisc.position.set(vx, vy + 0.05, vz);
    root.add(plazaDisc);

    const addMesh = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    };
    const addBox = (parent, w, h, d, x, y, z, mat, ry = 0) => addMesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, ry, 0);
    const addCyl = (parent, rt, rb, h, seg, x, y, z, mat, rx = 0, ry = 0, rz = 0) => addMesh(parent, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz);
    const addCone = (parent, r, h, seg, x, y, z, mat, ry = 0) => addMesh(parent, new THREE.ConeGeometry(r, h, seg), mat, x, y, z, 0, ry, 0);

    const addWindow = (parent, x, y, z, w, h, ry, opts = {}) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      addBox(g, w + 0.34, h + 0.34, 0.16, 0, 0, 0, darkWoodMat);
      addBox(g, w, h, 0.08, 0, 0, 0.10, glassMat);
      addBox(g, w + 0.52, 0.13, 0.24, 0, h * 0.5 + 0.07, 0.15, stoneMat);
      addBox(g, w + 0.52, 0.13, 0.24, 0, -h * 0.5 - 0.07, 0.15, stoneMat);
      addBox(g, 0.13, h + 0.34, 0.24, -w * 0.5 - 0.07, 0, 0.15, stoneMat);
      addBox(g, 0.13, h + 0.34, 0.24, w * 0.5 + 0.07, 0, 0.15, stoneMat);
      addBox(g, 0.07, h, 0.13, 0, 0, 0.17, darkWoodMat);
      addBox(g, w, 0.07, 0.13, 0, 0, 0.17, darkWoodMat);
      addBox(g, w + 0.64, 0.17, 0.42, 0, -h * 0.5 - 0.19, 0.22, stoneMat);
      if (opts.shutters !== false) {
        [-1, 1].forEach((side) => {
          addBox(g, w * 0.46, h * 0.94, 0.09, side * w * 0.78, 0, 0.22, woodMat);
          for (let s = -2; s <= 2; s++) {
            addBox(g, w * 0.40, 0.035, 0.04, side * w * 0.78, s * h * 0.16, 0.28, darkWoodMat);
          }
        });
      }
      if (opts.flowers !== false) {
        addBox(g, w * 0.95, 0.28, 0.40, 0, -h * 0.5 - 0.40, 0.34, darkWoodMat);
        for (let f = 0; f < 5; f++) {
          addBox(g, 0.13, 0.13, 0.13, (f - 2) * w * 0.16, -h * 0.5 - 0.24, 0.38, flowerMats[f % flowerMats.length]);
        }
      }
      parent.add(g);
    };

    const addDoor = (parent, x, y, z, ry) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      addBox(g, 1.95, 3.3, 0.22, 0, 1.65, 0, stoneMat);
      addBox(g, 1.52, 2.92, 0.18, 0, 1.46, 0.10, darkWoodMat);
      for (let p = -2; p <= 2; p++) {
        addBox(g, 0.21, 2.70, 0.05, p * 0.28, 1.46, 0.20, woodMat);
      }
      addMesh(g, new THREE.TorusGeometry(0.96, 0.12, 6, 14, Math.PI), stoneMat, 0, 3.18, 0.10);
      addBox(g, 0.10, 0.10, 0.10, 0.48, 1.42, 0.22, ironMat);
      addBox(g, 2.25, 0.22, 0.95, 0, 0.11, 0.52, stoneMat);
      addBox(g, 0.08, 0.55, 0.08, -1.35, 3.25, 0.12, ironMat);
      addBox(g, 0.34, 0.44, 0.34, -1.35, 2.95, 0.12, glassMat);
      parent.add(g);
    };

    const addTimber = (parent, w, d, lowerH, upperH, over, baseY) => {
      const zF = d * 0.5 + over + 0.05;
      const zB = -d * 0.5 - over - 0.05;
      const y1 = baseY + lowerH;
      const y2 = y1 + upperH;
      const posts = [-w * 0.5 + 0.16, -w / 6, w / 6, w * 0.5 - 0.16];
      posts.forEach((x) => {
        addBox(parent, 0.18, upperH, 0.14, x, (y1 + y2) * 0.5, zF, darkWoodMat);
        addBox(parent, 0.18, upperH, 0.14, x, (y1 + y2) * 0.5, zB, darkWoodMat);
      });
      [-w * 0.5 + 0.16, w * 0.5 - 0.16].forEach((x) => {
        addBox(parent, 0.18, lowerH, 0.14, x, baseY + lowerH * 0.5, zF + 0.02, darkWoodMat);
        addBox(parent, 0.18, lowerH, 0.14, x, baseY + lowerH * 0.5, zB - 0.02, darkWoodMat);
      });
      [baseY, y1, y2 - 0.08].forEach((y) => {
        addBox(parent, w + over * 2 + 0.2, 0.20, 0.16, 0, y, zF, darkWoodMat);
        addBox(parent, w + over * 2 + 0.2, 0.20, 0.16, 0, y, zB, darkWoodMat);
      });
      [-d * 0.5 + 0.16, d * 0.5 - 0.16].forEach((z) => {
        addBox(parent, 0.14, upperH, 0.18, -w * 0.5 - over - 0.05, (y1 + y2) * 0.5, z, darkWoodMat);
        addBox(parent, 0.14, upperH, 0.18, w * 0.5 + over + 0.05, (y1 + y2) * 0.5, z, darkWoodMat);
      });
      const brace = (x, y, rz) => {
        const m = addBox(parent, 0.16, 1.85, 0.13, x, y, zF + 0.02, darkWoodMat);
        m.rotation.z = rz;
      };
      brace(-w * 0.30, y1 + upperH * 0.52, 0.58);
      brace(w * 0.30, y1 + upperH * 0.52, -0.58);
    };

    const addBalcony = (parent, w, d, over, y) => {
      const z = d * 0.5 + over + 0.72;
      addBox(parent, w * 0.74, 0.18, 1.35, 0, y + 0.10, z, woodMat);
      addBox(parent, w * 0.74, 0.10, 0.10, 0, y + 1.05, z + 0.62, woodMat);
      addBox(parent, 0.10, 1.05, 0.10, -w * 0.35, y + 0.58, z + 0.62, woodMat);
      addBox(parent, 0.10, 1.05, 0.10, w * 0.35, y + 0.58, z + 0.62, woodMat);
      for (let b = -3; b <= 3; b++) {
        addBox(parent, 0.07, 0.95, 0.07, b * w * 0.095, y + 0.55, z + 0.62, darkWoodMat);
      }
      [-1, 1].forEach((s) => {
        const m = addBox(parent, 0.14, 0.85, 0.14, s * w * 0.30, y - 0.32, z - 0.1, woodMat);
        m.rotation.x = 0.55;
      });
    };

    const addAwning = (parent, x, z, mat) => {
      const a = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 1.5), mat);
      a.position.set(x, 3.55, z + 0.72);
      a.rotation.x = -0.30;
      parent.add(a);
      addBox(parent, 0.06, 2.7, 0.06, x - 1.55, 1.35, z + 1.35, ironMat);
      addBox(parent, 0.06, 2.7, 0.06, x + 1.55, 1.35, z + 1.35, ironMat);
    };

    const addSign = (parent, x, y, z, mat) => {
      addBox(parent, 0.08, 0.08, 1.05, x, y + 0.72, z + 0.48, ironMat);
      addBox(parent, 0.05, 0.45, 0.05, x, y + 0.52, z + 0.98, ironMat);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.86, 0.09), mat);
      board.position.set(x, y + 0.10, z + 0.98);
      parent.add(board);
    };

    const buildHouse = (cfg) => {
      const g = new THREE.Group();
      const gy = this.getGroundHeight(cfg.x, cfg.z);
      g.position.set(cfg.x, gy, cfg.z);
      g.rotation.y = cfg.rot || 0;

      const w = cfg.w, d = cfg.d;
      const lowerH = cfg.lowerH, upperH = cfg.upperH, over = 0.42;
      const baseY = 1.0;
      const wallMat = plasterMats[cfg.plaster % plasterMats.length];
      const roofMat = roofMats[cfg.roof % roofMats.length];

      addBox(g, w + 0.55, baseY, d + 0.55, 0, baseY * 0.5, 0, stoneMat);
      addBox(g, w, lowerH, d, 0, baseY + lowerH * 0.5, 0, wallMat);
      addBox(g, w + over * 2 + 0.30, 0.35, d + over * 2 + 0.30, 0, baseY + lowerH, 0, darkWoodMat);
      addBox(g, w + over * 2, upperH, d + over * 2, 0, baseY + lowerH + upperH * 0.5, 0, wallMat);

      const roofY = baseY + lowerH + upperH;
      const roofH = cfg.roofH;
      const gable = new THREE.Mesh(v2GableWallGeometry(w + over * 2, roofH, d + over * 2), wallMat);
      gable.position.y = roofY;
      g.add(gable);
      const roof = new THREE.Mesh(v2RoofSlopesGeometry(w + over * 2 + 1.15, d + over * 2 + 1.35, roofH), roofMat);
      roof.position.y = roofY;
      g.add(roof);
      addBox(g, 0.24, 0.24, d + over * 2 + 1.6, 0, roofY + roofH, 0, darkWoodMat);
      addBox(g, w + over * 2 + 1.35, 0.18, 0.22, 0, roofY - 0.08, (d + over * 2 + 1.35) * 0.5, darkWoodMat);
      addBox(g, w + over * 2 + 1.35, 0.18, 0.22, 0, roofY - 0.08, -(d + over * 2 + 1.35) * 0.5, darkWoodMat);

      const chX = cfg.chimneyX || w * 0.28;
      const chZ = -d * 0.18;
      addBox(g, 1.25, roofH + 2.3, 1.25, chX, roofY + (roofH + 2.3) * 0.5 - 0.5, chZ, stoneMat);
      addBox(g, 1.55, 0.26, 1.55, chX, roofY + roofH + 1.85, chZ, stoneMat);
      for (let s = 0; s < 3; s++) {
        addMesh(g, new THREE.SphereGeometry(0.48 + s * 0.17, 6, 4), smokeMat, chX + s * 0.34, roofY + roofH + 2.25 + s * 0.62, chZ);
      }

      addTimber(g, w, d, lowerH, upperH, over, baseY);

      const zF = d * 0.5 + over + 0.10;
      addWindow(g, -w * 0.26, baseY + lowerH * 0.55, zF, 1.45, 1.65, 0, { flowers: true });
      addWindow(g, w * 0.26, baseY + lowerH * 0.55, zF, 1.45, 1.65, 0, { flowers: true });
      addWindow(g, -w * 0.26, baseY + lowerH + upperH * 0.55, zF, 1.45, 1.65, 0, { flowers: true });
      addWindow(g, w * 0.26, baseY + lowerH + upperH * 0.55, zF, 1.45, 1.65, 0, { flowers: true });
      addWindow(g, w * 0.5 + over + 0.10, baseY + lowerH + upperH * 0.55, 0, 1.25, 1.45, Math.PI * 0.5, { flowers: false });
      addWindow(g, -w * 0.5 - over - 0.10, baseY + lowerH * 0.55, 0, 1.25, 1.45, -Math.PI * 0.5, { flowers: false });

      addDoor(g, cfg.doorX || 0, 0, zF + 0.02, 0);
      if (cfg.balcony) addBalcony(g, w, d, over, baseY + lowerH + 0.05);
      if (cfg.awning !== null && cfg.awning !== undefined) addAwning(g, cfg.doorX || 0, zF, clothMats[cfg.awning % clothMats.length]);
      if (cfg.sign) addSign(g, w * 0.38, 4.0, zF, signMats[cfg.sign]);

      // Props against the front wall
      addCyl(g, 0.55, 0.62, 1.35, 8, -w * 0.5 - 0.9, 0.68, d * 0.18, woodMat);
      addBox(g, 1.1, 1.1, 1.1, w * 0.5 + 1.0, 0.55, d * 0.05, woodMat, 0.3);
      addBox(g, 0.9, 0.9, 0.9, w * 0.5 + 1.3, 0.45, -d * 0.15, darkWoodMat, -0.2);

      batch.addGroup(g);
      v2DisposeGroup(g);
      const footprint = Math.max(w, d) + 1.8;
      this.addCollider(cfg.x, cfg.z, footprint, footprint, roofY + roofH + 2.4);
      this.swingAnchors.push(new THREE.Vector3(cfg.x, gy + roofY + roofH, cfg.z));
    };

    const houseConfigs = [
      { x: -162, z: 207, rot: 0.35, w: 9.0, d: 8.0, lowerH: 3.6, upperH: 3.2, roofH: 4.0, plaster: 0, roof: 0, balcony: true, sign: 'bread', awning: 0, doorX: 1.8 },
      { x: -108, z: 207, rot: -0.35, w: 9.5, d: 8.5, lowerH: 3.8, upperH: 3.4, roofH: 4.2, plaster: 1, roof: 1, balcony: false, sign: 'anvil', awning: 1, doorX: -1.5 },
      { x: -165, z: 232, rot: 1.45, w: 8.5, d: 9.0, lowerH: 3.6, upperH: 3.2, roofH: 3.8, plaster: 2, roof: 2, balcony: true, sign: 'mug', awning: 2, doorX: 0 },
      { x: -105, z: 232, rot: -1.45, w: 8.5, d: 9.0, lowerH: 3.7, upperH: 3.3, roofH: 4.0, plaster: 0, roof: 0, balcony: false, sign: 'key', awning: 0, doorX: 0 },
      { x: -158, z: 256, rot: 0.15, w: 9.0, d: 8.0, lowerH: 3.5, upperH: 3.1, roofH: 3.8, plaster: 1, roof: 1, balcony: true, sign: null, awning: 1, doorX: 1.5 },
      { x: -112, z: 256, rot: -0.15, w: 9.0, d: 8.0, lowerH: 3.6, upperH: 3.2, roofH: 4.0, plaster: 2, roof: 2, balcony: false, sign: 'bread', awning: 2, doorX: -1.5 }
    ];
    houseConfigs.forEach(buildHouse);

    // --- Praça: relógio, fonte, capela, mercado e postes ---
    const clockGroup = new THREE.Group();
    clockGroup.position.set(-135, this.getGroundHeight(-135, 198), 198);
    addBox(clockGroup, 9.2, 1.2, 9.2, 0, 0.6, 0, stoneMat);
    addBox(clockGroup, 7.6, 4.0, 7.6, 0, 2.6, 0, stoneMat);
    addBox(clockGroup, 6.0, 18.0, 6.0, 0, 13.6, 0, stoneMat);
    [[-3.05, -3.05], [3.05, -3.05], [-3.05, 3.05], [3.05, 3.05]].forEach(([bx, bz]) => {
      addBox(clockGroup, 1.0, 18.0, 1.0, bx, 13.6, bz, stoneMat);
    });
    addBox(clockGroup, 7.2, 5.2, 7.2, 0, 25.2, 0, stoneMat);
    const faceGeo = new THREE.PlaneGeometry(3.4, 3.4);
    addMesh(clockGroup, faceGeo, clockMat, 0, 25.2, 3.66, 0, 0, 0);
    addMesh(clockGroup, faceGeo, clockMat, 0, 25.2, -3.66, 0, Math.PI, 0);
    addMesh(clockGroup, faceGeo, clockMat, 3.66, 25.2, 0, 0, Math.PI * 0.5, 0);
    addMesh(clockGroup, faceGeo, clockMat, -3.66, 25.2, 0, 0, -Math.PI * 0.5, 0);
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI * 0.5;
      addBox(clockGroup, 1.2, 2.4, 0.18, Math.sin(a) * 3.06, 13.0, Math.cos(a) * 3.06, darkWoodMat, a);
    }
    addCone(clockGroup, 5.4, 8.0, 8, 0, 31.8, 0, roofMats[0]);
    addCyl(clockGroup, 0.07, 0.07, 2.4, 5, 0, 36.6, 0, ironMat);
    addBox(clockGroup, 1.2, 0.08, 0.08, 0, 37.2, 0, ironMat);
    batch.addGroup(clockGroup);
    v2DisposeGroup(clockGroup);
    this.addCollider(-135, 198, 10.0, 10.0, 38);
    this.swingAnchors.push(new THREE.Vector3(-135, 38, 198));

    const fountain = new THREE.Group();
    fountain.position.set(-135, this.getGroundHeight(-135, 228), 228);
    addCyl(fountain, 4.8, 5.2, 1.0, 8, 0, 0.5, 0, stoneMat);
    addCyl(fountain, 4.3, 4.3, 0.12, 8, 0, 1.02, 0, waterMat);
    addCyl(fountain, 1.1, 1.35, 2.4, 8, 0, 2.2, 0, stoneMat);
    addCyl(fountain, 2.4, 2.6, 0.5, 8, 0, 3.4, 0, stoneMat);
    addCyl(fountain, 2.1, 2.1, 0.12, 8, 0, 3.68, 0, waterMat);
    addCyl(fountain, 0.25, 0.38, 1.8, 6, 0, 4.6, 0, stoneMat);
    for (let j = 0; j < 4; j++) {
      const a = j * Math.PI * 0.5 + Math.PI * 0.25;
      const jet = addCyl(fountain, 0.05, 0.13, 1.5, 5, Math.cos(a) * 2.5, 4.3, Math.sin(a) * 2.5, waterMat);
      jet.rotation.z = Math.cos(a) * 0.30;
      jet.rotation.x = Math.sin(a) * 0.30;
    }
    for (let b = 0; b < 4; b++) {
      const a = b * Math.PI * 0.5;
      addBox(fountain, 2.4, 0.32, 0.65, Math.cos(a) * 7.1, 0.46, Math.sin(a) * 7.1, stoneMat, -a);
      addBox(fountain, 0.24, 0.55, 0.45, Math.cos(a) * 7.1 - Math.sin(a) * 0.85, 0.22, Math.sin(a) * 7.1 + Math.cos(a) * 0.85, stoneMat, -a);
      addBox(fountain, 0.24, 0.55, 0.45, Math.cos(a) * 7.1 + Math.sin(a) * 0.85, 0.22, Math.sin(a) * 7.1 - Math.cos(a) * 0.85, stoneMat, -a);
    }
    batch.addGroup(fountain);
    v2DisposeGroup(fountain);
    this.addCollider(-135, 228, 11, 11, 5.5);
    this.swingAnchors.push(new THREE.Vector3(-135, 6, 228));

    const chapel = new THREE.Group();
    chapel.position.set(-135, this.getGroundHeight(-135, 278), 278);
    addBox(chapel, 10.0, 7.0, 18.0, 0, 3.5, 0, stoneMat);
    const chapelRoof = new THREE.Mesh(v2RoofSlopesGeometry(11.6, 19.6, 4.6), roofMats[1]);
    chapelRoof.position.y = 7.0;
    chapel.add(chapelRoof);
    const chapelGable = new THREE.Mesh(v2GableWallGeometry(10.0, 4.6, 18.0), stoneMat);
    chapelGable.position.y = 7.0;
    chapel.add(chapelGable);
    addMesh(chapel, new THREE.CircleGeometry(1.65, 16), stainedMat, 0, 9.6, 9.06);
    addDoor(chapel, 0, 0, 9.05, 0);
    addWindow(chapel, 5.06, 4.2, 0, 1.35, 2.2, Math.PI * 0.5, { flowers: false });
    addWindow(chapel, -5.06, 4.2, 0, 1.35, 2.2, -Math.PI * 0.5, { flowers: false });
    addBox(chapel, 4.0, 12.0, 4.0, -6.0, 6.0, 7.0, stoneMat);
    addCone(chapel, 3.2, 4.0, 4, -6.0, 14.0, 7.0, roofMats[0], Math.PI * 0.25);
    addCyl(chapel, 0.07, 0.07, 2.0, 5, -6.0, 16.6, 7.0, ironMat);
    addBox(chapel, 1.0, 0.10, 0.10, -6.0, 17.2, 7.0, ironMat);
    batch.addGroup(chapel);
    v2DisposeGroup(chapel);
    this.addCollider(-135, 278, 12.0, 19.0, 18.5);
    this.swingAnchors.push(new THREE.Vector3(-135, 18, 278));

    // Mercado de artesãos
    [[-147, 220, 0], [-123, 236, 1]].forEach(([sx, sz, ci]) => {
      const st = new THREE.Group();
      st.position.set(sx, this.getGroundHeight(sx, sz), sz);
      [[-2.4, -1.8], [2.4, -1.8], [-2.4, 1.8], [2.4, 1.8]].forEach(([px, pz]) => {
        addBox(st, 0.18, 3.0, 0.18, px, 1.5, pz, darkWoodMat);
      });
      addBox(st, 5.6, 0.22, 4.2, 0, 3.0, 0, clothMats[ci % clothMats.length]);
      addBox(st, 5.2, 0.85, 1.1, 0, 0.45, 1.2, woodMat);
      addBox(st, 0.9, 0.7, 0.7, -1.7, 1.15, 1.2, woodMat);
      addBox(st, 0.8, 0.6, 0.8, 1.5, 1.1, 1.2, darkWoodMat);
      batch.addGroup(st);
      v2DisposeGroup(st);
      this.addCollider(sx, sz, 5.8, 4.4, 3.2);
    });

    // Moinho animado (torre/tejado lotados; pás separadas para girar)
    const wmX = -178, wmZ = 262;
    const wmY = this.getGroundHeight(wmX, wmZ);
    const wm = new THREE.Group();
    wm.position.set(wmX, wmY, wmZ);
    addCyl(wm, 4.2, 6.2, 16, 10, 0, 8, 0, stoneMat);
    addCone(wm, 5.0, 5.5, 10, 0, 18.7, 0, roofMats[0]);
    addBox(wm, 1.2, 2.2, 0.3, 0, 2.0, 5.9, darkWoodMat);
    batch.addGroup(wm);
    v2DisposeGroup(wm);
    const bladeHub = new THREE.Group();
    bladeHub.position.set(wmX, wmY + 16.5, wmZ + 5.4);
    for (let p = 0; p < 4; p++) {
      const pang = (p / 4) * Math.PI * 2;
      const bladeArm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 10.5, 1.6), woodMat);
      bladeArm.position.set(Math.cos(pang) * 5.2, Math.sin(pang) * 5.2, 0);
      bladeArm.rotation.z = pang;
      bladeHub.add(bladeArm);
    }
    this.addV2(bladeHub);
    this._v2WindmillBlades.push(bladeHub);
    this.addCollider(wmX, wmZ, 8.5, 8.5, 21);
    this.swingAnchors.push(new THREE.Vector3(wmX, wmY + 20, wmZ));

    // Forja sem luz dinâmica (emissivo + braseiro global)
    const forge = new THREE.Group();
    forge.position.set(-96, this.getGroundHeight(-96, 212), 212);
    addBox(forge, 3.6, 2.3, 3.6, 0, 1.15, 0, stoneMat);
    addCyl(forge, 0.8, 1.1, 8.5, 8, 0, 5.0, 0, stoneMat);
    addMesh(forge, new THREE.OctahedronGeometry(0.7, 0), fireMat, 0, 2.45, 0);
    addBox(forge, 0.8, 0.9, 1.6, 2.4, 0.9, 0, ironMat);
    addBox(forge, 1.8, 0.5, 1.0, 0.2, 0.25, 2.3, darkWoodMat);
    batch.addGroup(forge);
    v2DisposeGroup(forge);
    this.addCollider(-96, 212, 5.2, 5.2, 9.5);
    this.brazierLights.push({ pos: new THREE.Vector3(-96, 2.6, 212), r: 0.98, g: 0.45, b: 0.12, range: 16.0 });

    // Postes de iluminação da praça
    [[-135, 212], [-147, 228], [-123, 228], [-135, 244], [-155, 216], [-115, 240]].forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, this.getGroundHeight(lx, lz), lz);
      addCyl(lp, 0.10, 0.20, 5.5, 6, 0, 2.75, 0, ironMat);
      addBox(lp, 0.45, 0.55, 0.45, 0, 5.55, 0, glassMat);
      addCone(lp, 0.38, 0.35, 4, 0, 5.95, 0, ironMat);
      batch.addGroup(lp);
      v2DisposeGroup(lp);
      this.addCollider(lx, lz, 0.7, 0.7, 6);
    });

    const drawCalls = batch.build(root);
    this.addV2(root);
    this._v2VillageDrawCalls = drawCalls;
    this._v2VillageCenter = new THREE.Vector3(vx, vy, vz);
  }

  // 10. NOVO LOCAL: PORTO IMPERIAL DE KARSTSTADT (FAROL TEXTURIZADO, PÍER COM GUARDA-CORPO & BARCOS)
  buildV2KarststadtFisherHarbor() {
    const hx = 145, hz = -35;
    const hy = this.getGroundHeight(hx, hz);
    const woodMat = this.mat(0xffffff, { map: ProceduralTextures.createWoodPlankTexture('#4a3020'), mapScale: [2, 2], roughness: 0.85 });
    const darkWood = this.mat(0xffffff, { map: ProceduralTextures.createWoodPlankTexture('#2b1a10'), mapScale: [2, 2], roughness: 0.88 });
    const stoneWhite = this.mat(0xffffff, { map: ProceduralTextures.createPlasterWallTexture('#e2e8f0'), mapScale: [2, 2], roughness: 0.68 });
    const stoneRed = this.mat(0xffffff, { map: ProceduralTextures.createTerracottaRoofTexture('#8f2d24', '#b9483b'), mapScale: [2, 2], roughness: 0.70 });
    const stoneMat = this.mat(0xffffff, { map: ProceduralTextures.createGothicStoneTexture(), mapScale: [2, 2], roughness: 0.82 });
    const ironMat = this.mat(0x1e2536, { metalness: 0.86, roughness: 0.28 });
    const sailMat = this.mat(0xf8fafc, { roughness: 0.75, doubleSided: true });
    const glowMat = this.mat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.8 });

    const batch = new V2StaticBatch();
    const harborRoot = new THREE.Group();

    // A) Píer de Madeira com pranchas, guarda-corpo e postes de amarração
    const pierGroup = new THREE.Group();
    pierGroup.position.set(hx - 15, hy + 0.55, hz);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(32, 0.55, 6.5), woodMat);
    pierGroup.add(deck);
    for (let p = -14; p <= 14; p += 7) {
      [-2.85, 2.85].forEach(pz => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 6), darkWood);
        pil.position.set(p, -1.6, pz);
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.85, 6), darkWood);
        bollard.position.set(p, 0.65, pz);
        pierGroup.add(pil, bollard);
      });
    }
    [-2.85, 2.85].forEach(pz => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(28, 0.14, 0.14), darkWood);
      rail.position.set(0, 0.85, pz);
      pierGroup.add(rail);
    });
    batch.addGroup(pierGroup);
    v2DisposeGroup(pierGroup);
    this.addCollider(hx - 15, hz, 32, 7.0, 2.5);

    // B) Farol Costeiro Imperial (26m com base octogonal de pedra, faixas e passarela)
    const lhGroup = new THREE.Group();
    lhGroup.position.set(hx + 12, this.getGroundHeight(hx + 12, hz + 22), hz + 22);
    const lhPlinth = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.2, 2.2, 8), stoneMat);
    lhPlinth.position.y = 1.1;
    const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.8, 4.5, 10), stoneMat);
    lhBase.position.y = 4.4;
    const lhTower1 = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.8, 8.0, 12), stoneWhite);
    lhTower1.position.y = 10.6;
    const lhTower2 = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 4.0, 8.0, 12), stoneRed);
    lhTower2.position.y = 18.6;
    const lhBalcony = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.4, 1.0, 12), ironMat);
    lhBalcony.position.y = 23.0;
    const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 3.0, 10), glowMat);
    lhLantern.position.y = 25.0;
    const lhCap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.6, 10), ironMat);
    lhCap.position.y = 28.2;
    const lhDoor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 0.4), darkWood);
    lhDoor.position.set(0, 2.6, 5.6);
    lhGroup.add(lhPlinth, lhBase, lhTower1, lhTower2, lhBalcony, lhLantern, lhCap, lhDoor);
    batch.addGroup(lhGroup);
    v2DisposeGroup(lhGroup);
    this.addCollider(hx + 12, hz + 22, 11.0, 11.0, 29);
    this.swingAnchors.push(new THREE.Vector3(hx + 12, hy + 28, hz + 22));
    this.brazierLights.push({ pos: new THREE.Vector3(hx + 12, hy + 25, hz + 22), r: 1.0, g: 0.85, b: 0.25, range: 28.0 });

    // C) 2 Barcos Esculpidos (proa afilada, mastro, vela latina e bancos)
    for (let b = 0; b < 2; b++) {
      const bx = hx - 22 + b * 11;
      const bz = hz + (b === 0 ? 5.8 : -5.8);
      const boat = new THREE.Group();
      boat.position.set(bx, this.getGroundHeight(bx, bz) + 0.45, bz);
      boat.rotation.y = 0.22 * (b === 0 ? 1 : -1);
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.05, 6.2, 8), darkWood);
      hull.rotation.z = Math.PI / 2;
      hull.scale.set(1.0, 1.0, 0.58);
      const deckPlank = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 2.1), woodMat);
      deckPlank.position.y = 0.45;
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.2, 6), darkWood);
      bow.rotation.z = -Math.PI / 2;
      bow.scale.set(0.6, 1.0, 1.0);
      bow.position.set(3.8, 0.18, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 5.8, 6), woodMat);
      mast.position.set(0.4, 3.2, 0);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.6), sailMat);
      sail.position.set(0.4, 3.6, 0.12);
      sail.rotation.y = 0.25;
      boat.add(hull, deckPlank, bow, mast, sail);
      batch.addGroup(boat);
      v2DisposeGroup(boat);
      this.addCollider(bx, bz, 7.8, 3.2, 5.0);
    }

    // D) Armazém Portuário Enxaimel com Telhado Duas Águas
    const sx = hx + 18, sz = hz - 12;
    const sy = this.getGroundHeight(sx, sz);
    const shedGrp = new THREE.Group();
    shedGrp.position.set(sx, sy, sz);
    const shedPlinth = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.1, 9.2), stoneMat);
    shedPlinth.position.y = 0.55;
    const shedBody = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.2, 8.5), woodMat);
    shedBody.position.y = 3.6;
    const shedGable = new THREE.Mesh(v2GableWallGeometry(10.5, 3.4, 8.5), woodMat);
    shedGable.position.y = 6.2;
    const shedRoof = new THREE.Mesh(v2RoofSlopesGeometry(11.8, 9.8, 3.4), stoneRed);
    shedRoof.position.y = 6.2;
    const shedDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, 0.3), darkWood);
    shedDoor.position.set(0, 2.4, 4.3);
    shedGrp.add(shedPlinth, shedBody, shedGable, shedRoof, shedDoor);
    batch.addGroup(shedGrp);
    v2DisposeGroup(shedGrp);
    this.addCollider(sx, sz, 11.4, 9.4, 9.5);
    this.swingAnchors.push(new THREE.Vector3(sx, sy + 9.5, sz));

    batch.build(harborRoot);
    this.addV2(harborRoot);
  }

  // 11. NOVO LOCAL: MONASTÉRIO DE KAMAR-LATVÉRIA (PAGODE ESCULPIDO EM LACA, PEDRA E TELHA DOURADA)
  buildV2CelestialMonastery() {
    const mx = -230, mz = -210;
    const my = this.getGroundHeight(mx, mz);
    const stoneMat = this.mat(0xffffff, { map: ProceduralTextures.createGothicStoneTexture(), mapScale: [3, 3], roughness: 0.78 });
    const templeWall = this.mat(0xffffff, { map: ProceduralTextures.createPlasterWallTexture('#efe6d5'), mapScale: [2, 2], roughness: 0.74 });
    const lacquerWood = this.mat(0xffffff, { map: ProceduralTextures.createWoodPlankTexture('#6e1d1b'), mapScale: [2, 2], roughness: 0.62 });
    const darkRoof = this.mat(0xffffff, { map: ProceduralTextures.createTerracottaRoofTexture('#263248', '#47597a'), mapScale: [3, 3], roughness: 0.58 });
    const templeGold = this.mat(0xd4a848, { metalness: 0.85, roughness: 0.25, rimColor: 0xfef08a });
    const windowGlow = this.mat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 1.4 });
    const blueFlameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const batch = new V2StaticBatch();
    const monasteryRoot = new THREE.Group();
    const mGrp = new THREE.Group();
    mGrp.position.set(mx, my, mz);

    // Plataforma escalonada em 3 terraços octogonais de pedra esculpida (sem azul saturado!)
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 15.6, 1.1, 8), stoneMat);
    step1.position.y = 0.55;
    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.0, 0.9, 8), stoneMat);
    step2.position.y = 1.55;
    const step3 = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.8, 0.6, 8), lacquerWood);
    step3.position.y = 2.25;
    mGrp.add(step1, step2, step3);

    // Escadaria frontal com guarda-corpos
    for (let s = 0; s < 4; s++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 1.2), stoneMat);
      stair.position.set(0, 0.28 + s * 0.52, 14.8 - s * 1.05);
      mGrp.add(stair);
    }

    // 1º Pavimento com paredes de reboco creme, 8 colunas de laca vermelha e portas iluminadas
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.8, 8.6), templeWall);
    floor1.position.y = 4.9;
    mGrp.add(floor1);
    for (let cx of [-4.4, 4.4]) {
      for (let cz of [-4.4, 4.4]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.0, 8), lacquerWood);
        col.position.set(cx, 4.9, cz);
        mGrp.add(col);
      }
    }
    for (let f = 0; f < 4; f++) {
      const a = f * Math.PI * 0.5;
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.4, 0.25), lacquerWood);
      door.position.set(Math.sin(a) * 4.38, 4.2, Math.cos(a) * 4.38);
      door.rotation.y = a;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.30), windowGlow);
      pane.position.set(Math.sin(a) * 4.40, 4.4, Math.cos(a) * 4.40);
      pane.rotation.y = a;
      mGrp.add(door, pane);
    }

    // Beirais orientais duplos em telha ardósia + friso dourado
    const eaves1 = new THREE.Mesh(new THREE.ConeGeometry(8.8, 2.4, 4), darkRoof);
    eaves1.position.y = 8.2;
    eaves1.rotation.y = Math.PI * 0.25;
    const trim1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 9.6), templeGold);
    trim1.position.y = 7.2;
    mGrp.add(eaves1, trim1);

    // 2º Pavimento recuado + cobertura imperial com pináculo dourado
    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 4.0, 6.0), templeWall);
    floor2.position.y = 10.8;
    const trim2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.26, 6.8), lacquerWood);
    trim2.position.y = 12.8;
    const eaves2 = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.6, 4), darkRoof);
    eaves2.position.y = 14.5;
    eaves2.rotation.y = Math.PI * 0.25;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.28, 3.2, 8), templeGold);
    finial.position.y = 17.4;
    mGrp.add(floor2, trim2, eaves2, finial);

    // Pavilhão do Sino Cerimonial em pórtico duplo (Torii-style)
    [-1.6, 1.6].forEach(bz => {
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.4, 8), lacquerWood);
      bPost.position.set(10.8, 3.8, bz);
      mGrp.add(bPost);
    });
    const bBeam = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 4.6), lacquerWood);
    bBeam.position.set(10.8, 6.4, 0);
    const bRoof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.4, 4), darkRoof);
    bRoof.position.set(10.8, 7.2, 0);
    bRoof.rotation.y = Math.PI * 0.25;
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 1.6, 10), templeGold);
    bell.position.set(10.8, 5.1, 0);
    mGrp.add(bBeam, bRoof, bell);

    // 4 Braseiros de Chama Azul nos cantos (sem PointLights pesados, usa brazierLights RGB limpo)
    for (let c = 0; c < 4; c++) {
      const cang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const bx = Math.cos(cang) * 11.5;
      const bz = Math.sin(cang) * 11.5;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.6, 6), stoneMat);
      ped.position.set(bx, 2.6, bz);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), blueFlameMat);
      flame.position.set(bx, 3.7, bz);
      mGrp.add(ped, flame);
      this.brazierLights.push({ pos: new THREE.Vector3(mx + bx, my + 3.7, mz + bz), r: 0.22, g: 0.74, b: 0.98, range: 16.0 });
    }

    batch.addGroup(mGrp);
    v2DisposeGroup(mGrp);
    batch.build(monasteryRoot);
    this.addV2(monasteryRoot);
    this.addCollider(mx, mz, 18, 18, 18);
    this.swingAnchors.push(new THREE.Vector3(mx, my + 18, mz));
  }

  // 12. NOVO LOCAL: BASTIÃO MILITAR STARK-LATVÉRIA (COLINA SUDESTE)
  buildV2StarkMilitaryBastion() {
    const bx = 225, bz = 225;
    const by = this.getGroundHeight(bx, bz);
    const darkMetal = this.mat(0x1e293b, { map: ProceduralTextures.createArmorCarbonTexture('#1e293b', '#334155'), mapScale: [3, 3], metalness: 0.88, roughness: 0.28 });
    const starkGold = this.mat(0xd4a848, { metalness: 0.85, roughness: 0.30, rimColor: 0xfef08a });
    const concreteMat = this.mat(0xffffff, { map: ProceduralTextures.createGothicStoneTexture(), mapScale: [3, 3], roughness: 0.84 });
    const visorGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const bastionGroup = new THREE.Group();
    bastionGroup.position.set(bx, by, bz);

    const bunker = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 9.8, 5.5, 8), concreteMat);
    bunker.position.y = 2.75;
    const bunkerRim = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 0.8, 8), darkMetal);
    bunkerRim.position.y = 5.6;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.4, 14, 8), darkMetal);
    tower.position.y = 12.5;
    const obsDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3.8, 2.2, 8), darkMetal);
    obsDeck.position.y = 18.8;
    const obsGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.9, 8), visorGlow);
    obsGlass.position.y = 19.2;
    bastionGroup.add(bunker, bunkerRim, tower, obsDeck, obsGlass);

    // Radar Parabólico Rotativo no topo da torre
    const radarPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.2, 6), darkMetal);
    radarPillar.position.y = 21.0;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), starkGold);
    dish.position.y = 22.4;
    dish.rotation.x = 0.55;
    bastionGroup.add(radarPillar, dish);
    this._v2RadarDishes.push(dish);

    // Heliponto Demarcado com 'H'
    const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 9.4, 0.55, 16), concreteMat);
    heliPad.position.set(-16, 0.25, 0);
    const ringMark = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.25, 4, 20), starkGold);
    ringMark.position.set(-16, 0.56, 0);
    ringMark.rotation.x = Math.PI / 2;
    const hBarL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 4.8), starkGold);
    hBarL.position.set(-17.8, 0.56, 0);
    const hBarR = hBarL.clone();
    hBarR.position.set(-14.2, 0.56, 0);
    const hCross = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.7), starkGold);
    hCross.position.set(-16.0, 0.56, 0);
    bastionGroup.add(heliPad, ringMark, hBarL, hBarR, hCross);

    [[-23, -7], [-23, 7], [-9, -7], [-9, 7]].forEach(([lx, lz]) => {
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.8, 6), darkMetal);
      beacon.position.set(lx, 0.4, lz);
      const rLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      rLamp.position.set(lx, 0.95, lz);
      bastionGroup.add(beacon, rLamp);
    });

    this.addV2(bastionGroup);
    this.addCollider(bx, bz, 15, 15, 24);
    this.swingAnchors.push(new THREE.Vector3(bx, by + 23, bz));
    this.swingAnchors.push(new THREE.Vector3(bx - 16, by + 12, bz));
  }

  // 13. NOVO LOCAL: RUÍNAS DA ANTIGA LATVÉRIA (ARCOS APOIADOS EM PILARES DE PEDRA, ZERO PEÇAS FLUTUANTES)
  buildV2AncientRuins() {
    const rx = -35, rz = 430;
    const ry = this.getGroundHeight(rx, rz);
    const ancientStone = this.mat(0xffffff, { map: ProceduralTextures.createGothicStoneTexture(), mapScale: [2, 2], roughness: 0.88 });
    const mossStone = this.mat(0x526b4d, { map: ProceduralTextures.createGothicStoneTexture(), mapScale: [2, 2], roughness: 0.86 });
    const goldMat = this.mat(0xd4a848, { metalness: 0.85, roughness: 0.28 });

    const ruinsGroup = new THREE.Group();
    ruinsGroup.position.set(rx, ry, rz);

    // Piso antigo quebrado sob as ruínas
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 0.55, 10), ancientStone);
    slab.position.y = 0.25;
    ruinsGroup.add(slab);

    // 2 Arcos Góticos apoiados firmemente sobre pilares duplos (sem arcos soltos no ar!)
    [
      { ax: -7.5, az: 0, rotY: 0.18, r: 5.8, h: 6.4, span: Math.PI, mat: ancientStone },
      { ax: 7.5,  az: -3, rotY: -0.22, r: 5.2, h: 5.8, span: Math.PI, mat: mossStone }
    ].forEach((ac) => {
      const ag = new THREE.Group();
      ag.position.set(ac.ax, 0, ac.az);
      ag.rotation.y = ac.rotY;
      [-ac.r, ac.r].forEach((px) => {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 2.3), ac.mat);
        plinth.position.set(px, 0.55, 0);
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.02, ac.h, 8), ac.mat);
        pier.position.set(px, ac.h * 0.5 + 0.5, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 2.2), ac.mat);
        cap.position.set(px, ac.h + 0.5, 0);
        ag.add(plinth, pier, cap);
      });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(ac.r, 0.85, 7, 16, ac.span), ac.mat);
      arch.position.set(0, ac.h + 0.5, 0);
      ag.add(arch);
      ruinsGroup.add(ag);
    });

    // 6 Colunas Dóricas (4 de pé com base + capitel, e 2 tombadas no chão)
    const colCoords = [
      [-13, -8.5, false], [-13, 8.5, false],
      [13, -8.5, false],  [13, 8.5, false],
      [-3.8, 5.2, true],  [4.8, -4.2, true]
    ];
    colCoords.forEach(([cx, cz, fallen]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.02, 8.8, 8), ancientStone);
      if (fallen) {
        col.position.set(cx, 0.95, cz);
        col.rotation.z = Math.PI * 0.48;
        col.rotation.y = 0.65;
      } else {
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.8, 2.3), ancientStone);
        base.position.set(cx, 0.4, cz);
        col.position.set(cx, 4.6, cz);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 2.4), ancientStone);
        cap.position.set(cx, 9.1, cz);
        ruinsGroup.add(base, cap);
      }
      ruinsGroup.add(col);
    });

    // Sarcófago / Relicário Ancestral no Centro
    const chestBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.4, 2.4), ancientStone);
    chestBase.position.set(0, 0.95, 0);
    const chestLid = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.6, 8, 1, false, 0, Math.PI), goldMat);
    chestLid.position.set(0, 1.65, 0);
    chestLid.rotation.z = Math.PI / 2;
    ruinsGroup.add(chestBase, chestLid);

    this.addV2(ruinsGroup);
    this.addCollider(rx, rz, 24, 18, 13);
    this.swingAnchors.push(new THREE.Vector3(rx, ry + 13, rz));
    this.swingAnchors.push(new THREE.Vector3(rx - 8, ry + 13, rz));
  }

  // 14. CRISTAIS COLECIONÁVEIS & ANCORAGENS DE TEIA EXTRAS
  // 16 Cristais de Loot integrados nos novos povoados e ruínas + dezenas de Swing Anchors
  buildV2InteractiveLootAndAnchors() {
    const newLootLocs = [
      // Schlosstadt (Vila dos Ferreiros)
      { x: -140, z: 235, col: 0xfacc15 },
      { x: -115, z: 205, col: 0x34d399 },
      { x: -130, z: 190, col: 0x38bdf8 },
      // Karststadt (Porto dos Pescadores)
      { x: 135, z: -40, col: 0x38bdf8 },
      { x: 155, z: -25, col: 0x2dd4bf },
      { x: 125, z: -55, col: 0xfacc15 },
      // Monastério Sagrado
      { x: -225, z: -215, col: 0xc084fc },
      { x: -235, z: -200, col: 0xa855f7 },
      // Bastião Militar Stark
      { x: 235, z: 235, col: 0xf59e0b },
      { x: 215, z: 215, col: 0x38bdf8 },
      // Ruínas da Velha Latvéria
      { x: -35, z: 425, col: 0xfacc15 },
      { x: -45, z: 435, col: 0x34d399 },
      { x: -25, z: 435, col: 0xec4899 },
      // Pontes & Passagens Montanhosas
      { x: -85, z: -108, col: 0x38bdf8 },
      { x: 85, z: -108, col: 0x38bdf8 },
      { x: 0, z: -370, col: 0x10b981 }
    ];

    newLootLocs.forEach((loc, idx) => {
      const ly = this.getGroundHeight(loc.x, loc.z) + 1.6;
      const grp = new THREE.Group();
      grp.position.set(loc.x, ly, loc.z);

      const gemGeo = new THREE.OctahedronGeometry(0.85, 0);
      const gemMat = new THREE.MeshBasicMaterial({ color: loc.col, wireframe: false });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      grp.add(gem);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.2, 0.08, 6, 16),
        new THREE.MeshBasicMaterial({ color: loc.col, transparent: true, opacity: 0.65 })
      );
      ring.rotation.x = Math.PI / 2;
      grp.add(ring);

      const crystalObj = {
        mesh: grp,
        gem,
        ring,
        pos: new THREE.Vector3(loc.x, ly, loc.z),
        baseY: ly,
        color: loc.col,
        collected: false,
        respawnTimer: 0,
        phase: idx * 0.75
      };

      this.addV2(grp);
      this._v2LootCrystals.push(crystalObj);
      if (this.lootCrystals) {
        this.lootCrystals.push(crystalObj);
      }
    });
  }

  // Descarte limpo e total de memória VRAM
  dispose() {
    if (this._v2Objects) {
      for (let i = 0; i < this._v2Objects.length; i++) {
        const obj = this._v2Objects[i];
        if (obj && obj.parent) obj.parent.remove(obj);
        if (obj && obj.traverse) {
          obj.traverse((c) => {
            if (c.geometry) c.geometry.dispose();
            if (c.material) {
              if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose && m.dispose());
              else if (c.material.dispose) c.material.dispose();
            }
          });
        }
      }
      this._v2Objects = [];
      this._v2Searchlights = [];
      this._v2Airships = [];
      this._v2Birds = [];
      this._v2WindmillBlades = [];
      this._v2RadarDishes = [];
      this._v2LootCrystals = [];
    }
    super.dispose();
  }

  // Tick de animação frame a frame de todos os elementos vivos do Mapa 2.0
  update(delta, time) {
    super.update(delta, time);

    // 1. Holofotes de busca do castelo
    if (this._v2Searchlights) {
      for (let i = 0; i < this._v2Searchlights.length; i++) {
        const sl = this._v2Searchlights[i];
        const ang = sl.baseAngle + time * 0.35;
        sl.target.position.x = sl.light.position.x + Math.sin(ang) * 90;
        sl.target.position.z = sl.light.position.z + Math.cos(ang) * 90;
      }
    }

    // 2. Dirigíveis imperiais em órbita
    if (this._v2Airships) {
      for (let i = 0; i < this._v2Airships.length; i++) {
        const a = this._v2Airships[i];
        const ang = time * a.spd + a.phase;
        a.mesh.position.set(Math.cos(ang) * a.rad, a.cy + Math.sin(time * 0.5 + a.phase) * 3.5, Math.sin(ang) * a.rad);
        a.mesh.rotation.y = -ang + Math.PI / 2;
      }
    }

    // 3. Pássaros do céu
    if (this._v2Birds) {
      for (let i = 0; i < this._v2Birds.length; i++) {
        const b = this._v2Birds[i];
        const ang = time * b.spd + b.phase;
        b.mesh.position.set(Math.cos(ang) * b.rad, b.cy + Math.sin(time * 1.8 + b.phase) * 1.8, Math.sin(ang) * b.rad);
        b.mesh.rotation.y = -ang + Math.PI / 2;
        const flap = Math.sin(time * 12 + b.phase) * 0.65;
        b.wL.rotation.z = flap;
        b.wR.rotation.z = -flap;
      }
    }

    // 4. Pás do Moinho de Vento de Schlosstadt
    if (this._v2WindmillBlades) {
      for (let i = 0; i < this._v2WindmillBlades.length; i++) {
        this._v2WindmillBlades[i].rotation.z += delta * 0.85;
      }
    }

    // 5. Radar Parabólico do Bastião Militar
    if (this._v2RadarDishes) {
      for (let i = 0; i < this._v2RadarDishes.length; i++) {
        this._v2RadarDishes[i].rotation.y += delta * 0.65;
      }
    }

    // 6. Animação de Flutuação e Rotação dos Novos Cristais V2
    if (this._v2LootCrystals) {
      for (let i = 0; i < this._v2LootCrystals.length; i++) {
        const c = this._v2LootCrystals[i];
        if (c.collected) {
          c.respawnTimer -= delta;
          if (c.respawnTimer <= 0) {
            c.collected = false;
            c.mesh.visible = true;
          }
        } else {
          c.mesh.position.y = c.baseY + Math.sin(time * 2.8 + c.phase) * 0.35;
          if (c.gem) c.gem.rotation.y += delta * 1.8;
          if (c.ring) c.ring.rotation.z += delta * 1.1;
        }
      }
    }
  }
}

// Global exposure
window.LatveriaWorldV2 = LatveriaWorldV2;
