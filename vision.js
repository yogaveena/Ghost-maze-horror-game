/**
 * vision.js — Ghost Vision System & Radial Darkness Mask
 */
(function (global) {
  'use strict';

  class GhostVision {
    constructor(config = {}) {
      this.maxEnergy = 100;
      this.energy = 100;
      this.energyCost = config.visionCost ?? 25;
      this.energyRegen = config.energyRegen ?? 6.5; // per second passive regen
      this.duration = config.visionDuration ?? 3.0;
      this.cooldownDuration = config.visionCooldown ?? 5.0;
      this.radiusTiles = config.visionRadius ?? 5.8;

      this.activeTimer = 0;
      this.cooldownTimer = 0;
      this.pulseWave = 0; // 0..1 expanding ring animation
      this.strength = 0;  // 0..1 current visibility fade factor
      this.flickerBoost = 0; // environmental broken light flash

      // Offscreen darkness mask canvas
      this.maskCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      this.maskCtx = this.maskCanvas ? this.maskCanvas.getContext('2d') : null;
    }

    configure(phaseConfig) {
      this.energy = phaseConfig.startEnergy ?? 100;
      this.energyCost = phaseConfig.visionCost ?? 25;
      this.energyRegen = phaseConfig.energyRegen ?? 6.5;
      this.duration = phaseConfig.visionDuration ?? 3.0;
      this.cooldownDuration = phaseConfig.visionCooldown ?? 5.0;
      this.radiusTiles = phaseConfig.visionRadius ?? 5.8;
      this.activeTimer = 0;
      this.cooldownTimer = 0;
      this.pulseWave = 0;
      this.strength = 0;
      this.flickerBoost = 0;
    }

    canActivate() {
      return this.cooldownTimer <= 0 && this.energy >= this.energyCost && this.activeTimer <= 0.15;
    }

    activate() {
      if (!this.canActivate()) return false;
      this.energy = Math.max(0, this.energy - this.energyCost);
      this.activeTimer = this.duration;
      this.cooldownTimer = this.cooldownDuration;
      this.pulseWave = 1.0;
      this.strength = 1.0;
      return true;
    }

    addEnergy(amount) {
      this.energy = Math.min(this.maxEnergy, this.energy + amount);
    }

    update(dt, hasBrokenLights = false) {
      if (this.activeTimer > 0) {
        this.activeTimer = Math.max(0, this.activeTimer - dt);
        const ratio = this.activeTimer / Math.max(0.01, this.duration);
        // Full clarity for first 55%, then smooth fade-out
        if (ratio > 0.45) {
          this.strength = 1.0;
        } else {
          const fadeT = ratio / 0.45;
          this.strength = fadeT * fadeT;
        }
      } else {
        this.strength = Math.max(0, this.strength - dt * 2.5);
      }

      if (this.cooldownTimer > 0) {
        this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
      }

      if (this.pulseWave > 0) {
        this.pulseWave = Math.max(0, this.pulseWave - dt * 1.45);
      }

      // Passive energy regen when vision isn't active
      if (this.activeTimer <= 0) {
        this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegen * dt);
      }

      // Phase 18 / Hospital flickering light sparks
      if (hasBrokenLights) {
        if (this.flickerBoost > 0) {
          this.flickerBoost = Math.max(0, this.flickerBoost - dt * 4.5);
        } else if (Math.random() < dt * 0.55) {
          this.flickerBoost = 0.25 + Math.random() * 0.25;
        }
      } else {
        this.flickerBoost = 0;
      }
    }

    renderDarknessMask(mainCtx, width, height, playerScreenX, playerScreenY, tileSize, ambientDarkness = 0.97) {
      if (!this.maskCanvas || !this.maskCtx) return;
      if (this.maskCanvas.width !== width || this.maskCanvas.height !== height) {
        this.maskCanvas.width = width;
        this.maskCanvas.height = height;
      }

      const mctx = this.maskCtx;
      mctx.clearRect(0, 0, width, height);

      // Fill entire screen with near-total darkness
      mctx.globalCompositeOperation = 'source-over';
      mctx.fillStyle = `rgba(3, 4, 9, ${ambientDarkness})`;
      mctx.fillRect(0, 0, width, height);

      // Cut out player's dim personal aura + Ghost Vision cone
      mctx.globalCompositeOperation = 'destination-out';

      // Tiny personal lantern glow (~1.25 tiles) so player is always faintly visible
      const baseRadius = tileSize * (1.28 + this.flickerBoost * 1.8);
      const baseGrad = mctx.createRadialGradient(
        playerScreenX, playerScreenY, tileSize * 0.15,
        playerScreenX, playerScreenY, baseRadius
      );
      baseGrad.addColorStop(0, 'rgba(0,0,0,0.92)');
      baseGrad.addColorStop(0.55, 'rgba(0,0,0,0.48)');
      baseGrad.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.fillStyle = baseGrad;
      mctx.beginPath();
      mctx.arc(playerScreenX, playerScreenY, baseRadius, 0, Math.PI * 2);
      mctx.fill();

      // Ghost Vision radial reveal
      if (this.strength > 0.01) {
        const visionRadius = tileSize * this.radiusTiles * (0.55 + 0.45 * this.strength);
        const visGrad = mctx.createRadialGradient(
          playerScreenX, playerScreenY, tileSize * 0.5,
          playerScreenX, playerScreenY, visionRadius
        );
        visGrad.addColorStop(0, `rgba(0,0,0,${0.98 * this.strength})`);
        visGrad.addColorStop(0.62, `rgba(0,0,0,${0.86 * this.strength})`);
        visGrad.addColorStop(0.88, `rgba(0,0,0,${0.42 * this.strength})`);
        visGrad.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = visGrad;
        mctx.beginPath();
        mctx.arc(playerScreenX, playerScreenY, visionRadius, 0, Math.PI * 2);
        mctx.fill();
      }

      // Composite darkness onto main canvas
      mainCtx.save();
      mainCtx.drawImage(this.maskCanvas, 0, 0);

      // Blue-white ethereal rim & expanding sonar ring when Ghost Vision is active
      if (this.strength > 0.02) {
        const visionRadius = tileSize * this.radiusTiles * (0.55 + 0.45 * this.strength);
        const tintGrad = mainCtx.createRadialGradient(
          playerScreenX, playerScreenY, tileSize * 0.4,
          playerScreenX, playerScreenY, visionRadius
        );
        tintGrad.addColorStop(0, `rgba(110, 231, 255, ${0.06 * this.strength})`);
        tintGrad.addColorStop(0.75, `rgba(56, 189, 248, ${0.12 * this.strength})`);
        tintGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        mainCtx.fillStyle = tintGrad;
        mainCtx.beginPath();
        mainCtx.arc(playerScreenX, playerScreenY, visionRadius, 0, Math.PI * 2);
        mainCtx.fill();
      }

      if (this.pulseWave > 0.01) {
        const maxR = tileSize * this.radiusTiles * 1.15;
        const r = maxR * (1 - this.pulseWave);
        mainCtx.strokeStyle = `rgba(147, 239, 255, ${this.pulseWave * 0.85})`;
        mainCtx.lineWidth = 3;
        mainCtx.beginPath();
        mainCtx.arc(playerScreenX, playerScreenY, r, 0, Math.PI * 2);
        mainCtx.stroke();
      }

      mainCtx.restore();
    }
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.GhostVision = GhostVision;
})(typeof window !== 'undefined' ? window : globalThis);
