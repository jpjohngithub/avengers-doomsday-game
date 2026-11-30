// ============================================================================
// AVENGERS: DOOMSDAY — PROCEDURAL WEBAUDIO ORCHESTRAL SOUNDTRACKS & SFX ENGINE
// AAA Multi-Timbral Synthesis, Convolver Reverb, Dynamic Adaptive BGM
// ============================================================================

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.bgmMuted = false;

    // Bus architecture
    this.masterGain = null;
    this.compressor = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbGain = null;
    this.reverbConvolver = null;
    this.reverbSend = null;

    // Adaptive Music State Machine
    // 'exploration' | 'combat' | 'boss' | 'victory'
    this.currentTrack = 'exploration';
    this.targetTrack = 'exploration';
    this.bossMode = false;
    this.combatTimer = 0;
    this.bpm = 92;
    this.nextNoteTime = 0;
    this.stepIndex = 0;
    this.schedulerTimer = null;
    this.trackFadeGain = {
      exploration: null,
      combat: null,
      boss: null,
      victory: null
    };

    // Shared noise buffers
    this.cachedNoise = null;
    this.footstepTimer = 0;
  }

  // ==========================================================================
  // 1. INITIALIZATION, BUS ROUTING & PROCEDURAL CONVOLVER REVERB
  // ==========================================================================
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.ctx = new AudioContextClass();

    // 1.1 Master Dynamics Compressor (Limiter preventing distortion on heavy peaks)
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
    this.compressor.knee.setValueAtTime(20, this.ctx.currentTime);
    this.compressor.ratio.setValueAtTime(6.0, this.ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
    this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);
    this.compressor.connect(this.ctx.destination);

    // 1.2 Master Gain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.42, this.ctx.currentTime);
    this.masterGain.connect(this.compressor);

    // 1.3 Procedural Stereo Impulse Response Convolver (Cathedral / Castle Acoustic Space)
    this._initProceduralReverb();

    // 1.4 Music Bus & Per-Track Submixers for Instant Seamless Crossfading
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.setValueAtTime(0.24, this.ctx.currentTime);
    this.musicGain.connect(this.masterGain);

    ['exploration', 'combat', 'boss', 'victory'].forEach((track) => {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(track === 'exploration' ? 1.0 : 0.0, this.ctx.currentTime);
      g.connect(this.musicGain);
      this.trackFadeGain[track] = g;
    });

    // 1.5 SFX Bus
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.setValueAtTime(0.55, this.ctx.currentTime);
    this.sfxGain.connect(this.masterGain);

    // Pre-seed shared noise buffer
    this.cachedNoise = this.createNoiseBuffer(1.2);

    // Start adaptive procedural orchestral sequencer
    this.startAdaptiveMusicScheduler();
  }

  _initProceduralReverb() {
    try {
      const duration = 2.4;
      const decay = 2.8;
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      const left = impulse.getChannelData(0);
      const right = impulse.getChannelData(1);

      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        // Discrete early reflections in first 60ms
        const early = (i < rate * 0.06 && (i % 280 === 0 || i % 540 === 0)) ? 1.6 : 1.0;
        left[i] = (Math.random() * 2 - 1) * env * early;
        right[i] = (Math.random() * 2 - 1) * env * early;
      }

      this.reverbConvolver = this.ctx.createConvolver();
      this.reverbConvolver.buffer = impulse;

      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.setValueAtTime(0.32, this.ctx.currentTime);
      this.reverbConvolver.connect(this.reverbGain);
      this.reverbGain.connect(this.masterGain);

      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.setValueAtTime(0.35, this.ctx.currentTime);
      this.reverbSend.connect(this.reverbConvolver);
    } catch (e) {
      console.warn('Procedural reverb fallback:', e);
      this.reverbSend = this.masterGain;
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
    return this.isMuted;
  }

  createNoiseBuffer(durationSec = 0.25) {
    if (!this.ctx) return null;
    const bufferSize = Math.floor(this.ctx.sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    return buffer;
  }

  // ==========================================================================
  // 2. PROCEDURAL ADAPTIVE ORCHESTRAL MUSIC ENGINE
  // ==========================================================================
  // Sets music state: 'exploration' | 'combat' | 'boss' | 'victory'
  setMusicTrack(trackName) {
    if (this.currentTrack === trackName) return;
    this.targetTrack = trackName;
    const now = this.ctx ? this.ctx.currentTime : 0;
    if (!this.ctx) return;

    const crossfade = trackName === 'boss' ? 0.8 : 1.8;
    ['exploration', 'combat', 'boss', 'victory'].forEach((t) => {
      const g = this.trackFadeGain[t];
      if (g) {
        const targetVal = t === trackName ? 1.0 : 0.0;
        g.gain.setTargetAtTime(targetVal, now, crossfade * 0.35);
      }
    });
    this.currentTrack = trackName;
  }

  setBossMode(active) {
    this.bossMode = !!active;
    if (this.bossMode) {
      this.setMusicTrack('boss');
    } else {
      this.setMusicTrack(this.combatTimer > 0 ? 'combat' : 'exploration');
    }
  }

  // Adaptive updater called each frame from game.update(dt)
  update(dt, game) {
    if (!this.ctx || this.isMuted) return;

    // Track combat presence based on distance to active enemies
    if (game && game.playerState) {
      const pPos = game.playerState.pos;
      let inDanger = false;

      if (game.doomBoss && game.doomBoss.active && !game.doomBoss.dead) {
        inDanger = true;
        this.setBossMode(true);
      } else if (game.miniBosses) {
        for (let i = 0; i < game.miniBosses.length; i++) {
          const mb = game.miniBosses[i];
          if (!mb.dead && mb.pos && pPos.distanceTo(mb.pos) < 55) {
            inDanger = true;
            this.setBossMode(true);
            break;
          }
        }
      }

      if (!this.bossMode) {
        if (game.doombots) {
          for (let i = 0; i < game.doombots.length; i++) {
            const b = game.doombots[i];
            if (!b.dead && b.pos && pPos.distanceTo(b.pos) < 28) {
              inDanger = true;
              this.combatTimer = 4.0;
              break;
            }
          }
        }
        if (this.combatTimer > 0) {
          this.combatTimer -= dt;
          this.setMusicTrack('combat');
        } else {
          this.setMusicTrack('exploration');
        }
      }

      // Footsteps when grounded and moving
      if (game.playerState.isMoving && game.playerState.isGrounded && !game.playerState.isFlying && !game.playerState.isSwinging) {
        this.footstepTimer += dt;
        const interval = game.playerState.isSprinting ? 0.28 : 0.38;
        if (this.footstepTimer >= interval) {
          this.footstepTimer = 0;
          const isWater = game.playerState.pos.y < 1.2 && game.world && game.world.waterMesh;
          this.playFootstep(isWater ? 'water' : 'stone');
        }
      } else {
        this.footstepTimer = 0.2;
      }
    }
  }

  startAdaptiveMusicScheduler() {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.stepIndex = 0;

    // 16th-note lookahead scheduler running at 25ms interval
    const scheduleAheadTime = 0.22;
    const tick = () => {
      if (!this.ctx || this.isMuted || this.bgmMuted) return;
      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        this._scheduleStep(this.stepIndex, this.nextNoteTime);
        const bpm = this.currentTrack === 'combat' ? 134 : this.currentTrack === 'boss' ? 116 : 90;
        const secondsPer16th = 60 / bpm / 4;
        this.nextNoteTime += secondsPer16th;
        this.stepIndex = (this.stepIndex + 1) % 64; // 4-bar 16th-note pattern
      }
    };

    this.schedulerTimer = setInterval(tick, 25);
  }

  _scheduleStep(step, time) {
    const track = this.currentTrack;
    if (track === 'exploration') {
      this._scheduleExplorationStep(step, time);
    } else if (track === 'combat') {
      this._scheduleCombatStep(step, time);
    } else if (track === 'boss') {
      this._scheduleBossStep(step, time);
    } else if (track === 'victory') {
      this._scheduleVictoryStep(step, time);
    }
  }

  // 2.1 Exploration Track: "Latvéria Silenciosa" (Warm minor pads + Multiversal harp arpeggio)
  _scheduleExplorationStep(step, time) {
    const parentGain = this.trackFadeGain.exploration;
    if (!parentGain) return;

    // Chord progression: Dm9 -> Bbmaj7 -> Gm9 -> A7sus4 (16 steps = 1 bar)
    const bar = Math.floor(step / 16);
    const chords = [
      [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9: D3, A3, C4, E4, F4
      [116.54, 174.61, 220.0, 293.66],         // Bbmaj7: Bb2, F3, A3, D4
      [98.0, 146.83, 174.61, 220.0, 293.66],   // Gm9: G2, D3, F3, A3, D4
      [110.0, 164.81, 220.0, 293.66, 329.63]   // A7sus4: A2, E3, A3, D4, E4
    ];

    // Every bar downbeat: trigger lush warm orchestral string pad
    if (step % 16 === 0) {
      const chord = chords[bar % chords.length];
      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, time);

        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(340, time);
        filt.frequency.linearRampToValueAtTime(520, time + 1.4);
        filt.frequency.exponentialRampToValueAtTime(260, time + 3.8);

        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(0.045 / (idx * 0.4 + 1), time + 0.9);
        g.gain.exponentialRampToValueAtTime(0.001, time + 3.9);

        osc.connect(filt);
        filt.connect(g);
        g.connect(parentGain);
        if (this.reverbSend) g.connect(this.reverbSend);

        osc.start(time);
        osc.stop(time + 4.0);
      });
    }

    // Shimmering Pentatonic Harp / Celeste Arpeggio on 8th notes
    if (step % 2 === 0) {
      const scale = [293.66, 349.23, 440.0, 523.25, 587.33, 659.25, 698.46, 880.0];
      const noteIdx = (step * 3 + bar * 2) % scale.length;
      const noteFreq = scale[noteIdx];

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteFreq, time);

      g.gain.setValueAtTime(0.035, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.42);

      osc.connect(g);
      g.connect(parentGain);
      if (this.reverbSend) g.connect(this.reverbSend);

      osc.start(time);
      osc.stop(time + 0.45);
    }
  }

  // 2.2 Combat Track: "Incursão dos Vingadores" (Driving 134 BPM Spiccato Strings + War Drums)
  _scheduleCombatStep(step, time) {
    const parentGain = this.trackFadeGain.combat;
    if (!parentGain) return;

    // Driving 16th-note Cinematic Spiccato Strings (Ostinato Pattern in D Minor)
    const ostinatoNotes = [
      146.83, 146.83, 174.61, 146.83, 220.0, 146.83, 174.61, 164.81,
      146.83, 146.83, 174.61, 146.83, 261.63, 220.0, 174.61, 164.81
    ];
    const stringFreq = ostinatoNotes[step % 16];

    // Spiccato string note (Sawtooth + punchy resonant lowpass)
    const sOsc = this.ctx.createOscillator();
    const sOsc2 = this.ctx.createOscillator();
    const sFilt = this.ctx.createBiquadFilter();
    const sGain = this.ctx.createGain();

    sOsc.type = 'sawtooth';
    sOsc.frequency.setValueAtTime(stringFreq, time);
    sOsc2.type = 'sawtooth';
    sOsc2.frequency.setValueAtTime(stringFreq * 1.004, time); // Subtle stereo chorus detune

    sFilt.type = 'lowpass';
    sFilt.frequency.setValueAtTime(1400, time);
    sFilt.frequency.exponentialRampToValueAtTime(320, time + 0.08);
    sFilt.Q.setValueAtTime(3.2, time);

    const isAccent = step % 4 === 0;
    sGain.gain.setValueAtTime(isAccent ? 0.075 : 0.045, time);
    sGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    sOsc.connect(sFilt);
    sOsc2.connect(sFilt);
    sFilt.connect(sGain);
    sGain.connect(parentGain);

    sOsc.start(time);
    sOsc2.start(time);
    sOsc.stop(time + 0.10);
    sOsc2.stop(time + 0.10);

    // Cinematic War Taiko / Timpani (Beats 1, 3 + syncopated accents)
    if (step % 4 === 0 || step % 16 === 10) {
      const isDownbeat = step % 16 === 0;
      const kickOsc = this.ctx.createOscillator();
      const kickGain = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(isDownbeat ? 135 : 110, time);
      kickOsc.frequency.exponentialRampToValueAtTime(36, time + 0.16);

      kickGain.gain.setValueAtTime(isDownbeat ? 0.26 : 0.17, time);
      kickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

      kickOsc.connect(kickGain);
      kickGain.connect(parentGain);
      if (this.reverbSend) kickGain.connect(this.reverbSend);

      kickOsc.start(time);
      kickOsc.stop(time + 0.30);
    }

    // Heroic Avengers Brass Fanfare Motifs on Bar 3 and 4
    const bar = Math.floor(step / 16);
    if ((bar === 2 || bar === 3) && step % 4 === 0) {
      const brassMotif = [293.66, 392.0, 440.0, 349.23, 293.66, 440.0, 523.25, 587.33];
      const bFreq = brassMotif[(step / 4) % brassMotif.length];

      const bOsc = this.ctx.createOscillator();
      const bFilt = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();

      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bFreq, time);

      bFilt.type = 'bandpass';
      bFilt.frequency.setValueAtTime(850, time);
      bFilt.Q.setValueAtTime(2.2, time);

      bGain.gain.setValueAtTime(0.001, time);
      bGain.gain.linearRampToValueAtTime(0.065, time + 0.04);
      bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

      bOsc.connect(bFilt);
      bFilt.connect(bGain);
      bGain.connect(parentGain);
      if (this.reverbSend) bGain.connect(this.reverbSend);

      bOsc.start(time);
      bOsc.stop(time + 0.30);
    }
  }

  // 2.3 Boss Track: "O Julgamento de Destino" (Apocalyptic Martial War March + Hans Zimmer Sub-Braam)
  _scheduleBossStep(step, time) {
    const parentGain = this.trackFadeGain.boss;
    if (!parentGain) return;

    // Heavy Industrial / Timpani March on every quarter beat (steps 0, 4, 8, 12)
    if (step % 4 === 0) {
      const isBarStart = step % 16 === 0;
      const tOsc = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      tOsc.type = 'triangle';
      tOsc.frequency.setValueAtTime(isBarStart ? 96 : 82, time);
      tOsc.frequency.exponentialRampToValueAtTime(32, time + 0.28);

      tGain.gain.setValueAtTime(isBarStart ? 0.32 : 0.20, time);
      tGain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);

      tOsc.connect(tGain);
      tGain.connect(parentGain);
      if (this.reverbSend) tGain.connect(this.reverbSend);

      tOsc.start(time);
      tOsc.stop(time + 0.38);

      // Latverian Anvil Clang (High-frequency metallic impact)
      if (step % 8 === 0) {
        [980, 2250].forEach((mFreq) => {
          const mOsc = this.ctx.createOscillator();
          const mGain = this.ctx.createGain();
          mOsc.type = 'sawtooth';
          mOsc.frequency.setValueAtTime(mFreq, time);
          mGain.gain.setValueAtTime(0.035, time);
          mGain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
          mOsc.connect(mGain);
          mGain.connect(parentGain);
          if (this.reverbSend) mGain.connect(this.reverbSend);
          mOsc.start(time);
          mOsc.stop(time + 0.20);
        });
      }
    }

    // Sovereign Brass Braams & Synthetic Gregorian Choir on every 2 bars
    if (step % 32 === 0) {
      const doomChords = [
        [65.41, 98.0, 130.81],  // C minor triad (C2, G2, C3)
        [58.27, 87.31, 116.54], // Bb minor (Bb1, F2, Bb2)
        [55.0, 82.41, 110.0],   // A minor / Ab major fifth
        [61.74, 92.5, 123.47]   // B diminished (High multiversal tension)
      ];
      const chord = doomChords[Math.floor(step / 32) % doomChords.length];

      // Sub-Bass Heavy Brass
      chord.forEach((freq, i) => {
        const bOsc = this.ctx.createOscillator();
        const bFilt = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();

        bOsc.type = 'sawtooth';
        bOsc.frequency.setValueAtTime(freq, time);

        bFilt.type = 'lowpass';
        bFilt.frequency.setValueAtTime(180, time);
        bFilt.frequency.linearRampToValueAtTime(450, time + 0.35);
        bFilt.frequency.exponentialRampToValueAtTime(110, time + 2.8);

        bGain.gain.setValueAtTime(0.001, time);
        bGain.gain.linearRampToValueAtTime(0.095 / (i + 1), time + 0.15);
        bGain.gain.exponentialRampToValueAtTime(0.001, time + 2.9);

        bOsc.connect(bFilt);
        bFilt.connect(bGain);
        bGain.connect(parentGain);
        if (this.reverbSend) bGain.connect(this.reverbSend);

        bOsc.start(time);
        bOsc.stop(time + 3.0);
      });

      // Choir Formant Vocal Synthesis ("Ahhh" / "Ohhh" formant resonators)
      [450, 800, 1200].forEach((formantFreq, fIdx) => {
        const vOsc = this.ctx.createOscillator();
        const vFilt = this.ctx.createBiquadFilter();
        const vGain = this.ctx.createGain();

        vOsc.type = 'sawtooth';
        vOsc.frequency.setValueAtTime(130.81 * (fIdx === 2 ? 1.5 : 1.0), time);

        vFilt.type = 'bandpass';
        vFilt.frequency.setValueAtTime(formantFreq, time);
        vFilt.Q.setValueAtTime(5.5, time);

        vGain.gain.setValueAtTime(0.001, time);
        vGain.gain.linearRampToValueAtTime(0.045, time + 0.4);
        vGain.gain.exponentialRampToValueAtTime(0.001, time + 2.6);

        vOsc.connect(vFilt);
        vFilt.connect(vGain);
        vGain.connect(parentGain);
        if (this.reverbSend) vGain.connect(this.reverbSend);

        vOsc.start(time);
        vOsc.stop(time + 2.8);
      });
    }
  }

  // 2.4 Victory Track: "Vitória dos Vingadores" (Triumphant D Major Fanfare)
  _scheduleVictoryStep(step, time) {
    const parentGain = this.trackFadeGain.victory;
    if (!parentGain) return;

    if (step % 8 === 0) {
      const fanfareNotes = [293.66, 369.99, 440.0, 587.33, 440.0, 587.33, 739.99, 880.0];
      const freq = fanfareNotes[(step / 8) % fanfareNotes.length];

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.085, time + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

      osc.connect(g);
      g.connect(parentGain);
      if (this.reverbSend) g.connect(this.reverbSend);

      osc.start(time);
      osc.stop(time + 0.48);
    }
  }

  // ==========================================================================
  // 3. CINEMATIC AAA SFX SUITE (MULTI-TIMBRAL SYNTHESIS)
  // ==========================================================================

  playUIHover() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.04);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playUISelect() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [330, 495, 660, 990].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      g.gain.setValueAtTime(0.07, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.16);
    });
  }

  playFootstep(surface = 'stone') {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    if (surface === 'water') {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(0.12);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650, now);
      filter.Q.setValueAtTime(3.0, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      noise.start(now);
      return;
    }

    // Crisp physical surface step: low thud + filtered noise heel-strike
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(surface === 'grass' ? 85 : 120, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.06);
    tg.gain.setValueAtTime(0.08, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.07);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.05);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(surface === 'grass' ? 950 : 2200, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playJump() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.12);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playDash() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.18);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.14);
    filter.Q.setValueAtTime(2.8, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playSlide() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.48);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.44);
    filter.Q.setValueAtTime(2.2, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.35, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playHitConfirm(isHeavy = false) {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const sg = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isHeavy ? 220 : 310, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + (isHeavy ? 0.22 : 0.12));

    sub.type = 'sine';
    sub.frequency.setValueAtTime(isHeavy ? 120 : 155, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + (isHeavy ? 0.24 : 0.12));

    g.gain.setValueAtTime(isHeavy ? 0.38 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.22 : 0.12));

    sg.gain.setValueAtTime(isHeavy ? 0.32 : 0.18, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.24 : 0.12));

    osc.connect(g);
    sub.connect(sg);
    g.connect(this.sfxGain);
    sg.connect(this.sfxGain);

    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.25);
    sub.stop(now + 0.25);
  }

  playParry() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Vibranium / Titanium High Resonant Metallic Spark Clang (3.2kHz) + Sub-bass impact
    [1760, 3200, 4800].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.6);
      g.gain.setValueAtTime(0.22 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 0.7);
    });

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.32);
    sg.gain.setValueAtTime(0.38, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.35);
  }

  playPerfectDodge() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Time dilation whoosh + crystal resonance
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(180, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.38);
    sg.gain.setValueAtTime(0.36, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.40);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.42);

    [880, 1318.5, 1760].forEach((freq, idx) => {
      const bell = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, now + idx * 0.025);
      bg.gain.setValueAtTime(0.15, now + idx * 0.025);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      bell.connect(bg);
      bg.connect(this.sfxGain);
      if (this.reverbSend) bg.connect(this.reverbSend);
      bell.start(now + idx * 0.025);
      bell.stop(now + 0.55);
    });
  }

  // 3.1 Hero-Specific Combat Attacks (Multi-Timbral Synthesis)
  playAttack(type) {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    if (type === 'web') {
      // Spider-Man: High-tension web shot crack + elastic twang
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(0.14);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(650, now + 0.12);
      filter.Q.setValueAtTime(4.8, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.34, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      noise.start(now);

      const twang = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      twang.type = 'triangle';
      twang.frequency.setValueAtTime(320, now);
      twang.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      tg.gain.setValueAtTime(0.18, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      twang.connect(tg);
      tg.connect(this.sfxGain);
      twang.start(now);
      twang.stop(now + 0.15);

    } else if (type === 'lightning') {
      // Thor: Multi-stage thunder strike (Supersonic snap + heavy sub-bass thunder rumble)
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.createNoiseBuffer(0.08);
      const snapFilt = this.ctx.createBiquadFilter();
      snapFilt.type = 'highpass';
      snapFilt.frequency.setValueAtTime(2200, now);
      const snapG = this.ctx.createGain();
      snapG.gain.setValueAtTime(0.38, now);
      snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      snap.connect(snapFilt);
      snapFilt.connect(snapG);
      snapG.connect(this.sfxGain);
      snap.start(now);

      const thunder = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thunder.type = 'sawtooth';
      thunder.frequency.setValueAtTime(180, now + 0.02);
      thunder.frequency.exponentialRampToValueAtTime(38, now + 0.42);
      const tFilt = this.ctx.createBiquadFilter();
      tFilt.type = 'lowpass';
      tFilt.frequency.setValueAtTime(380, now + 0.02);
      tg.gain.setValueAtTime(0.42, now + 0.02);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      thunder.connect(tFilt);
      tFilt.connect(tg);
      tg.connect(this.sfxGain);
      if (this.reverbSend) tg.connect(this.reverbSend);
      thunder.start(now + 0.02);
      thunder.stop(now + 0.46);

    } else if (type === 'repulsor') {
      // Iron Man: FM Modulated High-Tech Repulsor Beam
      const carrier = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const g = this.ctx.createGain();

      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(960, now);
      carrier.frequency.exponentialRampToValueAtTime(240, now + 0.16);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(160, now);
      modGain.gain.setValueAtTime(220, now);
      mod.connect(modGain);
      modGain.connect(carrier.frequency);

      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      carrier.connect(g);
      g.connect(this.sfxGain);
      carrier.start(now);
      mod.start(now);
      carrier.stop(now + 0.18);
      mod.stop(now + 0.18);

    } else if (type === 'adamantium') {
      // Wolverine: Slicing dual-blade metallic whoosh + blood-rage growl
      [0, 0.04].forEach((offset) => {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(0.10);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(2800, now + offset);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.28, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.10);
        noise.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        noise.start(now + offset);
      });

      const blade = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      blade.type = 'sine';
      blade.frequency.setValueAtTime(1450, now);
      blade.frequency.exponentialRampToValueAtTime(620, now + 0.12);
      bg.gain.setValueAtTime(0.16, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      blade.connect(bg);
      bg.connect(this.sfxGain);
      blade.start(now);
      blade.stop(now + 0.14);

    } else if (type === 'shield') {
      // Captain America: Vibranium pure bell resonance + heavy shield bash
      [880, 1760, 2640].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.95, now + 0.35);
        g.gain.setValueAtTime(0.18 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.connect(g);
        g.connect(this.sfxGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(now);
        osc.stop(now + 0.38);
      });

    } else if (type === 'magic') {
      // Doctor Strange: Mystical eldritch mandala rotating chime crystals
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.02);
        g.gain.setValueAtTime(0.08, now + idx * 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(g);
        g.connect(this.sfxGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(now + idx * 0.02);
        osc.stop(now + 0.30);
      });

    } else if (type === 'chaos') {
      // Scarlet Witch: Reality warping chaotic dissonance
      [392.0, 466.16, 554.37, 622.25].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.015);
        osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.26);
        g.gain.setValueAtTime(0.11, now + idx * 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + idx * 0.015);
        osc.stop(now + 0.30);
      });

    } else if (type === 'elastic') {
      // Reed Richards: Rubbery whip-snap
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
      g.gain.setValueAtTime(0.30, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);

    } else {
      // Default / Bruiser punch
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(0.13);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, now);
      filter.frequency.exponentialRampToValueAtTime(400, now + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.30, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      noise.start(now);
    }
  }

  playSpecial() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [130, 260, 520].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 2.2, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + 0.42);
      g.gain.setValueAtTime(0.24 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 0.47);
    });
  }

  playUltimate() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Room-shaking sub-bass impact drop (95Hz -> 32Hz)
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 1.1);
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.2);

    // Multiversal Harmonic Ascending Fanfare
    [110, 164.81, 220, 329.63, 440, 659.25].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.5);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.4, now + 1.2);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      g.gain.setValueAtTime(0.16 / (i * 0.5 + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 1.3);
    });
  }

  playDoomBeam() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Dual-Carrier FM Synthesis with 60Hz Electrical Hum
    const carrier = this.ctx.createOscillator();
    const modulator = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(110, now);
    carrier.frequency.exponentialRampToValueAtTime(45, now + 0.45);

    modulator.type = 'sine';
    modulator.frequency.setValueAtTime(60, now); // 60Hz power hum
    modGain.gain.setValueAtTime(95, now);
    modulator.connect(modGain);
    modGain.connect(carrier.frequency);

    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    carrier.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) g.connect(this.reverbSend);

    carrier.start(now);
    modulator.start(now);
    carrier.stop(now + 0.50);
    modulator.stop(now + 0.50);
  }

  playDoomLaugh() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [65.41, 98.0, 130.81].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 1.15);
    });
  }

  playExplosion(type = 'normal') {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const isColossal = type === 'colossal' || type === 'heavy';

    // Sub-bass transient drop
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isColossal ? 85 : 120, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + (isColossal ? 0.65 : 0.35));
    sg.gain.setValueAtTime(isColossal ? 0.48 : 0.35, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (isColossal ? 0.70 : 0.38));
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + (isColossal ? 0.72 : 0.40));

    // Shaped noise blast
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(isColossal ? 0.65 : 0.40);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.exponentialRampToValueAtTime(45, now + (isColossal ? 0.60 : 0.38));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isColossal ? 0.45 : 0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isColossal ? 0.62 : 0.39));
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    if (this.reverbSend) g.connect(this.reverbSend);
    noise.start(now);
  }

  playWebSwing() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.24);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    filter.Q.setValueAtTime(5.0, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playFlightWhoosh() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.22);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playCapeThrow() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.28);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(1850, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.30, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  playStaggerBreak() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [55, 82.41, 110].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 1.4, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, now + 0.7);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 0.78);
    });
  }

  playHealFlask() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      g.gain.setValueAtTime(0.14, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38 + i * 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now + i * 0.05);
      osc.stop(now + 0.42 + i * 0.05);
    });
  }

  playPhaseTransition() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    [73.42, 110, 146.83, 220].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(now);
      osc.stop(now + 1.3);
    });
  }

  playCinematicIntroSting() {
    if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;

    // 1. Cinematic Trailer Sub-Bass "Braam" (38Hz -> 32Hz heavy impact)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(42, now);
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 2.8);

    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(140, now);
    subFilter.frequency.exponentialRampToValueAtTime(65, now + 3.0);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.28, now + 0.12);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 3.6);

    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(this.masterGain);
    if (this.reverbSend) subGain.connect(this.reverbSend);
    subOsc.start(now);
    subOsc.stop(now + 3.7);

    // 2. Ominous Multiversal Brass Fifth (Doctor Doom Theme Chord)
    [55.0, 82.41, 110.0, 164.81].forEach((f, i) => {
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      const bFilt = this.ctx.createBiquadFilter();
      bOsc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      bOsc.frequency.setValueAtTime(f, now);
      bOsc.frequency.linearRampToValueAtTime(f * 0.99, now + 3.5);

      bFilt.type = 'lowpass';
      bFilt.frequency.setValueAtTime(220, now);
      bFilt.frequency.linearRampToValueAtTime(680, now + 0.6);
      bFilt.frequency.exponentialRampToValueAtTime(120, now + 3.4);

      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.10 / (i + 1), now + 0.35);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 3.5);

      bOsc.connect(bFilt);
      bFilt.connect(bGain);
      bGain.connect(this.masterGain);
      if (this.reverbSend) bGain.connect(this.reverbSend);
      bOsc.start(now);
      bOsc.stop(now + 3.6);
    });

    // 3. Shimmer Riser & Emerald Energy Crackle
    const noiseBuf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 2.8), this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.Q.value = 4.0;
    nFilter.frequency.setValueAtTime(320, now);
    nFilter.frequency.exponentialRampToValueAtTime(2400, now + 2.2);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.08, now + 1.2);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);

    noiseSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.masterGain);
    noiseSrc.start(now);
    noiseSrc.stop(now + 2.85);
  }

  // Backward compatibility alias for the old BGM routine
  startHeroicScoreBGM() {
    this.startAdaptiveMusicScheduler();
  }
}

window.soundSystem = new SoundSystem();

// Auto-hook into DoomsdayGame loop so music adapts in real-time
if (typeof DoomsdayGame !== 'undefined') {
  const _origUpdate = DoomsdayGame.prototype.update;
  DoomsdayGame.prototype.update = function (dt) {
    _origUpdate.call(this, dt);
    if (window.soundSystem && typeof window.soundSystem.update === 'function') {
      window.soundSystem.update(dt, this);
    }
  };
}
