/**
 * game.js — Main Game Loop, State Machine, Input Handling, & LocalStorage Save System
 */
(function (global) {
  'use strict';

  const SAVE_KEY = 'ghost_maze_save_v1';

  const {
    Audio,
    Collision,
    TILE,
    Maze,
    GhostVision,
    Player,
    spawnGhostsForPhase,
    PHASES,
    getPhaseConfig,
    UIManager
  } = global.GhostMaze;

  class GhostMazeGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.audio = Audio;

      this.state = 'MAIN_MENU';
      this.save = this.loadSave();
      this.currentPhaseNum = this.save.unlockedPhase || 1;
      this.currentPhaseConfig = getPhaseConfig(this.currentPhaseNum);

      this.maze = null;
      this.player = new Player();
      this.vision = new GhostVision();
      this.ghosts = [];

      this.timeLeft = 90;
      this.elapsedTime = 0;
      this.score = 0;
      this.inventory = {
        keys: 0,
        relics: 0,
        seals: 0,
        generators: 0,
        switches: 0,
        artifacts: 0,
        coins: 0
      };

      this.keysDown = new Set();
      this.touchDirs = { up: false, down: false, left: false, right: false };
      this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

      this.camX = 0;
      this.camY = 0;
      this.shakeTimer = 0;
      this.fogParticles = this.createFogParticles(48);
      this.lastFrameTime = 0;
      this.rafId = null;

      this.ui = new UIManager(this);
      this.applySettingsToAudio();
      this.bindInputs();
      this.resizeCanvas();
      window.addEventListener('resize', () => this.resizeCanvas());

      this.setState('MAIN_MENU');
      this.startLoop();
    }

    defaultSave() {
      return {
        unlockedPhase: 1,
        phases: {},
        artifactsTotal: 0,
        settings: {
          muted: false,
          masterVol: 0.75,
          musicVol: 0.55,
          sfxVol: 0.85,
          showTouch: false
        }
      };
    }

    loadSave() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return this.defaultSave();
        const parsed = JSON.parse(raw);
        return {
          ...this.defaultSave(),
          ...parsed,
          settings: { ...this.defaultSave().settings, ...(parsed.settings || {}) }
        };
      } catch {
        return this.defaultSave();
      }
    }

    persistSave() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
      } catch {
        // Ignore storage quota errors
      }
    }

    resetSaveData() {
      this.save = this.defaultSave();
      this.persistSave();
      this.applySettingsToAudio();
      this.currentPhaseNum = 1;
      this.ui.renderSettings();
      this.ui.renderMainMenu();
      this.ui.showToast('Saved progress cleared.');
    }

    updateSettings(partial) {
      this.save.settings = { ...this.save.settings, ...partial };
      this.persistSave();
      this.applySettingsToAudio();
      if (this.state === 'PLAYING') {
        const touchVisible = this.save.settings.showTouch || this.isTouchDevice;
        document.getElementById('mobile-controls').classList.toggle('hidden', !touchVisible);
      }
    }

    applySettingsToAudio() {
      this.audio.setSettings(this.save.settings);
    }

    computeCampaignStats() {
      let totalBestScore = 0;
      let totalStars = 0;
      let totalBestTime = 0;
      let clearedCount = 0;
      for (const p of PHASES) {
        const rec = this.save.phases[p.phase];
        if (rec) {
          clearedCount++;
          totalBestScore += rec.bestScore || 0;
          totalStars += rec.stars || 0;
          totalBestTime += rec.bestTime || 0;
        }
      }
      return { totalBestScore, totalStars, totalBestTime, clearedCount };
    }

    createFogParticles(count) {
      return Array.from({ length: count }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 2.5,
        vx: (Math.random() - 0.5) * 0.015,
        vy: -0.005 - Math.random() * 0.012,
        a: 0.1 + Math.random() * 0.25
      }));
    }

    resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.viewW = w;
      this.viewH = h;
    }

    bindInputs() {
      window.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
          if (this.state === 'PLAYING') e.preventDefault();
        }
        this.keysDown.add(key);

        if (key === ' ' && this.state === 'PLAYING') {
          this.triggerVision();
        } else if ((key === 'escape' || key === 'p') && (this.state === 'PLAYING' || this.state === 'PAUSED')) {
          this.togglePause();
        } else if (key === 'enter' && this.state === 'PHASE_INTRO') {
          this.beginPlayingPhase();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keysDown.delete(e.key.toLowerCase());
      });

      window.addEventListener('blur', () => {
        this.keysDown.clear();
        Object.keys(this.touchDirs).forEach((k) => { this.touchDirs[k] = false; });
      });
    }

    setState(newState) {
      this.state = newState;
      this.ui.showScreen(newState);
      if (newState !== 'PLAYING') {
        this.ui.setDangerVignette(0);
        this.audio.updateGhostProximity(0);
      }
    }

    startNewOrCurrent() {
      this.audio.init();
      this.loadPhaseIntro(1);
    }

    continueGame() {
      this.audio.init();
      this.loadPhaseIntro(this.save.unlockedPhase || 1);
    }

    loadPhaseIntro(phaseNum) {
      this.audio.init();
      this.currentPhaseNum = phaseNum;
      this.currentPhaseConfig = getPhaseConfig(phaseNum);
      this.setState('PHASE_INTRO');
    }

    beginPlayingPhase() {
      this.audio.init();
      const cfg = this.currentPhaseConfig;
      this.maze = new Maze(cfg);
      this.player.spawn(this.maze.start.col, this.maze.start.row, this.maze.tileSize);
      this.vision.configure(cfg);
      this.ghosts = spawnGhostsForPhase(this.maze, cfg);

      this.timeLeft = cfg.timeLimit;
      this.elapsedTime = 0;
      this.score = 0;
      this.inventory = {
        keys: 0,
        relics: 0,
        seals: 0,
        generators: 0,
        switches: 0,
        artifacts: 0,
        coins: 0
      };
      this.shakeTimer = 0;

      // Center camera immediately
      this.camX = this.player.x - this.viewW / 2;
      this.camY = this.player.y - this.viewH / 2;

      this.setState('PLAYING');
      this.syncHUD();

      if (cfg.phase === 1) {
        this.ui.showToast('Press SPACE (or click VISION) to reveal the dark corridor!', 4000);
      } else {
        this.ui.showToast(`Phase ${cfg.phase}: ${cfg.title}`, 2400);
      }
    }

    restartCurrentPhase() {
      this.beginPlayingPhase();
    }

    advanceToNextPhase() {
      if (this.currentPhaseNum < PHASES.length) {
        this.loadPhaseIntro(this.currentPhaseNum + 1);
      } else {
        this.setState('FINAL_VICTORY');
      }
    }

    togglePause() {
      if (this.state === 'PLAYING') {
        this.setState('PAUSED');
      } else if (this.state === 'PAUSED') {
        this.setState('PLAYING');
      }
    }

    resumeGame() {
      if (this.state === 'PAUSED') {
        this.setState('PLAYING');
      }
    }

    toggleMute() {
      this.audio.init();
      const muted = this.audio.toggleMute();
      this.updateSettings({ muted });
      this.syncHUD();
    }

    triggerVision() {
      if (this.state !== 'PLAYING') return;
      this.audio.init();
      if (this.vision.activate()) {
        this.audio.playVisionActivate();
        this.ui.triggerVisionPulseFX();
      }
    }

    getInputVector() {
      let x = 0;
      let y = 0;
      if (this.keysDown.has('w') || this.keysDown.has('arrowup') || this.touchDirs.up) y -= 1;
      if (this.keysDown.has('s') || this.keysDown.has('arrowdown') || this.touchDirs.down) y += 1;
      if (this.keysDown.has('a') || this.keysDown.has('arrowleft') || this.touchDirs.left) x -= 1;
      if (this.keysDown.has('d') || this.keysDown.has('arrowright') || this.touchDirs.right) x += 1;
      return { x, y };
    }

    arePhaseObjectivesComplete() {
      const cfg = this.currentPhaseConfig;
      if (this.inventory.keys < (cfg.keys || 0)) return false;
      if (this.inventory.relics < (cfg.relics || 0)) return false;
      if (this.inventory.seals < (cfg.seals || 0)) return false;
      if (this.inventory.generators < (cfg.generators || 0)) return false;
      if (this.inventory.switches < (cfg.bossSwitches || 0)) return false;
      return true;
    }

    buildObjectivesChecklist() {
      const cfg = this.currentPhaseConfig;
      const list = [];
      if (cfg.keys) {
        const lbl = cfg.keyLabel || 'Key';
        list.push({ text: `${lbl}s (${this.inventory.keys}/${cfg.keys})`, done: this.inventory.keys >= cfg.keys });
      }
      if (cfg.relics) {
        const lbl = cfg.relicLabel || 'Relic';
        list.push({ text: `${lbl}s (${this.inventory.relics}/${cfg.relics})`, done: this.inventory.relics >= cfg.relics });
      }
      if (cfg.seals) {
        list.push({ text: `Seals (${this.inventory.seals}/${cfg.seals})`, done: this.inventory.seals >= cfg.seals });
      }
      if (cfg.generators) {
        list.push({ text: `Generators (${this.inventory.generators}/${cfg.generators})`, done: this.inventory.generators >= cfg.generators });
      }
      if (cfg.bossSwitches) {
        list.push({ text: `Soul Switches (${this.inventory.switches}/${cfg.bossSwitches})`, done: this.inventory.switches >= cfg.bossSwitches });
      }
      list.push({ text: 'Reach the Exit', done: false });
      return list;
    }

    syncHUD() {
      this.ui.updateHUD({
        cfg: this.currentPhaseConfig,
        player: this.player,
        vision: this.vision,
        timeLeft: this.timeLeft,
        score: this.score,
        objectives: this.buildObjectivesChecklist(),
        inventory: this.inventory
      });
    }

    startLoop() {
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        this.update(dt, now);
        this.render(now / 1000);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    update(dt, nowMs) {
      // Update background fog particles in all states
      for (const p of this.fogParticles) {
        p.x = (p.x + p.vx * dt + 1) % 1;
        p.y = (p.y + p.vy * dt + 1) % 1;
      }

      if (this.state !== 'PLAYING') return;

      const cfg = this.currentPhaseConfig;
      this.elapsedTime += dt;
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.triggerGameOver('time');
        return;
      }

      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

      this.vision.update(dt, !!cfg.brokenLights);
      this.maze.update(dt);

      const inputVec = this.getInputVector();
      this.player.update(dt, inputVec, this.maze);
      if (this.player.isMoving) {
        this.audio.playFootstep(nowMs);
      }

      // Smooth camera follow
      const targetCamX = this.player.x - this.viewW / 2;
      const targetCamY = this.player.y - this.viewH / 2;
      this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8);
      this.camY += (targetCamY - this.camY) * Math.min(1, dt * 8);

      // Update ghosts and check proximity
      let minGhostDist = Infinity;
      for (const g of this.ghosts) {
        g.update(dt, this.maze, this.player, this.vision.strength);
        const d = Math.hypot(g.x - this.player.x, g.y - this.player.y);
        if (d < minGhostDist) minGhostDist = d;

        if (Collision.circlesOverlap(this.player.x, this.player.y, this.player.radius * 0.88, g.x, g.y, g.radius * 0.82)) {
          if (!this.player.isInSafeZone(this.maze)) {
            this.damagePlayer(g.damage);
            if (this.state !== 'PLAYING') return;
          }
        }
      }

      const proximity01 = Math.max(0, Math.min(1, 1 - minGhostDist / 260));
      this.audio.updateGhostProximity(proximity01);
      this.ui.setDangerVignette(Math.max(proximity01 * 0.7, this.player.health <= 35 ? 0.55 : 0));

      // Moving hazards collision
      for (const hz of this.maze.movingHazards) {
        if (Collision.circlesOverlap(this.player.x, this.player.y, this.player.radius * 0.85, hz.x, hz.y, hz.radius)) {
          this.damagePlayer(30);
          if (this.state !== 'PLAYING') return;
        }
      }

      // Tile interactions (Traps, Bridges, Portals, Fake Exits, Real Exit)
      const tile = Collision.worldToTile(this.player.x, this.player.y, this.maze.tileSize);
      const tileVal = this.maze.grid[tile.row]?.[tile.col];

      if (tileVal === TILE.TRAP && this.maze.trapState === 'active') {
        this.damagePlayer(25);
        if (this.state !== 'PLAYING') return;
      }

      if (tileVal === TILE.BRIDGE && !this.maze.bridgeActive) {
        this.damagePlayer(25);
        if (this.state !== 'PLAYING') return;
        this.player.x = this.player.lastSafePos.x;
        this.player.y = this.player.lastSafePos.y;
        this.ui.showToast('The phantom bridge vanished beneath you!');
      }

      if ((tileVal === TILE.PORTAL_A || tileVal === TILE.PORTAL_B) && this.player.portalCooldown <= 0) {
        const portal = this.maze.portals.find((p) => p.col === tile.col && p.row === tile.row);
        if (portal) {
          const dest = Collision.tileToWorld(portal.target.col, portal.target.row, this.maze.tileSize);
          this.player.x = dest.x;
          this.player.y = dest.y;
          this.player.portalCooldown = 1.6;
          this.audio.playVisionActivate();
          this.ui.showToast('Warped through dimensional corridor!');
        }
      }

      if (tileVal === TILE.FAKE_EXIT) {
        this.maze.grid[tile.row][tile.col] = TILE.FLOOR;
        this.damagePlayer(20);
        this.ui.showToast('A mirage exit! Keep searching for the true exit.');
        if (this.state !== 'PLAYING') return;
      }

      // Collectibles
      for (const item of this.maze.items) {
        if (item.collected) continue;
        if (Collision.circlesOverlap(this.player.x, this.player.y, this.player.radius + 8, item.x, item.y, 10)) {
          this.collectItem(item);
        }
      }

      // Unlock locked doors automatically once all required keys/objectives are collected
      if (this.arePhaseObjectivesComplete() && this.maze.unlockedDoors.size === 0 && cfg.lockedDoor) {
        this.maze.unlockAllDoors();
        this.audio.playDoorUnlock();
        this.ui.showToast('All objectives met! The exit door has unlocked!');
      }

      // Real exit check
      if (tileVal === TILE.EXIT) {
        if (this.arePhaseObjectivesComplete()) {
          this.completePhase();
          return;
        } else {
          this.ui.showToast('Complete all objectives before escaping!', 1400);
        }
      }

      this.syncHUD();
    }

    collectItem(item) {
      item.collected = true;
      this.audio.playPickup(item.type);

      if (item.type === 'key') {
        this.inventory.keys++;
        this.score += 100;
        this.ui.showToast(`Collected ${item.label} (+100)`);
      } else if (item.type === 'relic') {
        this.inventory.relics++;
        this.score += 200;
        this.ui.showToast(`Collected ${item.label} (+200)`);
      } else if (item.type === 'seal') {
        this.inventory.seals++;
        this.score += 200;
        this.ui.showToast(`Seal Broken (${this.inventory.seals}/${this.currentPhaseConfig.seals}) (+200)`);
      } else if (item.type === 'generator') {
        this.inventory.generators++;
        this.score += 200;
        this.ui.showToast(`Generator Activated (${this.inventory.generators}/${this.currentPhaseConfig.generators}) (+200)`);
      } else if (item.type === 'switch') {
        this.inventory.switches++;
        this.score += 200;
        this.ghosts.forEach((g) => g.weaken());
        this.ui.showToast('Soul Switch triggered! Ghost King weakened & stunned!');
      } else if (item.type === 'artifact') {
        this.inventory.artifacts++;
        this.save.artifactsTotal = (this.save.artifactsTotal || 0) + 1;
        this.score += 200;
        this.ui.showToast('Hidden Artifact recovered! (+200)');
      } else if (item.type === 'crystal') {
        this.vision.addEnergy(40);
        this.score += 50;
        this.ui.showToast('Energy Crystal: +40% Ghost Vision Energy');
      } else if (item.type === 'potion') {
        this.player.heal(35);
        this.score += 50;
        this.ui.showToast('Health Potion: +35 HP');
      } else if (item.type === 'coin') {
        this.inventory.coins++;
        this.score += 50;
      }
    }

    damagePlayer(amount) {
      const hit = this.player.takeDamage(amount);
      if (!hit) return;
      this.audio.playDamage();
      this.ui.triggerDamageFlashFX();
      this.shakeTimer = 0.25;
      if (this.player.health <= 0) {
        this.triggerGameOver('caught');
      }
    }

    triggerGameOver(reason) {
      this.audio.playGameOver();
      const stats = this.computeCampaignStats();
      this.setState('GAME_OVER');
      this.ui.showGameOver(reason, this.score, stats.totalBestScore);
    }

    completePhase() {
      const cfg = this.currentPhaseConfig;
      const isFinalPhase = cfg.phase === PHASES.length;
      this.audio.playVictory(isFinalPhase);

      const baseBonus = 500;
      const noDamageBonus = this.player.tookDamageThisPhase ? 0 : 250;
      const timeLeftRounded = Math.ceil(this.timeLeft);
      const timeBonus = timeLeftRounded * 5;
      const itemScore = this.score;
      const totalPhaseScore = itemScore + baseBonus + noDamageBonus + timeBonus;

      const timeRatio = this.timeLeft / cfg.timeLimit;
      let stars = 1;
      if (!this.player.tookDamageThisPhase && timeRatio >= 0.3) stars = 3;
      else if (timeRatio >= 0.2 || !this.player.tookDamageThisPhase) stars = 2;

      const prev = this.save.phases[cfg.phase];
      const clearTime = Math.max(1, Math.round(this.elapsedTime));
      this.save.phases[cfg.phase] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        bestScore: Math.max(totalPhaseScore, prev ? prev.bestScore : 0),
        bestTime: prev ? Math.min(clearTime, prev.bestTime) : clearTime
      };
      if (cfg.phase >= this.save.unlockedPhase && cfg.phase < PHASES.length) {
        this.save.unlockedPhase = cfg.phase + 1;
      }
      this.persistSave();

      if (isFinalPhase) {
        this.setState('FINAL_VICTORY');
      } else {
        this.setState('PHASE_COMPLETED');
        this.ui.showPhaseComplete({
          phase: cfg.phase,
          title: cfg.title,
          stars,
          itemScore,
          baseBonus,
          noDamageBonus,
          timeLeft: timeLeftRounded,
          timeBonus,
          totalPhaseScore
        });
      }
    }

    render(timeSec) {
      const ctx = this.ctx;
      const w = this.viewW || window.innerWidth;
      const h = this.viewH || window.innerHeight;

      ctx.clearRect(0, 0, w, h);

      if (this.state !== 'PLAYING' && this.state !== 'PAUSED') {
        this.renderMenuBackdrop(ctx, w, h, timeSec);
        return;
      }

      if (!this.maze) return;

      // Mirror Maze subtle distortion sway (Phase 22)
      const mirrorShift = this.currentPhaseConfig.mirrorFX ? Math.sin(timeSec * 1.8) * 3 : 0;
      const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 9 : 0;
      const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 9 : 0;

      const drawCamX = this.camX + shakeX + mirrorShift;
      const drawCamY = this.camY + shakeY;

      ctx.save();
      ctx.fillStyle = '#05060a';
      ctx.fillRect(0, 0, w, h);

      ctx.translate(-drawCamX, -drawCamY);

      const exitUnlocked = this.arePhaseObjectivesComplete();
      this.maze.render(ctx, drawCamX, drawCamY, w, h, this.vision.strength, exitUnlocked, timeSec);
      this.player.render(ctx);

      for (const g of this.ghosts) {
        g.render(ctx, timeSec);
      }

      ctx.restore();

      // Atmospheric fog particles
      ctx.save();
      for (const p of this.fogParticles) {
        ctx.fillStyle = `rgba(180, 210, 255, ${p.a * 0.45})`;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Apply radial Ghost Vision darkness mask
      const playerScreenX = this.player.x - drawCamX;
      const playerScreenY = this.player.y - drawCamY;
      this.vision.renderDarknessMask(ctx, w, h, playerScreenX, playerScreenY, this.maze.tileSize, 0.965);
    }

    renderMenuBackdrop(ctx, w, h, timeSec) {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.75);
      grad.addColorStop(0, '#1a1030');
      grad.addColorStop(0.55, '#0b0b16');
      grad.addColorStop(1, '#030408');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();

      // Subtle animated maze grid revealed by sweeping Ghost Vision pulse
      const cell = 54;
      const pulsePhase = (timeSec * 0.28) % 1;
      const pulseRadius = Math.max(w, h) * 0.65 * pulsePhase;
      const cx = w / 2;
      const cy = h / 2;
      const cols = Math.ceil(w / cell) + 1;
      const rows = Math.ceil(h / cell) + 1;

      ctx.lineWidth = 1.2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = c * cell;
          const py = r * cell;
          const dist = Math.hypot(px - cx, py - cy);
          const ringDelta = Math.abs(dist - pulseRadius);
          const reveal = Math.max(0.03, Math.max(0, 1 - ringDelta / 120) * 0.24 * (1 - pulsePhase * 0.6));
          if (((c * 7 + r * 13) % 5) === 0 || ((c + r) % 4) === 0) {
            ctx.strokeStyle = `rgba(110, 231, 255, ${reveal.toFixed(3)})`;
            ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
          }
        }
      }

      // Expanding Ghost Vision sonar ring
      ctx.strokeStyle = `rgba(110, 231, 255, ${((1 - pulsePhase) * 0.22).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Drifting translucent ghosts with glowing red eyes
      for (let i = 0; i < 3; i++) {
        const gx = w * (0.16 + i * 0.34) + Math.sin(timeSec * 0.55 + i * 2.1) * 55;
        const gy = h * (0.28 + (i % 2) * 0.44) + Math.cos(timeSec * 0.75 + i * 1.7) * 32;
        const gr = 18 + i * 2;

        const gAura = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr * 2.4);
        gAura.addColorStop(0, 'rgba(168, 85, 247, 0.16)');
        gAura.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = gAura;
        ctx.beginPath();
        ctx.arc(gx, gy, gr * 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
        ctx.beginPath();
        ctx.arc(gx, gy - gr * 0.15, gr * 0.75, Math.PI, 0, false);
        ctx.lineTo(gx + gr * 0.75, gy + gr * 0.7);
        ctx.lineTo(gx - gr * 0.75, gy + gr * 0.7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.beginPath();
        ctx.arc(gx - 5, gy - 3, 2.2, 0, Math.PI * 2);
        ctx.arc(gx + 5, gy - 3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const p of this.fogParticles) {
        ctx.fillStyle = `rgba(148, 163, 184, ${p.a * 0.55})`;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.GhostMaze.instance = new GhostMazeGame();
  });
})(typeof window !== 'undefined' ? window : globalThis);
