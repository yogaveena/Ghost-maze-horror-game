/**
 * ui.js — Screen Management, HUD Updates, Level Select Grid, and Settings UI
 */
(function (global) {
  'use strict';

  const { LEVELS, getLevelMeta, getPhasesForLevel } = global.GhostMaze;

  class UIManager {
    constructor(game) {
      this.game = game;
      this.selectedLevelTab = 1;
      this.settingsReturnState = 'MAIN_MENU';
      this.toastTimer = null;
      this.bindEvents();
    }

    $(id) {
      return document.getElementById(id);
    }

    formatTime(seconds) {
      const s = Math.max(0, Math.ceil(seconds));
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }

    bindEvents() {
      this.$('btn-play').addEventListener('click', () => this.game.startNewOrCurrent());
      this.$('btn-continue').addEventListener('click', () => this.game.continueGame());
      this.$('btn-level-select').addEventListener('click', () => this.game.setState('LEVEL_SELECT'));
      this.$('btn-how-to-play').addEventListener('click', () => this.game.setState('HOW_TO_PLAY'));
      this.$('btn-settings-menu').addEventListener('click', () => {
        this.settingsReturnState = 'MAIN_MENU';
        this.game.setState('SETTINGS');
      });

      this.$('btn-back-from-levels').addEventListener('click', () => this.game.setState('MAIN_MENU'));
      this.$('btn-back-from-help').addEventListener('click', () => this.game.setState('MAIN_MENU'));
      this.$('btn-back-from-settings').addEventListener('click', () => this.game.setState(this.settingsReturnState));

      this.$('btn-start-phase').addEventListener('click', () => this.game.beginPlayingPhase());
      this.$('btn-intro-back').addEventListener('click', () => this.game.setState('LEVEL_SELECT'));

      this.$('btn-vision-hud').addEventListener('click', () => this.game.triggerVision());
      this.$('btn-vision-mobile').addEventListener('click', () => this.game.triggerVision());
      this.$('btn-pause-hud').addEventListener('click', () => this.game.togglePause());
      this.$('btn-mute-hud').addEventListener('click', () => this.game.toggleMute());

      this.$('btn-resume').addEventListener('click', () => this.game.resumeGame());
      this.$('btn-restart-pause').addEventListener('click', () => this.game.restartCurrentPhase());
      this.$('btn-settings-pause').addEventListener('click', () => {
        this.settingsReturnState = 'PAUSED';
        this.game.setState('SETTINGS');
      });
      this.$('btn-menu-pause').addEventListener('click', () => this.game.setState('MAIN_MENU'));

      this.$('btn-retry').addEventListener('click', () => this.game.restartCurrentPhase());
      this.$('btn-gameover-menu').addEventListener('click', () => this.game.setState('MAIN_MENU'));

      this.$('btn-next-phase').addEventListener('click', () => this.game.advanceToNextPhase());
      this.$('btn-replay-phase').addEventListener('click', () => this.game.restartCurrentPhase());
      this.$('btn-complete-menu').addEventListener('click', () => this.game.setState('LEVEL_SELECT'));

      this.$('btn-final-levels').addEventListener('click', () => this.game.setState('LEVEL_SELECT'));
      this.$('btn-final-menu').addEventListener('click', () => this.game.setState('MAIN_MENU'));

      // Settings inputs
      this.$('opt-mute').addEventListener('change', (e) => {
        this.game.updateSettings({ muted: e.target.checked });
      });
      this.$('opt-master-vol').addEventListener('input', (e) => {
        this.game.updateSettings({ masterVol: Number(e.target.value) / 100 });
      });
      this.$('opt-music-vol').addEventListener('input', (e) => {
        this.game.updateSettings({ musicVol: Number(e.target.value) / 100 });
      });
      this.$('opt-sfx-vol').addEventListener('input', (e) => {
        this.game.updateSettings({ sfxVol: Number(e.target.value) / 100 });
      });
      this.$('opt-touch-controls').addEventListener('change', (e) => {
        this.game.updateSettings({ showTouch: e.target.checked });
      });
      this.$('btn-reset-save').addEventListener('click', () => {
        if (confirm('Reset all unlocked phases, stars, and best scores?')) {
          this.game.resetSaveData();
        }
      });

      // Mobile D-pad touch & mouse bindings
      document.querySelectorAll('.dpad-btn[data-dir]').forEach((btn) => {
        const dir = btn.dataset.dir;
        const setDir = (val) => {
          this.game.touchDirs[dir] = val;
        };
        btn.addEventListener('touchstart', (e) => { e.preventDefault(); setDir(true); }, { passive: false });
        btn.addEventListener('touchend', (e) => { e.preventDefault(); setDir(false); }, { passive: false });
        btn.addEventListener('touchcancel', () => setDir(false));
        btn.addEventListener('mousedown', () => setDir(true));
        btn.addEventListener('mouseup', () => setDir(false));
        btn.addEventListener('mouseleave', () => setDir(false));
      });
    }

    showScreen(state) {
      const screens = [
        'screen-main-menu',
        'screen-level-select',
        'screen-how-to-play',
        'screen-settings',
        'screen-phase-intro',
        'screen-pause',
        'screen-game-over',
        'screen-phase-complete',
        'screen-final-victory'
      ];
      screens.forEach((id) => this.$(id).classList.add('hidden'));

      this.$('hud').classList.toggle('hidden', state !== 'PLAYING');
      const touchVisible = state === 'PLAYING' && (this.game.save.settings.showTouch || this.game.isTouchDevice);
      this.$('mobile-controls').classList.toggle('hidden', !touchVisible);

      if (state === 'MAIN_MENU') {
        this.renderMainMenu();
        this.$('screen-main-menu').classList.remove('hidden');
      } else if (state === 'LEVEL_SELECT') {
        this.renderLevelSelect();
        this.$('screen-level-select').classList.remove('hidden');
      } else if (state === 'HOW_TO_PLAY') {
        this.$('screen-how-to-play').classList.remove('hidden');
      } else if (state === 'SETTINGS') {
        this.renderSettings();
        this.$('screen-settings').classList.remove('hidden');
      } else if (state === 'PHASE_INTRO') {
        this.renderPhaseIntro();
        this.$('screen-phase-intro').classList.remove('hidden');
      } else if (state === 'PAUSED') {
        const cfg = this.game.currentPhaseConfig;
        this.$('pause-phase-label').textContent = `Level ${cfg.level} • Phase ${cfg.phase}: ${cfg.title}`;
        this.$('screen-pause').classList.remove('hidden');
      } else if (state === 'GAME_OVER') {
        this.$('screen-game-over').classList.remove('hidden');
      } else if (state === 'PHASE_COMPLETED') {
        this.$('screen-phase-complete').classList.remove('hidden');
      } else if (state === 'FINAL_VICTORY') {
        this.renderFinalVictory();
        this.$('screen-final-victory').classList.remove('hidden');
      }
    }

    renderMainMenu() {
      const save = this.game.save;
      const stats = this.game.computeCampaignStats();
      this.$('menu-best-score').textContent = stats.totalBestScore.toLocaleString();
      this.$('menu-phases-cleared').textContent = stats.clearedCount;
      this.$('menu-total-stars').textContent = stats.totalStars;

      const contBtn = this.$('btn-continue');
      if (save.unlockedPhase > 1) {
        contBtn.classList.remove('hidden');
        this.$('continue-label').textContent = `Phase ${save.unlockedPhase}`;
      } else {
        contBtn.classList.add('hidden');
      }
    }

    renderSettings() {
      const s = this.game.save.settings;
      this.$('opt-mute').checked = !!s.muted;
      this.$('opt-master-vol').value = Math.round((s.masterVol ?? 0.75) * 100);
      this.$('opt-music-vol').value = Math.round((s.musicVol ?? 0.55) * 100);
      this.$('opt-sfx-vol').value = Math.round((s.sfxVol ?? 0.85) * 100);
      this.$('opt-touch-controls').checked = !!s.showTouch;
    }

    renderLevelSelect() {
      const tabsEl = this.$('level-tabs');
      tabsEl.innerHTML = '';
      const unlockedPhase = this.game.save.unlockedPhase;

      LEVELS.forEach((lvl) => {
        const phases = getPhasesForLevel(lvl.level);
        const firstPhase = phases[0].phase;
        const locked = firstPhase > unlockedPhase;

        const btn = document.createElement('button');
        btn.className = 'level-tab' + (this.selectedLevelTab === lvl.level ? ' active' : '') + (locked ? ' locked' : '');
        btn.textContent = `Lv.${lvl.level}`;
        btn.addEventListener('click', () => {
          this.selectedLevelTab = lvl.level;
          this.renderLevelSelect();
        });
        tabsEl.appendChild(btn);
      });

      const lvlMeta = getLevelMeta(this.selectedLevelTab);
      this.$('level-info-bar').innerHTML = `
        <div>
          <strong>LEVEL ${lvlMeta.level}: ${lvlMeta.title}</strong>
          <div style="font-size:12px;color:#94a3b8;margin-top:2px;">${lvlMeta.environment} — ${lvlMeta.objectiveSummary}</div>
        </div>
      `;

      const grid = this.$('phases-grid');
      grid.innerHTML = '';
      const phases = getPhasesForLevel(this.selectedLevelTab);

      phases.forEach((p) => {
        const record = this.game.save.phases[p.phase];
        const unlocked = p.phase <= unlockedPhase;
        const stars = record ? record.stars : 0;

        const card = document.createElement('div');
        card.className = 'phase-card' + (unlocked ? '' : ' locked');
        card.innerHTML = `
          <div class="phase-card-top">
            <span>PHASE ${p.phase}</span>
            <span>${unlocked ? (record ? 'CLEARED' : 'OPEN') : '🔒 LOCKED'}</span>
          </div>
          <div class="phase-card-title">${p.title}</div>
          <div class="phase-card-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
          <div class="phase-card-meta">Best: ${record ? record.bestScore : 0} • ${p.threatsLabel}</div>
        `;
        if (unlocked) {
          card.addEventListener('click', () => {
            this.game.loadPhaseIntro(p.phase);
          });
        }
        grid.appendChild(card);
      });
    }

    renderPhaseIntro() {
      const cfg = this.game.currentPhaseConfig;
      const lvl = getLevelMeta(cfg.level);
      this.$('intro-level-tag').textContent = `LEVEL ${lvl.level} — ${lvl.title}`;
      this.$('intro-phase-title').textContent = `Phase ${cfg.phase}: ${cfg.title}`;
      this.$('intro-env').textContent = `Environment: ${lvl.environment}`;
      this.$('intro-desc').textContent = cfg.description;
      this.$('intro-vision').textContent = `${cfg.visionDuration.toFixed(1)}s`;
      this.$('intro-cooldown').textContent = `${cfg.visionCooldown.toFixed(1)}s`;
      this.$('intro-time').textContent = `${cfg.timeLimit}s`;
      this.$('intro-threats').textContent = cfg.threatsLabel;
    }

    updateHUD(state) {
      const { cfg, player, vision, timeLeft, score, objectives, inventory } = state;
      this.$('hud-level').textContent = cfg.level;
      this.$('hud-phase').textContent = cfg.phase;
      this.$('hud-phase-name').textContent = cfg.title;

      const hpPct = Math.max(0, Math.min(100, (player.health / player.maxHealth) * 100));
      this.$('hud-health-bar').style.width = `${hpPct}%`;
      this.$('hud-health-text').textContent = `${Math.ceil(player.health)}/${player.maxHealth}`;

      this.$('hud-timer').textContent = this.formatTime(timeLeft);
      this.$('hud-timer-box').classList.toggle('urgent', timeLeft <= 15);
      this.$('hud-score').textContent = score.toLocaleString();

      const enPct = Math.max(0, Math.min(100, vision.energy));
      this.$('hud-energy-bar').style.width = `${enPct}%`;
      this.$('hud-energy-text').textContent = `${Math.round(enPct)}%`;

      const cdEl = this.$('hud-cooldown-text');
      const vBtn = this.$('btn-vision-hud');
      if (vision.activeTimer > 0) {
        cdEl.textContent = `ACTIVE ${vision.activeTimer.toFixed(1)}s`;
        cdEl.className = 'hud-mini-val ready';
        vBtn.disabled = true;
      } else if (vision.cooldownTimer > 0) {
        cdEl.textContent = `${vision.cooldownTimer.toFixed(1)}s`;
        cdEl.className = 'hud-mini-val';
        vBtn.disabled = true;
      } else if (vision.energy < vision.energyCost) {
        cdEl.textContent = 'LOW ENERGY';
        cdEl.className = 'hud-mini-val';
        vBtn.disabled = true;
      } else {
        cdEl.textContent = 'READY';
        cdEl.className = 'hud-mini-val ready';
        vBtn.disabled = false;
      }

      this.$('hud-keys').textContent = inventory.keys;
      this.$('hud-artifacts').textContent = inventory.artifacts;
      this.$('hud-coins').textContent = inventory.coins;

      const objList = this.$('hud-obj-list');
      objList.innerHTML = '';
      objectives.forEach((o) => {
        const li = document.createElement('li');
        li.className = o.done ? 'done' : '';
        li.textContent = `${o.done ? '✓' : '○'} ${o.text}`;
        objList.appendChild(li);
      });

      this.$('btn-mute-hud').textContent = this.game.audio.muted ? '🔇' : '🔊';
    }

    showGameOver(reason, phaseScore, totalScore) {
      this.$('gameover-title').textContent = reason === 'time' ? 'TIME EXPIRED' : 'YOU HAVE BEEN CAUGHT';
      this.$('gameover-reason').textContent =
        reason === 'time'
          ? 'The maze sealed itself forever as the clock struck zero.'
          : 'A spectral horror claimed your soul in the dark.';
      this.$('gameover-score').textContent = phaseScore.toLocaleString();
      this.$('gameover-total-score').textContent = totalScore.toLocaleString();
      this.showScreen('GAME_OVER');
    }

    showPhaseComplete(summary) {
      this.$('complete-stars').textContent = '★'.repeat(summary.stars) + '☆'.repeat(3 - summary.stars);
      this.$('complete-phase-name').textContent = `Phase ${summary.phase}: ${summary.title}`;
      this.$('complete-breakdown').innerHTML = `
        <div class="breakdown-row"><span>Collectibles & Exploration</span><strong>+${summary.itemScore}</strong></div>
        <div class="breakdown-row"><span>Phase Completion Bonus</span><strong>+${summary.baseBonus}</strong></div>
        <div class="breakdown-row"><span>No-Damage Survival Bonus</span><strong>+${summary.noDamageBonus}</strong></div>
        <div class="breakdown-row"><span>Time Remaining (${summary.timeLeft}s)</span><strong>+${summary.timeBonus}</strong></div>
        <div class="breakdown-row total"><span>Total Phase Score</span><strong>${summary.totalPhaseScore.toLocaleString()}</strong></div>
      `;
      this.showScreen('PHASE_COMPLETED');
    }

    renderFinalVictory() {
      const stats = this.game.computeCampaignStats();
      this.$('final-total-score').textContent = stats.totalBestScore.toLocaleString();
      this.$('final-total-time').textContent = this.formatTime(stats.totalBestTime);
      this.$('final-artifacts').textContent = this.game.save.artifactsTotal;
      this.$('final-stars').textContent = `${stats.totalStars} / 90 ★`;

      const rank =
        stats.totalStars >= 80 ? 'GRANDMASTER OF THE GHOST MAZE' :
        stats.totalStars >= 60 ? 'PHANTOM SURVIVOR ELITE' :
        'ESCAPED THE NIGHTMARE';
      this.$('final-rank').textContent = rank;
    }

    triggerVisionPulseFX() {
      const ring = this.$('vision-pulse-ring');
      ring.classList.remove('pulse-active');
      void ring.offsetWidth; // reflow
      ring.classList.add('pulse-active');
    }

    triggerDamageFlashFX() {
      const flash = this.$('damage-flash');
      flash.classList.add('active');
      setTimeout(() => flash.classList.remove('active'), 180);
    }

    setDangerVignette(intensity) {
      const v = this.$('danger-vignette');
      const alpha = Math.min(0.65, intensity * 0.6);
      v.style.boxShadow = `inset 0 0 120px rgba(220, 38, 38, ${alpha.toFixed(2)})`;
    }

    showToast(msg, durationMs = 2600) {
      const el = this.$('hud-toast');
      el.textContent = msg;
      el.classList.remove('hidden');
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        el.classList.add('hidden');
      }, durationMs);
    }
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.UIManager = UIManager;
})(typeof window !== 'undefined' ? window : globalThis);
