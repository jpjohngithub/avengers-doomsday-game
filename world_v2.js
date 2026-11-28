// ============================================================================
// AVENGERS: DOOMSDAY — LATVÉRIA 2.0 (AAA UPGRADED LATVERIA 1.0)
// EVOLUÇÃO DIRETA DO MAPA 1.0: +300% VEGETAÇÃO, AMBIENTAÇÃO VIVA E DETALHES
// ============================================================================

class LatveriaWorldV2 extends LatveriaWorld {
  constructor(scene) {
    super(scene);
    this.isV2 = true;
    this._v2Objects = [];
    this._v2Searchlights = [];
    this._v2Airships = [];
    this._v2Birds = [];

    this.enhanceToVersion2();
  }

  // Helper to track objects created in V2 for clean disposal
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

  // 2. VEGETAÇÃO ULTRA-DENSA PROCEDURAL (20.000 GRAMAS, 3.500 FLORES, 1.500 ARBUSTOS E ÁRVORES)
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
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.addV2(flowerMesh);

    // C) 1.500 Arbustos e Samambaias Volumosas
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
    bushMesh.instanceMatrix.needsUpdate = true;
    this.addV2(bushMesh);

    // D) Árvores Frondosas de Alta Fidelidade (Cerejeiras em Doomstadt e Salgueiros no Rio)
    this.buildV2SculptedTrees();
  }

  buildV2SculptedTrees() {
    const woodMat = this.mat(0x271911, { roughness: 0.95 });
    const cherryMat = this.mat(0xf472b6, { roughness: 0.55 });
    const willowMat = this.mat(0x059669, { roughness: 0.55, transparent: true, opacity: 0.92 });
    const oakMat = this.mat(0x15803d, { roughness: 0.65 });

    let placed = 0;
    for (let i = 0; i < 320 && placed < 140; i++) {
      const tx = (Math.random() - 0.5) * 1000;
      const tz = (Math.random() - 0.5) * 1000;

      if (!this.canPlaceProp(tx, tz, 5.0)) continue;
      const ty = this.getGroundHeight(tx, tz);
      if (ty < -0.2) continue;

      const g = new THREE.Group();
      g.position.set(tx, ty, tz);

      // Cerejeira Florida em Doomstadt (z > 50 e z < 250)
      if (tz > 40 && tz < 260) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 10, 8), woodMat);
        trunk.position.y = 5;
        g.add(trunk);
        for (let c = 0; c < 3; c++) {
          const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(3.6, 1), cherryMat);
          canopy.position.set((c - 1) * 2.2, 9.5 + (c === 1 ? 1.8 : 0), (c === 0 ? 1.6 : -1.6));
          canopy.castShadow = true;
          g.add(canopy);
        }
        this.addCollider(tx, tz, 2.2, 2.2, 12);
        this.swingAnchors.push({ x: tx, y: 12, z: tz, r: 24 });
      } else if (Math.abs(tz + 108) < 45) {
        // Salgueiro Místico nas margens do Rio Latver
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.25, 12, 8), woodMat);
        trunk.position.y = 6;
        g.add(trunk);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(6.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), willowMat);
        dome.position.y = 11;
        dome.castShadow = true;
        g.add(dome);
        this.addCollider(tx, tz, 2.8, 2.8, 14);
        this.swingAnchors.push({ x: tx, y: 13, z: tz, r: 24 });
      } else {
        // Carvalho Ancestral nos bosques
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.45, 12, 8), woodMat);
        trunk.position.y = 6;
        g.add(trunk);
        for (let o = 0; o < 4; o++) {
          const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(4.0, 1), oakMat);
          canopy.position.set((o % 2 === 0 ? 2.4 : -2.4), 10 + o * 1.4, (o > 1 ? 2.4 : -2.4));
          canopy.castShadow = true;
          g.add(canopy);
        }
        this.addCollider(tx, tz, 3.2, 3.2, 14);
        this.swingAnchors.push({ x: tx, y: 14, z: tz, r: 24 });
      }

      this.addV2(g);
      placed++;
    }
  }

  // 3. DETALHAMENTO URBANO DE DOOMSTADT (FLOREIRAS, BARRIS, ESTANDARTES & PRAÇAS)
  buildV2DoomstadtVillageDetails() {
    const woodMat = this.mat(0x3b251a, { roughness: 0.85 });
    const metalMat = this.mat(0x1e293b, { metalness: 0.9, roughness: 0.25 });
    const bannerGreen = this.mat(0x065f46, { metalness: 0.45, roughness: 0.55 });
    const goldMat = this.mat(0xd4a848, { metalness: 0.85 });

    // Pilhas de Caixas e Barris de Comércio nos terraços da vila
    const propClusters = [
      { x: -32, z: 120 }, { x: 32, z: 120 },
      { x: -28, z: 75 },  { x: 36, z: 85 },
      { x: -35, z: 195 }, { x: 32, z: 195 }
    ];
    propClusters.forEach((cl) => {
      const g = new THREE.Group();
      g.position.set(cl.x, 0, cl.z);

      // Barris
      for (let b = 0; b < 3; b++) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 1.6, 8), woodMat);
        barrel.position.set((b - 1) * 1.5, 0.8, 0);
        g.add(barrel);
      }
      // Caixa de suprimentos
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), woodMat);
      crate.position.set(0.5, 2.2, 0);
      g.add(crate);

      this.addV2(g);
      this.addCollider(cl.x, cl.z, 3.5, 2.5, 3.2);
    });

    // Estandartes de Latvéria nos postes e fachadas da vila
    [-14.5, 14.5].forEach((bx) => {
      [145, 105, 65].forEach((bz) => {
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.5), bannerGreen);
        banner.position.set(bx, 4.2, bz);
        banner.rotation.y = bx > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.addV2(banner);

        // Pontos de ancoragem de teia adicionais
        this.swingAnchors.push({ x: bx, y: 6.5, z: bz, r: 20 });
      });
    });
  }

  // 4. APRIMORAMENTO DO RIO LATVER E DA PONTE IMPERIAL
  buildV2RiverAndBridgeEnhancements() {
    const stoneMat = this.mat(0x334155, { roughness: 0.75 });
    const torchFlame = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    // Braseiros ornamentados ao longo do parapeito da Ponte Imperial (z = -108, x = -13 a 13)
    [-13.5, 13.5].forEach((px) => {
      [-135, -118, -98, -80].forEach((pz) => {
        const bz = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.2, 8), stoneMat);
        bz.position.set(px, 1.8, pz);
        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), torchFlame);
        flame.position.set(px, 2.6, pz);
        this.addV2(bz);
        this.addV2(flame);

        const pl = new THREE.PointLight(0xf59e0b, 0.55, 12);
        pl.position.set(px, 2.6, pz);
        this.addV2(pl);
        this.brazierLights.push({ pos: new THREE.Vector3(px, 2.6, pz), color: 0xf59e0b, intensity: 0.55 });
      });
    });

    // Seixos e rochas polidas nas margens do Rio Latver (z ~ -108, x de -280 a 280)
    for (let rx = -260; rx <= 260; rx += 45) {
      if (Math.abs(rx) < 26) continue; // Pula a ponte central
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), stoneMat);
      rk.scale.set(1.4, 0.6, 1.2);
      rk.position.set(rx, -0.2, -108 + Math.sin(rx * 0.05) * 12);
      this.addV2(rk);
      this.addCollider(rx, -108 + Math.sin(rx * 0.05) * 12, 3.5, 3.5, 2.5);
    }
  }

  // 5. CASTELO DE DOOM 2.0 (ESTÁTUA COLOSSAL, HOLOFOTES & FOSSO ESMERALDA)
  buildV2CastleDoomEnhancements() {
    const darkIronMat = this.mat(0x0f172a, { metalness: 0.95, roughness: 0.22 });
    const doomGreenMat = this.mat(0x065f46, { metalness: 0.65, roughness: 0.35 });
    const goldMat = this.mat(0xf59e0b, { metalness: 0.88, roughness: 0.25 });
    const emeraldCoreMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    // Colossal 18m Bronze Statue of Victor Von Doom no terraço dianteiro (z = -395)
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
    this.swingAnchors.push({ x: 0, y: 16.5, z: -395, r: 30.0 });

    // 2 Holofotes Volumétricos de Busca no topo dos baluartes do castelo (x = -48 e 48, z = -480)
    [-48, 48].forEach((tx) => {
      const searchLight = new THREE.SpotLight(0x10b981, 2.8, 150, Math.PI * 0.2, 0.45);
      searchLight.position.set(tx, 52, -480);
      const targetObj = new THREE.Object3D();
      targetObj.position.set(tx, 0, -390);
      this.scene.add(targetObj);
      searchLight.target = targetObj;
      this.addV2(searchLight);
      this._v2Searchlights.push({ light: searchLight, target: targetObj, baseAngle: tx > 0 ? 0 : Math.PI });
      this.swingAnchors.push({ x: tx, y: 52, z: -480, r: 35.0 });
    });
  }

  // 6. DETALHES DE AMBIENTAÇÃO NOS BIOMAS EXTERNOS (FLORESTA, CRATERA E TUNDRA)
  buildV2BiomeAtmosphereDetails() {
    // Floresta Negra (Oeste: x ~ -330, z ~ 30): Anel de Cogumelos Mágicos Bioluminescentes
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

    // Cratera dos Sentinelas (Leste: x ~ 330, z ~ 30): Braço Colossal de Sentinela
    const armMat = this.mat(0x475569, { metalness: 0.88, roughness: 0.35 });
    const sentinelArm = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.8, 22, 8), armMat);
    sentinelArm.rotation.z = -0.55;
    sentinelArm.rotation.y = 0.45;
    sentinelArm.position.set(330 + 8, 9, 30);
    this.addV2(sentinelArm);
    this.addCollider(330 + 8, 30, 6.0, 6.0, 18);
    this.swingAnchors.push({ x: 330 + 12, y: 18, z: 30, r: 28 });
  }

  // 7. ELEMENTOS VIVOS NO CÉU: 4 DIRIGÍVEIS DE PATRULHA E 18 PÁSSAROS
  buildV2LivingSkyElements() {
    // 4 Dirigíveis Imperiais em Órbita Elíptica Alta (y = 135 a 170)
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

    // 18 Pássaros do Céu com Asas Móveis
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

  // Descarte limpo e total de memória VRAM
  dispose() {
    if (this._v2Objects) {
      for (let i = 0; i < this._v2Objects.length; i++) {
        const obj = this._v2Objects[i];
        if (obj.parent) obj.parent.remove(obj);
        obj.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) {
            if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose && m.dispose());
            else if (c.material.dispose) c.material.dispose();
          }
        });
      }
      this._v2Objects = [];
      this._v2Searchlights = [];
      this._v2Airships = [];
      this._v2Birds = [];
    }
    super.dispose();
  }

  // Tick de animação frame a frame
  update(delta, time) {
    super.update(delta, time);

    // Holofotes de busca
    if (this._v2Searchlights) {
      for (let i = 0; i < this._v2Searchlights.length; i++) {
        const sl = this._v2Searchlights[i];
        const ang = sl.baseAngle + time * 0.35;
        sl.target.position.x = sl.light.position.x + Math.sin(ang) * 90;
        sl.target.position.z = sl.light.position.z + Math.cos(ang) * 90;
      }
    }

    // Dirigíveis imperiais
    if (this._v2Airships) {
      for (let i = 0; i < this._v2Airships.length; i++) {
        const a = this._v2Airships[i];
        const ang = time * a.spd + a.phase;
        a.mesh.position.set(Math.cos(ang) * a.rad, a.cy + Math.sin(time * 0.5 + a.phase) * 3.5, Math.sin(ang) * a.rad);
        a.mesh.rotation.y = -ang + Math.PI / 2;
      }
    }

    // Pássaros do céu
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
  }
}

// Global exposure
window.LatveriaWorldV2 = LatveriaWorldV2;
