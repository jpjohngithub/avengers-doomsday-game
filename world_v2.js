// ============================================================================
// AVENGERS: DOOMSDAY — LATVÉRIA 2.0 (AAA UPGRADED LATVERIA 1.0)
// EVOLUÇÃO DIRETA DO MAPA 1.0: 6 VARIAÇÕES DE ÁRVORES, VILAS EXPANDIDAS,
// FAROL COSTEIRO, MOINHO ANIMADO, MONASTÉRIO, BASTIÃO MILITAR E RUÍNAS
// ============================================================================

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
    this.buildV2DenseVegetation();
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

    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.65,
      side: THREE.DoubleSide
    });
    const grassCount = 20000;
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    grassMesh.receiveShadow = true;

    let gIdx = 0;
    for (let i = 0; i < grassCount * 1.6 && gIdx < grassCount; i++) {
      const gx = (Math.random() - 0.5) * 1150;
      const gz = (Math.random() - 0.5) * 1150;

      if (!this.canPlaceProp(gx, gz, 1.2)) continue;

      const gy = this.getGroundHeight(gx, gz);
      if (gy < -0.15) continue; // Pula leito dos lagos e rios

      const s = 0.65 + Math.random() * 0.8;
      dummy.position.set(gx, gy, gz);
      dummy.scale.set(s, s * (0.8 + Math.random() * 0.5), s);
      dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2);
      dummy.updateMatrix();

      // Cor adaptativa por bioma
      const color = new THREE.Color(
        gz < -160 ? 0xd1d5db : // Tundra Glacial (Prateada/Neve)
        gx < -180 ? 0x15803d : // Floresta Negra (Verde Escuro)
        gx > 180 ? 0xf97316 : // Cratera dos Sentinelas (Laranja/Cobre)
        gz > 350 ? 0x059669 : // Biomas do Sul (Esmeralda Tropical)
        0x22c55e // Vale de Doomstadt (Verde Viçoso)
      );
      grassMesh.setColorAt(gIdx, color);
      grassMesh.setMatrixAt(gIdx, dummy.matrix);
      gIdx++;
    }
    grassMesh.count = gIdx;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.addV2(grassMesh);

    // B) 3.500 Flores Silvestres e Canteiros Ornamentais
    const flowerGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const flowerMat = new THREE.MeshBasicMaterial();
    const flowerCount = 3500;
    const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);

    const fColors = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0xa855f7, 0xffffff, 0xec4899];
    let fIdx = 0;
    for (let i = 0; i < flowerCount * 2 && fIdx < flowerCount; i++) {
      const fx = (Math.random() - 0.5) * 1050;
      const fz = (Math.random() - 0.5) * 1050;

      if (!this.canPlaceProp(fx, fz, 1.1)) continue;
      const fy = this.getGroundHeight(fx, fz);
      if (fy < -0.15) continue;

      dummy.position.set(fx, fy + 0.35, fz);
      const fs = 0.75 + Math.random() * 0.65;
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

    // C) 1.400 Arbustos e Samambaias Volumosas
    const bushGeo = new THREE.DodecahedronGeometry(1.4, 1);
    const bushMat = this.mat(0x166534, { roughness: 0.75 });
    const bushCount = 1400;
    const bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    bushMesh.receiveShadow = true;

    let bIdx = 0;
    for (let i = 0; i < bushCount * 2 && bIdx < bushCount; i++) {
      const bx = (Math.random() - 0.5) * 1050;
      const bz = (Math.random() - 0.5) * 1050;

      if (!this.canPlaceProp(bx, bz, 2.4)) continue;
      const by = this.getGroundHeight(bx, bz);
      if (by < -0.2) continue;

      dummy.position.set(bx, by + 1.1, bz);
      const bs = 0.65 + Math.random() * 0.65;
      dummy.scale.set(bs, bs * 0.85, bs);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.updateMatrix();

      bushMesh.setMatrixAt(bIdx, dummy.matrix);
      bIdx++;
    }
    bushMesh.count = bIdx;
    bushMesh.instanceMatrix.needsUpdate = true;
    this.addV2(bushMesh);

    // D) 6 Variações Esculpidas de Árvores de Alta Fidelidade
    this.buildV2SculptedTrees();
  }

  // 3. SEIS CLASSES DE ÁRVORES PROCEDURAIS COM RICAS VARIAÇÕES BIÔMICAS
  buildV2SculptedTrees() {
    const woodDark = this.mat(0x271911, { roughness: 0.95 });
    const woodBirch = this.mat(0xe2e8f0, { roughness: 0.82 });
    const woodArcane = this.mat(0x0f172a, { roughness: 0.70 });
    const oakLeaf = this.mat(0x15803d, { roughness: 0.65 });
    const pineLeaf = this.mat(0x14532d, { roughness: 0.70 });
    const pineSnowLeaf = this.mat(0xe2e8f0, { roughness: 0.55 });
    const cherryLeaf = this.mat(0xf472b6, { roughness: 0.55 });
    const cherryPetal = this.mat(0xfbcfe8, { roughness: 0.50 });
    const willowLeaf = this.mat(0x059669, { roughness: 0.55, transparent: true, opacity: 0.90 });
    const birchLeaf = this.mat(0x84cc16, { roughness: 0.60 });
    const arcaneLeaf = this.mat(0xc084fc, { roughness: 0.45, emissive: 0x581c87, emissiveIntensity: 0.35 });

    // Helper: Carvalho Ancestral com raízes expostas e copa volumosa multicamada
    const buildOakTree = (x, y, z, s) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85 * s, 1.45 * s, 11 * s, 8), woodDark);
      trunk.position.y = 5.5 * s;
      g.add(trunk);

      // 4 Raízes salientes na base
      for (let r = 0; r < 4; r++) {
        const rang = (r / 4) * Math.PI * 2;
        const root = new THREE.Mesh(new THREE.ConeGeometry(0.45 * s, 2.8 * s, 5), woodDark);
        root.position.set(Math.cos(rang) * 1.3 * s, 0.7 * s, Math.sin(rang) * 1.3 * s);
        root.rotation.set(Math.sin(rang) * 0.45, 0, Math.cos(rang) * 0.45);
        g.add(root);
      }

      // Copa em 4 blocos de folhagem orgânica
      const foliagePos = [
        [0, 10.5 * s, 0, 4.4 * s],
        [2.2 * s, 9.2 * s, 1.4 * s, 3.4 * s],
        [-2.0 * s, 9.4 * s, -1.6 * s, 3.2 * s],
        [1.2 * s, 11.8 * s, -1.8 * s, 2.8 * s]
      ];
      foliagePos.forEach(([fx, fy, fz, fr]) => {
        const fol = new THREE.Mesh(new THREE.DodecahedronGeometry(fr, 1), oakLeaf);
        fol.position.set(fx, fy, fz);
        fol.castShadow = false;
        g.add(fol);
      });

      this.addV2(g);
      this.addCollider(x, z, 3.2 * s, 3.2 * s, 13 * s);
      this.swingAnchors.push(new THREE.Vector3(x, y + 13 * s, z));
    };

    // Helper: Conífera Nórdica em Camadas (Spruce / Alpine Pine de 5 níveis)
    const buildLayeredPine = (x, y, z, s, isSnowy = false) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.48 * s, 0.85 * s, 14 * s, 7), woodDark);
      trunk.position.y = 7 * s;
      g.add(trunk);

      const tiers = [
        { y: 6.2 * s, r: 4.2 * s, h: 4.2 * s, mat: pineLeaf },
        { y: 8.8 * s, r: 3.5 * s, h: 3.8 * s, mat: pineLeaf },
        { y: 11.2 * s, r: 2.8 * s, h: 3.4 * s, mat: pineLeaf },
        { y: 13.4 * s, r: 2.1 * s, h: 3.0 * s, mat: isSnowy ? pineSnowLeaf : pineLeaf },
        { y: 15.4 * s, r: 1.2 * s, h: 2.5 * s, mat: isSnowy ? pineSnowLeaf : pineLeaf }
      ];
      tiers.forEach((t) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), t.mat);
        cone.position.y = t.y;
        cone.castShadow = false;
        g.add(cone);
      });

      this.addV2(g);
      this.addCollider(x, z, 2.6 * s, 2.6 * s, 16 * s);
      this.swingAnchors.push(new THREE.Vector3(x, y + 16 * s, z));
    };

    // Helper: Cerejeira Oriental Florida (tronco curvo e folhagem rosada)
    const buildCherryTree = (x, y, z, s) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      // Tronco curvado em dois segmentos
      const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.65 * s, 0.95 * s, 5.5 * s, 7), woodDark);
      t1.position.set(0, 2.7 * s, 0);
      t1.rotation.z = 0.14;
      const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * s, 0.65 * s, 5.0 * s, 7), woodDark);
      t2.position.set(0.6 * s, 7.0 * s, 0);
      t2.rotation.z = -0.18;
      g.add(t1, t2);

      // Copas em nuvens rosadas
      const clusters = [
        [0.8 * s, 9.8 * s, 0, 3.6 * s],
        [-1.6 * s, 8.8 * s, 1.2 * s, 2.8 * s],
        [2.2 * s, 9.2 * s, -1.4 * s, 2.6 * s],
        [0.2 * s, 11.2 * s, 1.0 * s, 2.4 * s]
      ];
      clusters.forEach(([cx, cy, cz, cr]) => {
        const cMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), cherryLeaf);
        cMesh.position.set(cx, cy, cz);
        cMesh.castShadow = false;
        g.add(cMesh);
      });

      // Tapete de pétalas no chão
      const petals = new THREE.Mesh(new THREE.CylinderGeometry(2.8 * s, 3.2 * s, 0.08, 8), cherryPetal);
      petals.position.y = 0.05;
      g.add(petals);

      this.addV2(g);
      this.addCollider(x, z, 2.4 * s, 2.4 * s, 12 * s);
      this.swingAnchors.push(new THREE.Vector3(x, y + 12 * s, z));
    };

    // Helper: Salgueiro Fluvial com cortinas pendentes sobre a água
    const buildWillowTree = (x, y, z, s) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * s, 1.35 * s, 10 * s, 8), woodDark);
      trunk.position.set(0, 5 * s, 0);
      trunk.rotation.z = 0.16;
      g.add(trunk);

      // Cúpula central
      const dome = new THREE.Mesh(new THREE.SphereGeometry(5.2 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), willowLeaf);
      dome.position.set(0.6 * s, 10.5 * s, 0);
      g.add(dome);

      // 6 Ramos pendentes verticais
      for (let w = 0; w < 6; w++) {
        const wang = (w / 6) * Math.PI * 2;
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.48 * s, 4.6 * s, 5), willowLeaf);
        vine.position.set(0.6 * s + Math.cos(wang) * 3.4 * s, 7.4 * s, Math.sin(wang) * 3.4 * s);
        g.add(vine);
      }

      this.addV2(g);
      this.addCollider(x, z, 3.0 * s, 3.0 * s, 12 * s);
      this.swingAnchors.push(new THREE.Vector3(x, y + 12.5 * s, z));
    };

    // Helper: Bétula Prateada Esbelta (tronco branco com anéis e copa esguia)
    const buildBirchTree = (x, y, z, s) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * s, 0.62 * s, 13 * s, 7), woodBirch);
      trunk.position.y = 6.5 * s;
      g.add(trunk);

      // 3 Nós pretos na casca branca
      [3.0 * s, 6.5 * s, 9.5 * s].forEach((ny) => {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * s, 0.42 * s, 0.35 * s, 7), woodDark);
        ring.position.y = ny;
        g.add(ring);
      });

      // Copa alta em 3 esferas verticais
      [10.5 * s, 12.8 * s, 14.5 * s].forEach((by, idx) => {
        const bFoliage = new THREE.Mesh(new THREE.DodecahedronGeometry((2.8 - idx * 0.6) * s, 1), birchLeaf);
        bFoliage.position.set((idx % 2 === 0 ? 0.4 : -0.4) * s, by, 0);
        bFoliage.castShadow = false;
        g.add(bFoliage);
      });

      this.addV2(g);
      this.addCollider(x, z, 1.8 * s, 1.8 * s, 15 * s);
      this.swingAnchors.push(new THREE.Vector3(x, y + 15 * s, z));
    };

    // Helper: Árvore Arcana de Battleworld (tronco retorcido e folhas cósmicas)
    const buildArcaneTree = (x, y, z, s) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * s, 1.1 * s, 11 * s, 6), woodArcane);
      trunk.position.y = 5.5 * s;
      trunk.rotation.y = 0.4;
      g.add(trunk);

      const orbs = [
        [0, 10.5 * s, 0, 3.2 * s],
        [1.8 * s, 9.0 * s, 1.2 * s, 2.2 * s],
        [-1.6 * s, 8.8 * s, -1.4 * s, 2.0 * s]
      ];
      orbs.forEach(([ox, oy, oz, or]) => {
        const orbMesh = new THREE.Mesh(new THREE.OctahedronGeometry(or, 1), arcaneLeaf);
        orbMesh.position.set(ox, oy, oz);
        g.add(orbMesh);
      });

      this.addV2(g);
      this.addCollider(x, z, 2.4 * s, 2.4 * s, 13 * s);
      this.swingAnchors.push(new THREE.Vector3(x, y + 13 * s, z));
    };

    // Distribuição Procedural Harmoniosa de 240 Árvores nos Biomas Naturais
    let placed = 0;
    for (let i = 0; i < 480 && placed < 240; i++) {
      const tx = (Math.random() - 0.5) * 1150;
      const tz = (Math.random() - 0.5) * 1150;

      if (!this.canPlaceProp(tx, tz, 4.5)) continue;
      const ty = this.getGroundHeight(tx, tz);
      if (ty < -0.15) continue; // Pula água

      const scale = 0.85 + Math.random() * 0.45;

      // 1. Tundra Glacial (Norte: z < -180) -> Pinheiros nórdicos com neve
      if (tz < -180) {
        buildLayeredPine(tx, ty, tz, scale, true);
      }
      // 2. Margens do Rio Latver (z ~ -108) e Enseada do Lago (x > 80, z entre -120 e 40) -> Salgueiros
      else if (Math.abs(tz + 108) < 35 || (tx > 80 && tz > -120 && tz < 30)) {
        buildWillowTree(tx, ty, tz, scale);
      }
      // 3. Vale de Doomstadt e Praças (z entre 40 e 260, |x| < 120) -> Cerejeiras floridas e Bétulas
      else if (tz > 40 && tz < 260 && Math.abs(tx) < 120) {
        if (Math.random() < 0.55) {
          buildCherryTree(tx, ty, tz, scale);
        } else {
          buildBirchTree(tx, ty, tz, scale);
        }
      }
      // 4. Floresta Negra (Oeste: x < -180) -> Coníferas densas e Árvores Arcanas
      else if (tx < -180) {
        if (Math.random() < 0.65) {
          buildLayeredPine(tx, ty, tz, scale * 1.15, false);
        } else {
          buildArcaneTree(tx, ty, tz, scale);
        }
      }
      // 5. Demais bosques, colinas e pradarias -> Carvalhos frondosos e Bétulas
      else {
        if (Math.random() < 0.60) {
          buildOakTree(tx, ty, tz, scale);
        } else {
          buildBirchTree(tx, ty, tz, scale);
        }
      }
      placed++;
    }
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

    // Estandartes de Latvéria nos postes da vila
    [-14.5, 14.5].forEach((bx) => {
      [145, 105, 65].forEach((bz) => {
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.5), bannerGreen);
        banner.position.set(bx, 4.2, bz);
        banner.rotation.y = bx > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.addV2(banner);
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

        this.brazierLights.push({ pos: new THREE.Vector3(px, 2.6, pz), color: 0xf59e0b, intensity: 0.55 });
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

  // 6. CASTELO DE DOOM 2.0 (ESTÁTUA COLOSSAL E HOLOFOTES)
  buildV2CastleDoomEnhancements() {
    const darkIronMat = this.mat(0x0f172a, { metalness: 0.95, roughness: 0.22 });
    const goldMat = this.mat(0xf59e0b, { metalness: 0.88, roughness: 0.25 });
    const emeraldCoreMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    // Estátua de Bronze de 18m do Dr. Destino (z = -395)
    const statueBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.5, 5.0, 10), darkIronMat);
    statueBase.position.set(0, 2.5, -395);
    const statueTorso = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.8, 8.5, 8), goldMat);
    statueTorso.position.set(0, 9.0, -395);
    const statueHead = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 1), goldMat);
    statueHead.position.set(0, 14.5, -395);
    const statueMask = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), darkIronMat);
    statueMask.position.set(0, 14.5, -393.4);
    const statueEyes = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25), emeraldCoreMat);
    statueEyes.position.set(0, 14.8, -393.3);

    this.addV2(statueBase);
    this.addV2(statueTorso);
    this.addV2(statueHead);
    this.addV2(statueMask);
    this.addV2(statueEyes);
    this.addCollider(0, -395, 9.5, 9.5, 18);
    this.swingAnchors.push(new THREE.Vector3(0, 16.5, -395));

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

      const mLight = new THREE.PointLight(0xc084fc, 0.45, 8);
      mLight.position.set(mx, 3.2, mz);
      this.addV2(mLight);
      this.brazierLights.push({ pos: new THREE.Vector3(mx, 3.2, mz), color: 0xc084fc, intensity: 0.45 });
    }

    // Braço Colossal de Sentinela na Cratera (x ~ 330, z ~ 30)
    const armMat = this.mat(0x475569, { metalness: 0.88, roughness: 0.35 });
    const sentinelArm = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.8, 22, 8), armMat);
    sentinelArm.rotation.z = -0.55;
    sentinelArm.rotation.y = 0.45;
    sentinelArm.position.set(330 + 8, 9, 30);
    this.addV2(sentinelArm);
    this.addCollider(330 + 8, 30, 6.0, 6.0, 18);
    this.swingAnchors.push(new THREE.Vector3(330 + 12, 18, 30));
  }

  // 8. ELEMENTOS VIVOS NO CÉU (DIRIGÍVEIS E PÁSSAROS)
  buildV2LivingSkyElements() {
    for (let a = 0; a < 4; a++) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 32, 12), this.mat(0x0f172a, { metalness: 0.95 }));
      hull.rotation.z = Math.PI / 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 14), this.mat(0x10b981));
      fin.position.x = -12;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(16, 3.5, 4.5), this.mat(0xf59e0b));
      cabin.position.y = -3.8;
      g.add(hull, fin, cabin);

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
  // Contém Moinho de Vento com Pás Giratórias Animadas, Forja com Bigorna e Mercado
  buildV2SchlosstadtArtisanVillage() {
    const vx = -135, vz = 220;
    const vy = this.getGroundHeight(vx, vz);
    const stoneMat = this.mat(0x475569, { roughness: 0.85 });
    const woodMat = this.mat(0x3b251a, { roughness: 0.80 });
    const roofMat = this.mat(0x991b1b, { roughness: 0.65 }); // Telha terracota avermelhada
    const ironMat = this.mat(0x0f172a, { metalness: 0.90, roughness: 0.25 });
    const clothRed = this.mat(0xd97706);
    const clothBlue = this.mat(0x2563eb);

    // A) Moinho de Vento Histórico com Pás Giratórias
    const wmGroup = new THREE.Group();
    wmGroup.position.set(vx - 22, vy, vz + 15);

    const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 6.2, 16, 10), stoneMat);
    wmTower.position.y = 8;
    const wmRoof = new THREE.Mesh(new THREE.ConeGeometry(5.0, 5.5, 10), roofMat);
    wmRoof.position.y = 18.7;
    wmGroup.add(wmTower, wmRoof);

    // Eixo e 4 Pás do Moinho
    const bladeHub = new THREE.Group();
    bladeHub.position.set(0, 16.5, 4.4);

    for (let p = 0; p < 4; p++) {
      const pang = (p / 4) * Math.PI * 2;
      const bladeArm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 10.5, 1.6), woodMat);
      bladeArm.position.set(Math.cos(pang) * 5.2, Math.sin(pang) * 5.2, 0);
      bladeArm.rotation.z = pang;
      bladeHub.add(bladeArm);
    }
    wmGroup.add(bladeHub);
    this._v2WindmillBlades.push(bladeHub);

    this.addV2(wmGroup);
    this.addCollider(vx - 22, vz + 15, 8.5, 8.5, 21);
    this.swingAnchors.push(new THREE.Vector3(vx - 22, vy + 20, vz + 15));

    // B) Forja dos Ferreiros de Latvéria
    const forgeGroup = new THREE.Group();
    forgeGroup.position.set(vx + 15, vy, vz - 12);

    const forgeHearth = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.2, 3.5), stoneMat);
    forgeHearth.position.y = 1.1;
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 8.5, 8), stoneMat);
    chimney.position.set(0, 5.0, 0);
    const fireMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    fireMesh.position.set(0, 2.4, 0);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 1.6), ironMat);
    anvil.position.set(2.4, 0.9, 0);

    const forgeLight = new THREE.PointLight(0xf97316, 1.2, 16);
    forgeLight.position.set(0, 2.6, 0);

    forgeGroup.add(forgeHearth, chimney, fireMesh, anvil, forgeLight);
    this.addV2(forgeGroup);
    this.addCollider(vx + 15, vz - 12, 5.0, 5.0, 9);
    this.brazierLights.push({ pos: new THREE.Vector3(vx + 15, vy + 2.6, vz - 12), color: 0xf97316, intensity: 1.2 });

    // C) Mercado de Artesãos (2 Tendas de Lona)
    const t1 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.8, 4), clothRed);
    t1.position.set(vx - 6, vy + 1.8, vz - 18);
    t1.rotation.y = Math.PI * 0.25;
    const t2 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.8, 4), clothBlue);
    t2.position.set(vx + 8, vy + 1.8, vz + 24);
    t2.rotation.y = Math.PI * 0.25;
    this.addV2(t1);
    this.addV2(t2);
    this.addCollider(vx - 6, vz - 18, 3.6, 3.6, 3.5);
    this.addCollider(vx + 8, vz + 24, 3.6, 3.6, 3.5);

    // D) 3 Casas Enxaimel da Vila
    const houses = [
      { x: vx - 24, z: vz - 15, rot: 0.3 },
      { x: vx + 22, z: vz + 16, rot: -0.4 },
      { x: vx + 4, z: vz - 32, rot: 0.1 }
    ];
    houses.forEach((h) => {
      const hy = this.getGroundHeight(h.x, h.z);
      const hg = new THREE.Group();
      hg.position.set(h.x, hy, h.z);
      hg.rotation.y = h.rot;

      const body = new THREE.Mesh(new THREE.BoxGeometry(6.5, 5.5, 7.5), stoneMat);
      body.position.y = 2.75;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 4.5, 4), roofMat);
      roof.position.y = 7.7;
      roof.rotation.y = Math.PI * 0.25;
      hg.add(body, roof);

      this.addV2(hg);
      this.addCollider(h.x, h.z, 7.0, 8.0, 10);
      this.swingAnchors.push(new THREE.Vector3(h.x, hy + 9.5, h.z));
    });
  }

  // 10. NOVO LOCAL: VILA PORTUÁRIA & PESCADORES (KARSTSTADT)
  // Contém Píer sobre o lago, Farol Costeiro de 24m, Botes e Armazém
  buildV2KarststadtFisherHarbor() {
    const hx = 145, hz = -35;
    const hy = this.getGroundHeight(hx, hz);
    const woodMat = this.mat(0x3b251a, { roughness: 0.85 });
    const stoneWhite = this.mat(0xf1f5f9, { roughness: 0.65 });
    const stoneRed = this.mat(0x991b1b, { roughness: 0.70 });
    const ironMat = this.mat(0x0f172a, { metalness: 0.9, roughness: 0.25 });

    // A) Píer de Madeira Estendido sobre as Águas (32m x 6m)
    const pierGroup = new THREE.Group();
    pierGroup.position.set(hx - 15, 0.45, hz);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(32, 0.65, 6.5), woodMat);
    pierGroup.add(deck);

    // Pilares de sustentação cravados na água
    for (let p = -14; p <= 14; p += 7) {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 4.5, 6), woodMat);
      p1.position.set(p, -2.2, -2.8);
      const p2 = p1.clone();
      p2.position.set(p, -2.2, 2.8);
      pierGroup.add(p1, p2);
    }
    this.addV2(pierGroup);
    this.addCollider(hx - 15, hz, 32, 7.0, 2.5);

    // B) Farol Costeiro Imperial (24 metros de altura com lanterna amarela brilhante)
    const lhGroup = new THREE.Group();
    lhGroup.position.set(hx + 12, hy, hz + 22);

    const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 4.5, 12), ironMat);
    lhBase.position.y = 2.25;
    const lhTower1 = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.8, 8.5, 12), stoneWhite);
    lhTower1.position.y = 8.5;
    const lhTower2 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.0, 8.5, 12), stoneRed);
    lhTower2.position.y = 17.0;
    const lhBalcony = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.4, 1.2, 12), ironMat);
    lhBalcony.position.y = 21.8;
    const lhLightHouse = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    lhLightHouse.position.y = 24.0;
    const lhCap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.5, 10), ironMat);
    lhCap.position.y = 27.2;

    const beaconLight = new THREE.PointLight(0xfacc15, 2.2, 60);
    beaconLight.position.set(0, 24.0, 0);

    lhGroup.add(lhBase, lhTower1, lhTower2, lhBalcony, lhLightHouse, lhCap, beaconLight);
    this.addV2(lhGroup);
    this.addCollider(hx + 12, hz + 22, 9.5, 9.5, 28);
    this.swingAnchors.push(new THREE.Vector3(hx + 12, hy + 26, hz + 22));

    // C) 2 Barcos de Pescadores Atracados
    for (let b = 0; b < 2; b++) {
      const boat = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.4, 2.8), woodMat);
      boat.position.set(hx - 22 + b * 10, 0.35, hz + (b === 0 ? 5.5 : -5.5));
      boat.rotation.y = 0.22 * (b === 0 ? 1 : -1);
      this.addV2(boat);
      this.addCollider(boat.position.x, boat.position.z, 7.8, 3.2, 2.0);
    }

    // D) Armazém de Peixes e Cargas
    const shed = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.0, 8.5), woodMat);
    shed.position.set(hx + 18, hy + 2.5, hz - 12);
    const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(7.5, 3.5, 4), this.mat(0x1e293b));
    shedRoof.position.set(hx + 18, hy + 6.7, hz - 12);
    shedRoof.rotation.y = Math.PI * 0.25;
    this.addV2(shed);
    this.addV2(shedRoof);
    this.addCollider(hx + 18, hz - 12, 11, 9.0, 8.0);
    this.swingAnchors.push(new THREE.Vector3(hx + 18, hy + 8.5, hz - 12));
  }

  // 11. NOVO LOCAL: MONASTÉRIO CELESTIAL OCULTO (PLATÔ NOROESTE)
  // Pagode sagrado com telhados sobrepostos, sino cerimonial e chamas azuis
  buildV2CelestialMonastery() {
    const mx = -230, mz = -210;
    const my = this.getGroundHeight(mx, mz);
    const stoneMat = this.mat(0x334155, { roughness: 0.75 });
    const templeWood = this.mat(0x7f1d1d, { roughness: 0.65 });
    const templeGold = this.mat(0xf59e0b, { metalness: 0.85, roughness: 0.25 });
    const blueFlameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const monasteryGroup = new THREE.Group();
    monasteryGroup.position.set(mx, my, mz);

    // Plataforma de pedra com 3 degraus
    const basePlat = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 2.0, 8), stoneMat);
    basePlat.position.y = 1.0;
    monasteryGroup.add(basePlat);

    // Pagode de 2 andares com colunas e beirais curvados
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(9.0, 5.0, 9.0), templeWood);
    floor1.position.y = 4.5;
    const eaves1 = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 7.0, 1.2, 8), templeGold);
    eaves1.position.y = 7.5;
    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.5, 6.5), templeWood);
    floor2.position.y = 10.2;
    const eaves2 = new THREE.Mesh(new THREE.ConeGeometry(7.2, 4.0, 8), templeGold);
    eaves2.position.y = 14.5;
    monasteryGroup.add(floor1, eaves1, floor2, eaves2);

    // Sino Cerimonial Suspenso em Vigas de Bronze
    const bellPillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6.5, 3.8), templeWood);
    bellPillar.position.set(11, 3.25, 0);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.2, 1.8, 8), templeGold);
    bell.position.set(11, 4.5, 0);
    monasteryGroup.add(bellPillar, bell);

    // 4 Braseiros de Chama Azul Celeste nos cantos
    for (let c = 0; c < 4; c++) {
      const cang = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const bx = Math.cos(cang) * 11;
      const bz = Math.sin(cang) * 11;
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.45, 1.6, 6), stoneMat);
      basin.position.set(bx, 1.8, bz);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), blueFlameMat);
      flame.position.set(bx, 2.8, bz);
      const bLight = new THREE.PointLight(0x38bdf8, 0.9, 14);
      bLight.position.set(bx, 2.8, bz);
      monasteryGroup.add(basin, flame, bLight);
      this.brazierLights.push({ pos: new THREE.Vector3(mx + bx, my + 2.8, mz + bz), color: 0x38bdf8, intensity: 0.9 });
    }

    this.addV2(monasteryGroup);
    this.addCollider(mx, mz, 16, 16, 17);
    this.swingAnchors.push(new THREE.Vector3(mx, my + 17, mz));
  }

  // 12. NOVO LOCAL: BASTIÃO MILITAR STARK-LATVÉRIA (COLINA SUDESTE)
  // Bunker fortificado com Radar Parabólico Rotativo, Heliponto e Caixas Stark
  buildV2StarkMilitaryBastion() {
    const bx = 225, bz = 225;
    const by = this.getGroundHeight(bx, bz);
    const darkMetal = this.mat(0x0f172a, { metalness: 0.92, roughness: 0.25 });
    const starkGold = this.mat(0xf59e0b, { metalness: 0.85, roughness: 0.35 });
    const concreteMat = this.mat(0x334155, { roughness: 0.85 });

    const bastionGroup = new THREE.Group();
    bastionGroup.position.set(bx, by, bz);

    // Bunker e Torre de Vigia Blindada
    const bunker = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 9.2, 5.5, 6), concreteMat);
    bunker.position.y = 2.75;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 14, 6), darkMetal);
    tower.position.y = 12.5;
    bastionGroup.add(bunker, tower);

    // Radar Parabólico Rotativo no topo da torre
    const radarPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.5, 6), darkMetal);
    radarPillar.position.y = 20.5;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), starkGold);
    dish.position.y = 22.0;
    dish.rotation.x = 0.55;
    bastionGroup.add(radarPillar, dish);
    this._v2RadarDishes.push(dish);

    // Heliponto Demarcado com 'H'
    const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 9.0, 0.45, 16), concreteMat);
    heliPad.position.set(-16, 0.25, 0);
    const ringMark = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.25, 4, 16), starkGold);
    ringMark.position.set(-16, 0.50, 0);
    ringMark.rotation.x = Math.PI / 2;
    bastionGroup.add(heliPad, ringMark);

    // 4 Luzes Vermelhas de Pouso nos cantos do heliponto
    [[-23, -7], [-23, 7], [-9, -7], [-9, 7]].forEach(([lx, lz]) => {
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.8, 6), darkMetal);
      beacon.position.set(lx, 0.4, lz);
      const rLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      rLamp.position.set(lx, 0.9, lz);
      bastionGroup.add(beacon, rLamp);
    });

    this.addV2(bastionGroup);
    this.addCollider(bx, bz, 14, 14, 23);
    this.swingAnchors.push(new THREE.Vector3(bx, by + 23, bz));
    this.swingAnchors.push(new THREE.Vector3(bx - 16, by + 12, bz));
  }

  // 13. NOVO LOCAL: RUÍNAS DA ANTIGA LATVÉRIA (VALE SUL)
  // Arcos góticos quebrados, colunas dóricas caídas e baú ancestral
  buildV2AncientRuins() {
    const rx = -35, rz = 430;
    const ry = this.getGroundHeight(rx, rz);
    const ancientStone = this.mat(0x64748b, { roughness: 0.90 });
    const mossStone = this.mat(0x3f6212, { roughness: 0.85 });

    const ruinsGroup = new THREE.Group();
    ruinsGroup.position.set(rx, ry, rz);

    // 2 Grandes Arcos Góticos Quebrados
    const arch1 = new THREE.Mesh(new THREE.TorusGeometry(8.5, 1.4, 6, 14, Math.PI * 0.85), ancientStone);
    arch1.position.set(-8, 7.5, 0);
    arch1.rotation.y = 0.25;
    const arch2 = new THREE.Mesh(new THREE.TorusGeometry(7.5, 1.2, 6, 14, Math.PI * 0.75), mossStone);
    arch2.position.set(8, 6.5, -4);
    arch2.rotation.y = -0.35;
    ruinsGroup.add(arch1, arch2);

    // 6 Colunas Dóricas (4 de pé e 2 tombadas no chão)
    const colCoords = [
      [-12, -8, false], [-12, 8, false],
      [12, -8, false],  [12, 8, false],
      [-4, 4, true],    [5, -3, true]
    ];
    colCoords.forEach(([cx, cz, fallen]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 9.5, 8), ancientStone);
      if (fallen) {
        col.position.set(cx, 0.9, cz);
        col.rotation.z = Math.PI * 0.48;
        col.rotation.y = Math.random() * Math.PI;
      } else {
        col.position.set(cx, 4.75, cz);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 2.4), ancientStone);
        cap.position.set(cx, 9.6, cz);
        ruinsGroup.add(cap);
      }
      ruinsGroup.add(col);
    });

    // Sarcófago / Grande Baú Ancestral no Centro
    const chestBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.4, 2.4), ancientStone);
    chestBase.position.set(0, 0.7, 0);
    const chestLid = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.6, 8, 1, false, 0, Math.PI), this.mat(0xf59e0b, { metalness: 0.85 }));
    chestLid.position.set(0, 1.4, 0);
    chestLid.rotation.z = Math.PI / 2;
    ruinsGroup.add(chestBase, chestLid);

    this.addV2(ruinsGroup);
    this.addCollider(rx, rz, 22, 18, 12);
    this.swingAnchors.push(new THREE.Vector3(rx, ry + 12, rz));
    this.swingAnchors.push(new THREE.Vector3(rx - 8, ry + 14, rz));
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
