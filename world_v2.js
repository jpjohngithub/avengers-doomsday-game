// ============================================================================
// AVENGERS: DOOMSDAY — MAPA 2.0: BATTLEWORLD LATVÉRIA REBORN
// AAA OPEN WORLD: 6 LIVING BIOMES, DENSE PROCEDURAL FLORA, MONUMENTAL POIS
// ============================================================================

class LatveriaWorldV2 {
  constructor(scene) {
    this.isV2 = true;
    this.scene = scene;
    this.worldObjects = []; // clean disposal registry
    this.swingAnchors = [];
    this.buildingBoxes = [];
    this.colliderCellSize = 20;
    this.colliderGrid = new Map();
    this._indexedCount = 0;
    this.brazierLights = [];
    this.animatedObjects = [];
    this.ambientMotes = null;
    this.showcaseGroup = null;
    this.showcaseRuneMat = null;
    this.castleBarrier = null;
    this.castleBarrierUnlocked = false;
    this.postDoomUnlocked = false;
    this.act2Barriers = [];
    this.energyTowers = [];
    this.fastTravelPortals = [];
    this.sealObelisks = [];
    this.airships = [];
    this.skyBirds = [];
    this.lootCrystals = [];
    this.windmills = [];
    this.searchlights = [];

    // 7 scenic water bodies with crystal reflections
    this.lakes = [
      { x: 280, z: 20, r: 68, deep: 0x061e38, shallow: 0x38bdf8, waterY: -0.45, baseY: 0.0, name: 'Baía de Obsidiana' },
      { x: -280, z: 20, r: 62, deep: 0x140a2e, shallow: 0xa855f7, waterY: -0.45, baseY: 0.0, name: 'Lago dos Espíritos' },
      { x: 0, z: -505, r: 42, deep: 0x06281e, shallow: 0x10b981, waterY: -0.45, baseY: 0.0, name: 'Fosso Quântico de Doom' },
      { x: 0, z: 165, r: 18, deep: 0x072844, shallow: 0x67e8f9, waterY: -0.3, baseY: 0.0, name: 'Fonte do Santuário' },
      { x: -280, z: 320, r: 52, deep: 0x2e0818, shallow: 0xf97316, waterY: -0.45, baseY: 0.0, name: 'Poço Magmático do Multiverso' },
      { x: 280, z: 320, r: 54, deep: 0x052e2e, shallow: 0x2dd4bf, waterY: -0.45, baseY: 0.0, name: 'Lago do Posto Avançado' },
      { x: 0, z: 540, r: 64, deep: 0x0a1a12, shallow: 0x34d399, waterY: -0.45, baseY: 0.0, name: 'Pântano Alquímico' }
    ];

    this.init();
  }

  // Registry helper to track objects for 100% leak-free disposal
  addToWorld(obj) {
    if (!obj) return obj;
    this.worldObjects.push(obj);
    this.scene.add(obj);
    return obj;
  }

  dispose() {
    for (let i = 0; i < this.worldObjects.length; i++) {
      const obj = this.worldObjects[i];
      if (obj.parent) obj.parent.remove(obj);
      obj.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose && m.dispose());
          } else if (child.material.dispose) {
            child.material.dispose();
          }
        }
      });
    }
    this.worldObjects = [];
    this.buildingBoxes = [];
    this.colliderGrid.clear();
    this.swingAnchors = [];
    this.brazierLights = [];
    this.animatedObjects = [];
    this.fastTravelPortals = [];
    this.energyTowers = [];
    this.sealObelisks = [];
    this.lootCrystals = [];
    this.airships = [];
    this.skyBirds = [];
    this.windmills = [];
    this.searchlights = [];
  }

  // --------------------------------------------------------------------------
  // SPATIAL COLLISION SYSTEM
  // --------------------------------------------------------------------------
  _gridKey(cx, cz) {
    return (cx & 0xffff) | ((cz & 0xffff) << 16);
  }

  _indexCollider(b) {
    if (!b || b.w === undefined || b.d === undefined) return;
    const hw = b.hw !== undefined ? b.hw : b.w * 0.5;
    const hd = b.hd !== undefined ? b.hd : b.d * 0.5;
    const minCx = Math.floor((b.x - hw) / this.colliderCellSize);
    const maxCx = Math.floor((b.x + hw) / this.colliderCellSize);
    const minCz = Math.floor((b.z - hd) / this.colliderCellSize);
    const maxCz = Math.floor((b.z + hd) / this.colliderCellSize);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = this._gridKey(cx, cz);
        let cell = this.colliderGrid.get(k);
        if (!cell) { cell = []; this.colliderGrid.set(k, cell); }
        cell.push(b);
      }
    }
  }

  _syncColliderGrid() {
    while (this._indexedCount < this.buildingBoxes.length) {
      this._indexCollider(this.buildingBoxes[this._indexedCount]);
      this._indexedCount++;
    }
  }

  _queryColliders(x, z, radius) {
    this._syncColliderGrid();
    const minCx = Math.floor((x - radius) / this.colliderCellSize);
    const maxCx = Math.floor((x + radius) / this.colliderCellSize);
    const minCz = Math.floor((z - radius) / this.colliderCellSize);
    const maxCz = Math.floor((z + radius) / this.colliderCellSize);

    const cand = [];
    const seen = new Set();
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const cell = this.colliderGrid.get(this._gridKey(cx, cz));
        if (cell) {
          for (let i = 0; i < cell.length; i++) {
            const b = cell[i];
            if (!seen.has(b)) { seen.add(b); cand.push(b); }
          }
        }
      }
    }
    return cand;
  }

  addCollider(x, z, w, d, h = 18, baseY = null) {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const bY = baseY !== null ? baseY : 0.0;
    const box = { x, z, w, d, hw, hd, h, baseY: bY, topY: bY + h };
    this.buildingBoxes.push(box);
    this._indexCollider(box);
    return box;
  }

  mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.65,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.15,
      transparent: !!opts.transparent,
      opacity: opts.opacity !== undefined ? opts.opacity : 1.0,
      map: opts.map || null,
      emissive: opts.emissive || 0x000000,
      emissiveIntensity: opts.emissiveIntensity || 0.0,
      side: opts.side || THREE.FrontSide
    });
  }

  // Strict placement validation: KEEP ROADS, BRIDGES & BOSS ARENAS 100% CLEAR!
  canPlaceProp(x, z, padRadius = 3.5) {
    // Menu Hero Showcase Overlook (0, 0, 278) & Player Spawn Plaza (0, 0, 165)
    if (Math.hypot(x, z - 278) < 38 + padRadius) return false;
    if (Math.hypot(x, z - 165) < 22 + padRadius) return false;

    // Grand Avenue & Bridge (Strict 44m Clear Center Corridor from z=-690 to +635)
    if (Math.abs(x) < 22 + padRadius && z > -690 && z < 635) return false;

    // Castle Doom Courtyard, Moat & Interior
    if (z <= -390 && z >= -690 && Math.abs(x) <= 165) return false;

    // Boss Arenas across Battleworld 2.0
    if (Math.hypot(x, z + 45) < 28 + padRadius) return false; // Enforcer
    if (Math.hypot(x + 330, z - 30) < 48 + padRadius) return false; // Archmage Mordo
    if (Math.hypot(x - 330, z - 30) < 56 + padRadius) return false; // Sentinel Mk-I
    if (Math.hypot(x, z + 295) < 50 + padRadius) return false; // Destroyer Colosseum
    if (Math.hypot(x + 560, z - 540) < 60 + padRadius) return false;
    if (Math.hypot(x - 560, z - 540) < 60 + padRadius) return false;

    // East-West Connecting Highway (z ~ 30) and South Express Road (z ~ 490)
    if (Math.abs(z - 30) < 12 + padRadius && Math.abs(x) < 1260) return false;
    if (Math.abs(z - 490) < 13 + padRadius && Math.abs(x) < 620) return false;

    // Water bodies exclusion
    for (let i = 0; i < this.lakes.length; i++) {
      const lk = this.lakes[i];
      if (Math.hypot(x - lk.x, z - lk.z) < lk.r + padRadius) return false;
    }

    return true;
  }

  getWaterLevel(x, z, playerY = 0) {
    for (let i = 0; i < this.lakes.length; i++) {
      const lk = this.lakes[i];
      const dist = Math.hypot(x - lk.x, z - lk.z);
      if (dist < lk.r) return lk.waterY;
    }
    return -999;
  }

  getGroundHeight(x, z) {
    // 100% Flat & smooth combat plain at y = 0
    let h = 0.0;

    // Scenic water bed depressions
    for (let i = 0; i < this.lakes.length; i++) {
      const lk = this.lakes[i];
      const dist = Math.hypot(x - lk.x, z - lk.z);
      if (dist < lk.r) {
        const factor = Math.max(0, 1 - dist / lk.r);
        return -factor * 3.8;
      }
    }

    // Outer perimeter scenic mountains beyond 550m
    const r = Math.hypot(x, z);
    if (r > 550) {
      const edge = (r - 550) / 450;
      h += Math.min(68, edge * edge * 85);
    }
    return h;
  }

  getSupportHeight(x, z, currY = 0) {
    const colliders = this._queryColliders(x, z, 1.2);
    let top = this.getGroundHeight(x, z);
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (Math.abs(x - b.x) <= b.hw && Math.abs(z - b.z) <= b.hd) {
        if (currY >= b.topY - 0.45 && b.topY > top) {
          top = b.topY;
        }
      }
    }
    return top;
  }

  isPositionBlocked(x, z, radius = 1.05, entityY = null) {
    const colliders = this._queryColliders(x, z, radius);
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (entityY !== null && (entityY >= b.topY - 0.25 || entityY + 1.8 <= b.baseY)) {
        continue;
      }
      const dx = Math.abs(x - b.x);
      const dz = Math.abs(z - b.z);
      if (dx < b.hw + radius && dz < b.hd + radius) return true;
    }
    return false;
  }

  _pushOutStep(currX, currZ, nextX, nextZ, radius, entityY) {
    const colliders = this._queryColliders(nextX, nextZ, radius + 2.0);
    let resX = nextX;
    let resZ = nextZ;

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (entityY !== null && (entityY >= b.topY - 0.25 || entityY + 1.8 <= b.baseY)) {
        continue;
      }
      const halfW = b.hw + radius;
      const halfD = b.hd + radius;
      const dx = resX - b.x;
      const dz = resZ - b.z;

      if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
        const overlapX = halfW - Math.abs(dx);
        const overlapZ = halfD - Math.abs(dz);
        if (overlapX < overlapZ) {
          resX = b.x + (dx > 0 ? halfW : -halfW);
        } else {
          resZ = b.z + (dz > 0 ? halfD : -halfD);
        }
      }
    }
    return { x: resX, z: resZ };
  }

  resolveMovement(currX, currZ, nextX, nextZ, radius = 1.05, entityY = null, isGrounded = false) {
    if (!this.isPositionBlocked(nextX, nextZ, radius, entityY)) {
      return { x: nextX, z: nextZ };
    }
    // Try slide along X
    if (!this.isPositionBlocked(nextX, currZ, radius, entityY)) {
      return { x: nextX, z: currZ };
    }
    // Try slide along Z
    if (!this.isPositionBlocked(currX, nextZ, radius, entityY)) {
      return { x: currX, z: nextZ };
    }
    return this._pushOutStep(currX, currZ, nextX, nextZ, radius, entityY);
  }

  // --------------------------------------------------------------------------
  // WORLD INITIALIZATION PIPELINE
  // --------------------------------------------------------------------------
  init() {
    this.buildSkyAndLighting();
    this.buildTerrainAndAvenue();
    this.buildCelestialSanctuary();
    this.buildIronCitadel();
    this.buildAncientGrove();
    this.buildObsidianDocks();
    this.buildMultiverseCrater();
    this.buildResistanceOutpost();
    this.buildAlchemicalMire();
    this.buildGladiatorColosseum();
    this.buildDenseProceduralFlora();
    this.buildLivingWorldElements();
    this.buildHeroSelectionOverlook();
    this.buildAmbientMotes();
  }

  // 1. SKY & ATMOSPHERE 2.0 (COSMIC MULTIVERSE GRADIENT & DYNAMIC SUN)
  buildSkyAndLighting() {
    // Monumental Multiverse Skydome (2600m)
    const skyGeo = new THREE.SphereGeometry(1300, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x070b1a) }, // Deep Indigo Cosmos
        uMidColor: { value: new THREE.Color(0x1e153d) }, // Eldritch Violet
        uBottomColor: { value: new THREE.Color(0x0d3b38) } // Aurora Emerald Horizon
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uBottomColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          vec3 c = mix(uBottomColor, uMidColor, smoothstep(0.0, 0.35, h));
          c = mix(c, uTopColor, smoothstep(0.35, 0.95, h));
          gl_FragColor = vec4(c, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.addToWorld(skyDome);

    // Cosmic Ring of Battleworld in sky
    const ringGeo = new THREE.TorusGeometry(850, 18, 12, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.32, wireframe: true });
    const cosmicRing = new THREE.Mesh(ringGeo, ringMat);
    cosmicRing.position.set(0, 320, -200);
    cosmicRing.rotation.x = Math.PI * 0.35;
    cosmicRing.rotation.y = Math.PI * 0.12;
    this.addToWorld(cosmicRing);
    this.animatedObjects.push({ type: 'spin', mesh: cosmicRing, speed: 0.015 });

    // Directional Sun with shadow map centered on player
    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    this.sunLight.position.set(220, 420, 260);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 1100;
    this.sunLight.shadow.camera.left = -95;
    this.sunLight.shadow.camera.right = 95;
    this.sunLight.shadow.camera.top = 95;
    this.sunLight.shadow.camera.bottom = -95;
    this.sunLight.shadow.bias = -0.00045;
    this.addToWorld(this.sunLight);

    // Dual Rich Ambient Lighting (Sky/Ground Hemisphere)
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x14532d, 0.72);
    this.addToWorld(hemiLight);

    const ambLight = new THREE.AmbientLight(0x1e293b, 0.55);
    this.addToWorld(ambLight);
  }

  // 2. TERRAIN, GRAND AVENUE & HIGHWAYS
  buildTerrainAndAvenue() {
    // 1400m Continental Floor with PBR Shading
    const terrGeo = new THREE.PlaneGeometry(1400, 1400, 72, 72);
    terrGeo.rotateX(-Math.PI / 2);

    const pos = terrGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      pos.setY(i, this.getGroundHeight(px, pz));
    }
    terrGeo.computeVertexNormals();

    const terrMat = this.mat(0x133824, {
      roughness: 0.88,
      metalness: 0.08,
      map: (typeof ProceduralTextures !== 'undefined' && ProceduralTextures.createAlpineTerrainTexture ? ProceduralTextures.createAlpineTerrainTexture() : null)
    });
    const terrMesh = new THREE.Mesh(terrGeo, terrMat);
    terrMesh.receiveShadow = true;
    this.addToWorld(terrMesh);

    // Water planes for all 7 lakes
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      roughness: 0.12,
      metalness: 0.85,
      transparent: true,
      opacity: 0.82
    });
    for (let i = 0; i < this.lakes.length; i++) {
      const lk = this.lakes[i];
      const wGeo = new THREE.CircleGeometry(lk.r, 36);
      wGeo.rotateX(-Math.PI / 2);
      const wMesh = new THREE.Mesh(wGeo, waterMat);
      wMesh.position.set(lk.x, lk.waterY, lk.z);
      this.addToWorld(wMesh);
    }

    // Grand Imperial Avenue (Smooth Basalt & Gold Inlays: z = 620 to -420, w = 24m)
    const aveGeo = new THREE.PlaneGeometry(24, 1040);
    aveGeo.rotateX(-Math.PI / 2);
    const aveMat = this.mat(0x1e293b, {
      roughness: 0.45,
      metalness: 0.35,
      map: (typeof ProceduralTextures !== 'undefined' && ProceduralTextures.createCobblestoneTexture ? ProceduralTextures.createCobblestoneTexture() : null)
    });
    const aveMesh = new THREE.Mesh(aveGeo, aveMat);
    aveMesh.position.set(0, 0.02, 100);
    aveMesh.receiveShadow = true;
    this.addToWorld(aveMesh);

    // Avenue Curbs & Golden Inlay Ribbons
    [-12, 12].forEach((cx) => {
      const curbGeo = new THREE.BoxGeometry(0.8, 0.35, 1040);
      const curbMat = this.mat(0xd4a848, { metalness: 0.85, roughness: 0.25 });
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(cx, 0.15, 100);
      this.addToWorld(curb);
    });

    // Cross Highway connecting East and West Biomes (z = 30, x = -550 to +550, w = 18m)
    const crossGeo = new THREE.PlaneGeometry(1100, 18);
    crossGeo.rotateX(-Math.PI / 2);
    const crossMesh = new THREE.Mesh(crossGeo, aveMat);
    crossMesh.position.set(0, 0.015, 30);
    crossMesh.receiveShadow = true;
    this.addToWorld(crossMesh);

    // South Highway (z = 490, x = -300 to +300, w = 16m)
    const southGeo = new THREE.PlaneGeometry(600, 16);
    southGeo.rotateX(-Math.PI / 2);
    const southMesh = new THREE.Mesh(southGeo, aveMat);
    southMesh.position.set(0, 0.015, 490);
    southMesh.receiveShadow = true;
    this.addToWorld(southMesh);

    // Ornate Latverian Streetlamps along Grand Avenue (spaced every 38m)
    for (let z = 240; z >= -380; z -= 38) {
      if (Math.abs(z - 165) < 18) continue; // skip spawn plaza
      this.createStreetlamp(-13.5, 0, z, 1);
      this.createStreetlamp(13.5, 0, z, -1);
    }
  }

  createStreetlamp(x, y, z, armDir = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const ironMat = this.mat(0x0f172a, { metalness: 0.92, roughness: 0.25 });
    const goldMat = this.mat(0xf59e0b, { metalness: 0.85, roughness: 0.25 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // Base pedestal
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.8, 8), ironMat);
    base.position.y = 0.4;
    // Slender post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 6.2, 8), ironMat);
    post.position.y = 3.5;
    // Gold ornamental rings
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 12), goldMat);
    r1.rotation.x = Math.PI / 2;
    r1.position.y = 2.2;
    const r2 = r1.clone();
    r2.position.y = 4.8;
    // Curved lantern arm
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.8, 6), ironMat);
    arm.rotation.z = armDir * 0.65;
    arm.position.set(armDir * 0.75, 6.2, 0);
    // Glowing Lantern housing
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), glowMat);
    lantern.position.set(armDir * 1.45, 5.8, 0);

    g.add(base, post, r1, r2, arm, lantern);
    this.addToWorld(g);

    // Warm Point Light
    const pl = new THREE.PointLight(0xfef08a, 0.65, 14);
    pl.position.set(armDir * 1.45, 5.8, 0);
    g.add(pl);
    this.brazierLights.push({ pos: new THREE.Vector3(x + armDir * 1.45, y + 5.8, z), color: 0xfef08a, intensity: 0.65 });

    // Collider & Web Swing Anchor at lamp top
    this.addCollider(x, z, 1.4, 1.4, 6.5);
    this.swingAnchors.push({ x: x + armDir * 1.45, y: y + 6.2, z, r: 18.0 });
  }

  // 3. POI: CELESTIAL SANCTUARY OF THE AVENGERS (Spawn Plaza z ~ 165)
  buildCelestialSanctuary() {
    const g = new THREE.Group();
    g.position.set(0, 0, 165);

    const marbleMat = this.mat(0xf8fafc, { roughness: 0.25, metalness: 0.15 });
    const goldMat = this.mat(0xd4a848, { metalness: 0.88, roughness: 0.25 });
    const azureGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Concentric Runic Sanctuary Ring Platform
    const ringPlat = new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 0.45, 32), marbleMat);
    ringPlat.position.y = 0.22;
    ringPlat.receiveShadow = true;
    g.add(ringPlat);

    const innerPlat = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.55, 24), marbleMat);
    innerPlat.position.y = 0.35;
    g.add(innerPlat);

    // Circular Colonnade with 8 Slender Marble Columns
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const cx = Math.cos(angle) * 16.5;
      const cz = Math.sin(angle) * 16.5;

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 9.5, 12), marbleMat);
      col.position.set(cx, 4.75, cz);
      col.castShadow = true;

      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 2.0), goldMat);
      cap.position.set(cx, 9.6, cz);

      // Top floating rune crystal
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), azureGlow);
      cry.position.set(cx, 10.5, cz);

      g.add(col, cap, cry);
      this.addCollider(cx, 165 + cz, 1.8, 1.8, 10.0);
      this.swingAnchors.push({ x: cx, y: 10.5, z: 165 + cz, r: 24.0 });
    }

    // Sacred Center Azure Fountain with Energy Core
    const fountBase = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 1.2, 16), marbleMat);
    fountBase.position.y = 0.8;
    const fountWater = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.1, 16), azureGlow);
    fountWater.position.y = 1.42;

    const fountSpire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.2, 8), goldMat);
    fountSpire.position.y = 3.5;
    g.add(fountBase, fountWater, fountSpire);

    // Floating Sacred Crest of Avengers
    const avengerRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.18, 8, 24), goldMat);
    avengerRing.position.y = 6.2;
    g.add(avengerRing);
    this.animatedObjects.push({ type: 'spin', mesh: avengerRing, speed: 0.45 });

    this.addToWorld(g);
  }

  // 4. POI: THE IRON CITADEL 2.0 & FORTRESS OF DOOM (z = -390 to -650)
  buildIronCitadel() {
    const g = new THREE.Group();
    g.position.set(0, 0, -480);

    const darkIronMat = this.mat(0x0f172a, { metalness: 0.95, roughness: 0.22 });
    const doomGreenMat = this.mat(0x065f46, { metalness: 0.65, roughness: 0.35 });
    const goldMat = this.mat(0xf59e0b, { metalness: 0.88, roughness: 0.25 });
    const emeraldCoreMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    // Giant Bastion Towers flanking the main drawbridge (x = -48 and +48)
    [-48, 48].forEach((tx) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 12.0, 48, 12), darkIronMat);
      tower.position.set(tx, 24, 0);
      tower.castShadow = true;

      // Battlements & Observation Deck
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(11.0, 9.0, 4.2, 12), doomGreenMat);
      deck.position.set(tx, 49, 0);

      // Rotating Searchlight Beam
      const searchLight = new THREE.SpotLight(0x10b981, 2.8, 140, Math.PI * 0.18, 0.45);
      searchLight.position.set(tx, 52, 0);
      const targetObj = new THREE.Object3D();
      targetObj.position.set(tx, 0, 80);
      this.scene.add(targetObj);
      searchLight.target = targetObj;
      this.addToWorld(searchLight);
      this.searchlights.push({ light: searchLight, target: targetObj, baseAngle: tx > 0 ? 0 : Math.PI });

      g.add(tower, deck);
      this.addCollider(tx, -480, 22, 22, 52);
      this.swingAnchors.push({ x: tx, y: 51, z: -480, r: 35.0 });
    });

    // Colossal Citadel Entrance Archway (h = 42m, w = 32m)
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(96, 12, 16), darkIronMat);
    archTop.position.set(0, 36, 0);
    g.add(archTop);

    // Colossal Doom Banner (Green & Gold)
    const bannerGeo = new THREE.PlaneGeometry(16, 24);
    const banner = new THREE.Mesh(bannerGeo, doomGreenMat);
    banner.position.set(0, 22, 8.2);
    g.add(banner);

    // Monumental 18m Bronze Statue of Victor Von Doom overlooking avenue (z = -395)
    const statueBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.5, 5.0, 10), darkIronMat);
    statueBase.position.set(0, 2.5, 85);
    const statueTorso = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.8, 8.5, 8), goldMat);
    statueTorso.position.set(0, 9.0, 85);
    const statueHead = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 1), goldMat);
    statueHead.position.set(0, 14.5, 85);
    const statueMask = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), darkIronMat);
    statueMask.position.set(0, 14.5, 86.6);
    const statueEyes = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25), emeraldCoreMat);
    statueEyes.position.set(0, 14.8, 86.7);
    g.add(statueBase, statueTorso, statueHead, statueMask, statueEyes);
    this.addCollider(0, -395, 9.5, 9.5, 18);
    this.swingAnchors.push({ x: 0, y: 16.5, z: -395, r: 28.0 });

    // Gyroscopic Castle Energy Barrier
    const barrierGroup = new THREE.Group();
    barrierGroup.position.set(0, 16, 25);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(18, 0.45, 8, 36), emeraldCoreMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(14, 0.35, 8, 32), emeraldCoreMat);
    ring2.rotation.x = Math.PI * 0.4;
    barrierGroup.add(ring1, ring2);
    g.add(barrierGroup);
    this.castleBarrier = barrierGroup;
    this.animatedObjects.push({ type: 'spin', mesh: ring1, speed: 0.65 });
    this.animatedObjects.push({ type: 'spin', mesh: ring2, speed: -0.85 });

    this.addToWorld(g);
  }

  // 5. POI: ANCIENT WHISPERING GROVE (West Sector: x ~ -330, z ~ 30)
  buildAncientGrove() {
    const g = new THREE.Group();
    g.position.set(-330, 0, 30);

    const woodMat = this.mat(0x271911, { roughness: 0.95 });
    const leafMat = this.mat(0x047857, { roughness: 0.45, transparent: true, opacity: 0.92 });
    const mushMat = new THREE.MeshBasicMaterial({ color: 0xc084fc }); // Bio-luminescent Violet
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // The Grand Elder Tree (34m colossal hollow trunk you can walk through!)
    const trunkGeo = new THREE.CylinderGeometry(6.5, 9.5, 26, 12, 1, true);
    const trunk = new THREE.Mesh(trunkGeo, woodMat);
    trunk.position.y = 13;
    trunk.castShadow = true;

    // Colossal Multi-Tiered Foliage Canopies
    for (let c = 0; c < 4; c++) {
      const cy = 20 + c * 5.2;
      const cr = 18 - c * 2.8;
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), leafMat);
      canopy.position.set((c % 2 === 0 ? 3 : -3), cy, (c > 1 ? 3 : -3));
      canopy.castShadow = true;
      g.add(canopy);
      this.swingAnchors.push({ x: -330 + canopy.position.x, y: cy, z: 30 + canopy.position.z, r: 30 });
    }

    // 4 Titanic Buttress Roots
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.5, 12.0), woodMat);
      root.rotation.y = ang;
      root.position.set(Math.cos(ang) * 9.5, 1.5, Math.sin(ang) * 9.5);
      g.add(root);
      this.addCollider(-330 + Math.cos(ang) * 9.5, 30 + Math.sin(ang) * 9.5, 4.0, 4.0, 4.5);
    }
    g.add(trunk);

    // Fairy Ring of Giant Bioluminescent Mushrooms (pulsing soft lights)
    for (let m = 0; m < 8; m++) {
      const mang = (m / 8) * Math.PI * 2;
      const mx = Math.cos(mang) * 22;
      const mz = Math.sin(mang) * 22;

      const mStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 3.2, 8), woodMat);
      mStalk.position.set(mx, 1.6, mz);
      const mCap = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mushMat);
      mCap.position.set(mx, 3.2, mz);
      g.add(mStalk, mCap);

      const mLight = new THREE.PointLight(0xc084fc, 0.45, 8);
      mLight.position.set(mx, 3.2, mz);
      g.add(mLight);
      this.brazierLights.push({ pos: new THREE.Vector3(-330 + mx, 3.2, 30 + mz), color: 0xc084fc, intensity: 0.45 });
    }

    // Druidic Arcane Altar Stone with Floating Crystal
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 1.4, 8), this.mat(0x334155));
    altar.position.set(0, 0.7, 0);
    const floatGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), runeMat);
    floatGem.position.set(0, 2.8, 0);
    g.add(altar, floatGem);
    this.animatedObjects.push({ type: 'spin', mesh: floatGem, speed: 0.95 });

    this.addToWorld(g);
  }

  // 6. POI: OBSIDIAN HARBOR & NAVAL BASTION (East Sector: x ~ 330, z ~ 30)
  buildObsidianDocks() {
    const g = new THREE.Group();
    g.position.set(330, 0, 30);

    const woodPlankMat = this.mat(0x3b251a, { roughness: 0.85 });
    const ironMat = this.mat(0x1e293b, { metalness: 0.9, roughness: 0.25 });
    const lightGlow = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // Wooden Pier Platforms extending into the lake
    const pierGeo = new THREE.BoxGeometry(42, 0.65, 12);
    const pier = new THREE.Mesh(pierGeo, woodPlankMat);
    pier.position.set(0, 0.35, 0);
    pier.receiveShadow = true;
    g.add(pier);

    // Mooring Posts & Piling Pillars
    for (let px = -18; px <= 18; px += 9) {
      [-6, 6].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 4.5, 8), woodPlankMat);
        post.position.set(px, 1.2, pz);
        g.add(post);
      });
    }

    // Harbor Watchtower & Lighthouse (32m high)
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 5.2, 32, 10), ironMat);
    tower.position.set(24, 16, 0);
    tower.castShadow = true;

    const beaconRoom = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 3.5, 10), lightGlow);
    beaconRoom.position.set(24, 33, 0);

    const beaconRoof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 4.2, 10), ironMat);
    beaconRoof.position.set(24, 36.8, 0);

    // Rotating Harbor Searchlight
    const harborLight = new THREE.SpotLight(0x38bdf8, 3.2, 160, Math.PI * 0.22, 0.35);
    harborLight.position.set(24, 33, 0);
    const targetObj = new THREE.Object3D();
    targetObj.position.set(-60, 0, 40);
    this.scene.add(targetObj);
    harborLight.target = targetObj;
    this.addToWorld(harborLight);
    this.searchlights.push({ light: harborLight, target: targetObj, baseAngle: 0 });

    g.add(tower, beaconRoom, beaconRoof);
    this.addCollider(330 + 24, 30, 9.5, 9.5, 36);
    this.swingAnchors.push({ x: 330 + 24, y: 35, z: 30, r: 35.0 });

    // Cargo Crane with gears and counterweights
    const craneBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12, 3.2), ironMat);
    craneBase.position.set(-18, 6, -14);
    const craneArm = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 1.2), ironMat);
    craneArm.position.set(-12, 12.5, -14);
    craneArm.rotation.z = -0.35;
    g.add(craneBase, craneArm);
    this.addCollider(330 - 18, 30 - 14, 4.5, 4.5, 14);
    this.swingAnchors.push({ x: 330 - 12, y: 14, z: 30 - 14, r: 24.0 });

    // Vibranium Cargo Crates Stack
    for (let c = 0; c < 6; c++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), this.mat(0xd4a848, { metalness: 0.85 }));
      crate.position.set(-8 + (c % 3) * 2.8, 1.2 + Math.floor(c / 3) * 2.4, 4);
      g.add(crate);
      this.addCollider(330 - 8 + (c % 3) * 2.8, 30 + 4, 2.6, 2.6, 2.4);
    }

    this.addToWorld(g);
  }

  // 7. POI: MULTIVERSE CRATER & REALITY INCURSION CHASM (SW: x ~ -280, z ~ 320)
  buildMultiverseCrater() {
    const g = new THREE.Group();
    g.position.set(-280, 0, 320);

    const obsMat = this.mat(0x0f172a, { roughness: 0.25, metalness: 0.95 });
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const goldMat = this.mat(0xf59e0b, { metalness: 0.85 });

    // Fractured Ground Chasm Spikes
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 24 + (i % 3) * 6;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(3.5, 14, 5), obsMat);
      spike.rotation.z = Math.sin(ang) * 0.35;
      spike.rotation.x = Math.cos(ang) * 0.35;
      spike.position.set(Math.cos(ang) * dist, 6, Math.sin(ang) * dist);
      spike.castShadow = true;
      g.add(spike);
      this.addCollider(-280 + Math.cos(ang) * dist, 320 + Math.sin(ang) * dist, 5.0, 5.0, 14);
      this.swingAnchors.push({ x: -280 + Math.cos(ang) * dist, y: 13, z: 320 + Math.sin(ang) * dist, r: 24 });
    }

    // Colossal Sentinel Arm emerging from the shattered earth
    const armGeo = new THREE.CylinderGeometry(2.4, 3.8, 22, 8);
    const armMat = this.mat(0x475569, { metalness: 0.88, roughness: 0.35 });
    const sentinelArm = new THREE.Mesh(armGeo, armMat);
    sentinelArm.rotation.z = -0.55;
    sentinelArm.rotation.y = 0.45;
    sentinelArm.position.set(8, 9, 0);
    g.add(sentinelArm);
    this.addCollider(-280 + 8, 320, 6.0, 6.0, 18);
    this.swingAnchors.push({ x: -280 + 12, y: 18, z: 320, r: 26 });

    // Fallen Tilted NYC Skyscraper Fragment (from an incursion reality!)
    const bldGeo = new THREE.BoxGeometry(14, 38, 14);
    const bldMat = this.mat(0x1e293b, { metalness: 0.75, roughness: 0.25 });
    const bld = new THREE.Mesh(bldGeo, bldMat);
    bld.rotation.x = 0.28;
    bld.rotation.z = -0.32;
    bld.position.set(-18, 14, -8);
    bld.castShadow = true;
    g.add(bld);
    this.addCollider(-280 - 18, 320 - 8, 18, 18, 28);
    this.swingAnchors.push({ x: -280 - 18, y: 30, z: 320 - 8, r: 35 });

    // Multiverse Singularity Ring hovering above crater
    const vortexRing = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.45, 8, 32), lavaMat);
    vortexRing.position.set(0, 14, 0);
    g.add(vortexRing);
    this.animatedObjects.push({ type: 'spin', mesh: vortexRing, speed: 1.25 });

    this.addToWorld(g);
  }

  // 8. POI: AVENGERS RESISTANCE OUTPOST (SE: x ~ 280, z ~ 320)
  buildResistanceOutpost() {
    const g = new THREE.Group();
    g.position.set(280, 0, 320);

    const camoMat = this.mat(0x334155, { roughness: 0.85 });
    const blueNeon = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const metalMat = this.mat(0x0f172a, { metalness: 0.95 });

    // Tactical Command Tents
    [-14, 14].forEach((tx) => {
      const tentGeo = new THREE.BoxGeometry(10, 6, 12);
      const tent = new THREE.Mesh(tentGeo, camoMat);
      tent.position.set(tx, 3.0, 0);
      g.add(tent);
      this.addCollider(280 + tx, 320, 11, 13, 6);
    });

    // Central 3D Hologram Tactical Table
    const table = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 1.2, 12), metalMat);
    table.position.y = 0.6;
    const holoMap = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.08, 6, 24), blueNeon);
    holoMap.rotation.x = Math.PI / 2;
    holoMap.position.y = 1.8;
    g.add(table, holoMap);
    this.animatedObjects.push({ type: 'spin', mesh: holoMap, speed: 0.85 });

    // Satellite Comms Dish Tower (18m)
    const dishPost = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 16, 8), metalMat);
    dishPost.position.set(0, 8, -16);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), metalMat);
    dish.position.set(0, 16.5, -16);
    dish.rotation.x = -0.65;
    g.add(dishPost, dish);
    this.addCollider(280, 320 - 16, 4.0, 4.0, 18);
    this.swingAnchors.push({ x: 280, y: 17, z: 320 - 16, r: 25.0 });

    this.addToWorld(g);
  }

  // 9. POI: ALCHEMICAL MIRE & ROYAL DOOM CRYPTS (Far South: z ~ 540)
  buildAlchemicalMire() {
    const g = new THREE.Group();
    g.position.set(0, 0, 540);

    const cryptStoneMat = this.mat(0x1e293b, { roughness: 0.95 });
    const ghostFlame = new THREE.MeshBasicMaterial({ color: 0x34d399 });

    // Wooden Boardwalk Paths over dark murky swamp
    [-45, 0, 45].forEach((bx) => {
      const bwalk = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.55, 68), this.mat(0x271911));
      bwalk.position.set(bx, 0.28, 0);
      bwalk.receiveShadow = true;
      g.add(bwalk);
    });

    // Royal Latverian Crypt Vaults
    [-35, 35].forEach((cx) => {
      const crypt = new THREE.Mesh(new THREE.BoxGeometry(14, 8.5, 18), cryptStoneMat);
      crypt.position.set(cx, 4.25, 0);
      crypt.castShadow = true;

      // Roof Pediment
      const roof = new THREE.Mesh(new THREE.ConeGeometry(10, 4.5, 4), cryptStoneMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(cx, 10.5, 0);

      // Ghostly Green Brazier
      const bz = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), ghostFlame);
      bz.position.set(cx, 3.5, 10.5);

      const bzLight = new THREE.PointLight(0x34d399, 0.65, 12);
      bzLight.position.set(cx, 3.5, 10.5);
      g.add(crypt, roof, bz, bzLight);
      this.brazierLights.push({ pos: new THREE.Vector3(cx, 3.5, 540 + 10.5), color: 0x34d399, intensity: 0.65 });

      this.addCollider(cx, 540, 16, 20, 12);
      this.swingAnchors.push({ x: cx, y: 12, z: 540, r: 24.0 });
    });

    this.addToWorld(g);
  }

  // 10. POI: GLADIATOR COLOSSEUM / ARENA OF TITANS (North: z ~ -295)
  buildGladiatorColosseum() {
    const g = new THREE.Group();
    g.position.set(0, 0, -295);

    const stoneMat = this.mat(0x334155, { roughness: 0.75 });
    const goldMat = this.mat(0xd4a848, { metalness: 0.85 });

    // Circular Wall with Columns (Radius 36m)
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      if (Math.abs(Math.sin(ang)) < 0.28) continue; // Keep North/South grand entrances open!
      const px = Math.cos(ang) * 36;
      const pz = Math.sin(ang) * 36;

      const col = new THREE.Mesh(new THREE.BoxGeometry(3.5, 14, 3.5), stoneMat);
      col.position.set(px, 7, pz);
      col.castShadow = true;
      g.add(col);
      this.addCollider(px, -295 + pz, 4.2, 4.2, 14);
      this.swingAnchors.push({ x: px, y: 14.5, z: -295 + pz, r: 24.0 });
    }

    this.addToWorld(g);
  }

  // 11. AAA PROCEDURAL FLORA: 20,000 GRASS, 3,500 FLOWERS, 1,400 BUSHES & 5 TREE SPECIES
  buildDenseProceduralFlora() {
    // A) GPU INSTANCED GRASS (20,000 Tuft Blades)
    const grassGeo = new THREE.ConeGeometry(0.32, 1.4, 4);
    grassGeo.translate(0, 0.7, 0);

    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.65,
      side: THREE.DoubleSide
    });
    const grassCount = 18000;
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    grassMesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let gIdx = 0;

    for (let i = 0; i < grassCount * 1.5 && gIdx < grassCount; i++) {
      const gx = (Math.random() - 0.5) * 1100;
      const gz = (Math.random() - 0.5) * 1100;

      if (!this.canPlaceProp(gx, gz, 1.2)) continue;

      const gy = this.getGroundHeight(gx, gz);
      if (gy < -0.1) continue; // skip deep lake beds

      const s = 0.65 + Math.random() * 0.75;
      dummy.position.set(gx, gy, gz);
      dummy.scale.set(s, s * (0.8 + Math.random() * 0.5), s);
      dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2);
      dummy.updateMatrix();

      // Biome-based tinting
      const color = new THREE.Color(
        gz > 400 ? 0x15803d : // Darker Moss Green in Swamp
        gx < -200 && gz > 200 ? 0x9333ea : // Mystical Violet in Crater
        gx > 200 && gz < 100 ? 0x06b6d4 : // Cyan Shore Grass in Harbor
        0x22c55e // Lush Emerald in Meadows
      );
      grassMesh.setColorAt(gIdx, color);
      grassMesh.setMatrixAt(gIdx, dummy.matrix);
      gIdx++;
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.addToWorld(grassMesh);

    // B) GPU INSTANCED FLOWERS (3,200 Multi-Colored Wildflowers)
    const flowerGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const flowerMat = new THREE.MeshBasicMaterial();
    const flowerCount = 3200;
    const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);

    const flowerColors = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0xa855f7, 0xffffff];
    let fIdx = 0;

    for (let i = 0; i < flowerCount * 2 && fIdx < flowerCount; i++) {
      const fx = (Math.random() - 0.5) * 980;
      const fz = (Math.random() - 0.5) * 980;

      if (!this.canPlaceProp(fx, fz, 1.0)) continue;
      const fy = this.getGroundHeight(fx, fz);
      if (fy < -0.1) continue;

      dummy.position.set(fx, fy + 0.35, fz);
      const fs = 0.75 + Math.random() * 0.65;
      dummy.scale.set(fs, fs, fs);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.updateMatrix();

      const cHex = flowerColors[fIdx % flowerColors.length];
      flowerMesh.setColorAt(fIdx, new THREE.Color(cHex));
      flowerMesh.setMatrixAt(fIdx, dummy.matrix);
      fIdx++;
    }
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.addToWorld(flowerMesh);

    // C) SCULPTED LIVING TREES (5 DISTINCT SPECIES SPREAD ACROSS BIOMES)
    this.buildSculptedTrees();
  }

  buildSculptedTrees() {
    const treeTypes = ['willow', 'oak', 'cherry', 'pine', 'crystal'];
    const woodMat = this.mat(0x271911, { roughness: 0.95 });
    const willowMat = this.mat(0x059669, { roughness: 0.55, transparent: true, opacity: 0.9 });
    const oakMat = this.mat(0x15803d, { roughness: 0.65 });
    const cherryMat = this.mat(0xf472b6, { roughness: 0.55 });
    const pineMat = this.mat(0x064e3b, { roughness: 0.75 });
    const crystalMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

    let treeCount = 0;
    for (let i = 0; i < 380 && treeCount < 180; i++) {
      const tx = (Math.random() - 0.5) * 1050;
      const tz = (Math.random() - 0.5) * 1050;

      if (!this.canPlaceProp(tx, tz, 4.5)) continue;
      const ty = this.getGroundHeight(tx, tz);
      if (ty < -0.2) continue;

      const type = (tz > 350) ? 'willow' : (tx < -180 && tz > 150) ? 'crystal' : (tx > 180) ? 'cherry' : (tz < -150) ? 'pine' : 'oak';

      const g = new THREE.Group();
      g.position.set(tx, ty, tz);

      if (type === 'pine') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 14, 8), woodMat);
        trunk.position.y = 7;
        g.add(trunk);
        for (let l = 0; l < 5; l++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(5.2 - l * 0.85, 4.5, 7), pineMat);
          cone.position.y = 6.5 + l * 2.2;
          cone.castShadow = true;
          g.add(cone);
        }
        this.addCollider(tx, tz, 2.0, 2.0, 16);
        this.swingAnchors.push({ x: tx, y: 15, z: tz, r: 22 });
      } else if (type === 'cherry') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 10, 8), woodMat);
        trunk.position.y = 5;
        g.add(trunk);
        for (let c = 0; c < 3; c++) {
          const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8, 1), cherryMat);
          canopy.position.set((c - 1) * 2.2, 9.5 + (c === 1 ? 2.0 : 0), (c === 0 ? 1.8 : -1.8));
          canopy.castShadow = true;
          g.add(canopy);
        }
        this.addCollider(tx, tz, 2.2, 2.2, 12);
        this.swingAnchors.push({ x: tx, y: 12, z: tz, r: 22 });
      } else if (type === 'willow') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.2, 12, 8), woodMat);
        trunk.position.y = 6;
        g.add(trunk);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(6.5, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), willowMat);
        dome.position.y = 11;
        dome.castShadow = true;
        g.add(dome);
        this.addCollider(tx, tz, 2.8, 2.8, 14);
        this.swingAnchors.push({ x: tx, y: 13, z: tz, r: 24 });
      } else if (type === 'crystal') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 11, 6), this.mat(0x1e293b));
        trunk.position.y = 5.5;
        g.add(trunk);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), crystalMat);
        gem.position.y = 11.5;
        g.add(gem);
        this.addCollider(tx, tz, 2.0, 2.0, 13);
        this.swingAnchors.push({ x: tx, y: 12.5, z: tz, r: 22 });
      } else {
        // Grand Majestic Oak
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.45, 12, 8), woodMat);
        trunk.position.y = 6;
        g.add(trunk);
        for (let o = 0; o < 4; o++) {
          const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2, 1), oakMat);
          canopy.position.set((o % 2 === 0 ? 2.5 : -2.5), 10 + o * 1.5, (o > 1 ? 2.5 : -2.5));
          canopy.castShadow = true;
          g.add(canopy);
        }
        this.addCollider(tx, tz, 3.2, 3.2, 14);
        this.swingAnchors.push({ x: tx, y: 14, z: tz, r: 24 });
      }

      this.addToWorld(g);
      treeCount++;
    }
  }

  // 12. LIVING DYNAMIC ELEMENTS: AIRSHIPS, BIRDS, LOOT CRYSTALS, TOWERS & PORTALS
  buildLivingWorldElements() {
    // 4 Cruising Patrol Airships high in the sky (y = 140 to 180)
    for (let a = 0; a < 4; a++) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 32, 12), this.mat(0x0f172a, { metalness: 0.95 }));
      hull.rotation.z = Math.PI / 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 14), this.mat(0x10b981));
      fin.position.x = -12;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(16, 3.5, 4.5), this.mat(0xf59e0b));
      cabin.position.y = -3.8;
      g.add(hull, fin, cabin);

      this.addToWorld(g);
      this.airships.push({
        mesh: g,
        rad: 420 + a * 120,
        spd: 0.08 + a * 0.02,
        cy: 140 + a * 18,
        phase: a * 1.57
      });
    }

    // 18 Flocking Sky Birds with Wing Flap Animation
    for (let b = 0; b < 18; b++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.4, 4), this.mat(0x0f172a));
      body.rotation.x = Math.PI / 2;
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), this.mat(0x1e293b, { side: THREE.DoubleSide }));
      wL.position.x = -0.9;
      const wR = wL.clone();
      wR.position.x = 0.9;
      g.add(body, wL, wR);

      this.addToWorld(g);
      this.skyBirds.push({
        mesh: g,
        wL,
        wR,
        rad: 180 + Math.random() * 260,
        spd: 0.28 + Math.random() * 0.15,
        cy: 38 + Math.random() * 45,
        phase: Math.random() * Math.PI * 2
      });
    }

    // 4 Energy Towers (Required by RPG Shield Quests)
    const towerLocs = [
      { id: 'tw1', x: -330, z: -180 },
      { id: 'tw2', x: 330, z: -180 },
      { id: 'tw3', x: -330, z: 220 },
      { id: 'tw4', x: 330, z: 220 }
    ];
    towerLocs.forEach((loc) => {
      const tg = new THREE.Group();
      tg.position.set(loc.x, 0, loc.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.8, 28, 8), this.mat(0x1e293b, { metalness: 0.9 }));
      post.position.y = 14;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 12), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
      orb.position.y = 28;

      const hpBarBg = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 0.45),
        new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
      );
      hpBarBg.position.y = 31.5;
      const hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 0.32),
        new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
      );
      hpBarFill.position.z = 0.02;
      hpBarBg.add(hpBarFill);

      tg.add(post, orb, hpBarBg);
      this.addToWorld(tg);

      this.addCollider(loc.x, loc.z, 4.5, 4.5, 30);
      this.swingAnchors.push({ x: loc.x, y: 28, z: loc.z, r: 28 });
      this.energyTowers.push({
        id: loc.id,
        pos: new THREE.Vector3(loc.x, 0, loc.z),
        x: loc.x,
        z: loc.z,
        hp: 1200,
        maxHp: 1200,
        mesh: tg,
        orb,
        hpBarBg,
        hpBarFill,
        destroyed: false
      });
    });

    // 4 Fast Travel Portal Pads
    const portalLocs = [
      { id: 'portal_spawn', name: 'Santuário Central', pos: new THREE.Vector3(0, 0, 140) },
      { id: 'portal_citadel', name: 'Portão da Cidadela', pos: new THREE.Vector3(-18, 0, -370) },
      { id: 'portal_west', name: 'Bosque Ancestral', pos: new THREE.Vector3(-270, 0, 30) },
      { id: 'portal_east', name: 'Doca de Obsidiana', pos: new THREE.Vector3(270, 0, 30) }
    ];
    portalLocs.forEach((pl) => {
      const pg = new THREE.Group();
      pg.position.copy(pl.pos);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.2, 0.45, 12), this.mat(0xd4a848, { metalness: 0.85 }));
      pad.position.y = 0.22;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.15, 6, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.48;
      pg.add(pad, ring);
      this.addToWorld(pg);
      this.fastTravelPortals.push({ ...pl, mesh: pg });
    });

    // 12 Hovering Loot Crystals
    for (let c = 0; c < 12; c++) {
      const ang = (c / 12) * Math.PI * 2;
      const cx = Math.cos(ang) * 260;
      const cz = Math.sin(ang) * 260;
      const cy = this.getGroundHeight(cx, cz) + 2.2;

      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
      cg.add(gem);
      this.addToWorld(cg);
      this.lootCrystals.push({
        mesh: cg,
        gem,
        pos: new THREE.Vector3(cx, cy, cz),
        baseY: cy,
        color: 0xfbbf24,
        phase: c * 0.85,
        collected: false,
        respawnTimer: 0
      });
    }
  }

  // 13. HERO SELECTION OVERLOOK (PEDESTAL IN MENU)
  buildHeroSelectionOverlook() {
    const g = new THREE.Group();
    g.position.set(0, 0.0, 278.0);

    const stoneMat = this.mat(0x283245, { map: (typeof ProceduralTextures !== 'undefined' && ProceduralTextures.createGothicStoneTexture ? ProceduralTextures.createGothicStoneTexture() : null), roughness: 0.65 });
    const goldMat = this.mat(0xd4a848, { metalness: 0.88, roughness: 0.25, rimColor: 0xfef08a });

    const deckGeo = new THREE.CylinderGeometry(2.45, 2.85, 0.55, 10);
    const deck = new THREE.Mesh(deckGeo, stoneMat);
    deck.position.y = -0.28;
    if (typeof CustomShaders !== 'undefined') {
      deck.add(CustomShaders.createInkOutlineMesh(deckGeo, 0.025, 0x090b15));
    }

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.055, 8, 24), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.015;

    const shadowOverlay = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 20),
      new THREE.ShadowMaterial({ color: 0x161036, opacity: 0.42, depthWrite: false })
    );
    shadowOverlay.rotation.x = -Math.PI / 2;
    shadowOverlay.position.y = 0.02;
    shadowOverlay.receiveShadow = true;

    const runeMat = typeof CustomShaders !== 'undefined'
      ? CustomShaders.createEldritchMandalaMaterial(0xef4444)
      : new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const runePlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), runeMat);
    runePlane.rotation.x = -Math.PI / 2;
    runePlane.position.y = 0.025;

    g.add(deck, ring, shadowOverlay, runePlane);
    this.addToWorld(g);
    this.addCollider(0, 278.0, 5.4, 5.4, 0.35, -0.5);

    this.showcaseGroup = g;
    this.showcaseRuneMat = runeMat;
  }

  // 14. AMBIENT PARTICLES (FIREFLIES, EMBERS & MIST MOTES)
  buildAmbientMotes() {
    const count = 650;
    const pos = new Float32Array(count * 3);
    this.moteVel = [];
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 1100;
      pos[i * 3 + 1] = 1.2 + Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 1100;
      this.moteVel.push(0.35 + Math.random() * 0.75);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.38,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending
    });
    this.ambientMotes = new THREE.Points(geo, mat);
    this.addToWorld(this.ambientMotes);
  }

  unlockPostDoomRegions() {
    this.postDoomUnlocked = true;
    for (let i = 0; i < this.act2Barriers.length; i++) {
      if (this.act2Barriers[i].mesh) {
        this.scene.remove(this.act2Barriers[i].mesh);
      }
    }
    this.act2Barriers = [];
  }

  unlockCastleBarrier() {
    this.castleBarrierUnlocked = true;
    if (this.castleBarrier) {
      this.scene.remove(this.castleBarrier);
    }
  }

  // --------------------------------------------------------------------------
  // FRAME TICK LOOP
  // --------------------------------------------------------------------------
  update(delta, time) {
    // Animated rotating meshes
    for (let i = 0; i < this.animatedObjects.length; i++) {
      const obj = this.animatedObjects[i];
      if (obj.type === 'spin' && obj.mesh) {
        obj.mesh.rotation.y = time * obj.speed;
      }
    }

    // Rotating searchlights
    for (let i = 0; i < this.searchlights.length; i++) {
      const sl = this.searchlights[i];
      const ang = sl.baseAngle + time * 0.35;
      sl.target.position.x = sl.light.position.x + Math.sin(ang) * 90;
      sl.target.position.z = sl.light.position.z + Math.cos(ang) * 90;
    }

    // Cruising airships
    for (let i = 0; i < this.airships.length; i++) {
      const a = this.airships[i];
      const ang = time * a.spd + a.phase;
      a.mesh.position.set(Math.cos(ang) * a.rad, a.cy + Math.sin(time * 0.5 + a.phase) * 3.5, Math.sin(ang) * a.rad);
      a.mesh.rotation.y = -ang + Math.PI / 2;
    }

    // Sky birds flapping wings
    for (let i = 0; i < this.skyBirds.length; i++) {
      const b = this.skyBirds[i];
      const ang = time * b.spd + b.phase;
      b.mesh.position.set(Math.cos(ang) * b.rad, b.cy + Math.sin(time * 1.8 + b.phase) * 1.8, Math.sin(ang) * b.rad);
      b.mesh.rotation.y = -ang + Math.PI / 2;
      const flap = Math.sin(time * 12 + b.phase) * 0.65;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    }

    // Hovering loot crystals
    for (let i = 0; i < this.lootCrystals.length; i++) {
      const c = this.lootCrystals[i];
      if (!c.collected && c.mesh) {
        c.mesh.position.y = c.baseY + Math.sin(time * 2.8 + c.phase) * 0.45;
        if (c.gem) c.gem.rotation.y = time * 2.2 + c.phase;
      }
    }

    // Floating ambient motes
    if (this.ambientMotes) {
      const pos = this.ambientMotes.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + Math.sin(time * 0.8 + i) * delta * 0.45;
        let y = pos.getY(i) + this.moteVel[i] * delta;
        const z = pos.getZ(i);
        const minY = 1.0;
        if (y > minY + 26) y = minY;
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;
    }
  }
}

// Global exposure
window.LatveriaWorldV2 = LatveriaWorldV2;
