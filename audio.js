/**
 * audio.js — Synthesized Web Audio API Horror Sound Engine
 * Generates dark ambient drone, ghost proximity whispers, footsteps, and game SFX
 * without relying on external audio files.
 */
(function (global) {
  'use strict';

  class HorrorAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.ambienceNodes = null;
      this.muted = false;
      this.masterVol = 0.75;
      this.musicVol = 0.55;
      this.sfxVol = 0.85;
      this.lastStepTime = 0;
      this.lastWhisperTime = 0;
      this.proximityLevel = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.startAmbience();
    }

    applyVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const m = this.muted ? 0 : this.masterVol;
      this.masterGain.gain.setTargetAtTime(m, now, 0.04);
      this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.04);
      this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.04);
    }

    setSettings({ muted, masterVol, musicVol, sfxVol }) {
      if (typeof muted === 'boolean') this.muted = muted;
      if (typeof masterVol === 'number') this.masterVol = masterVol;
      if (typeof musicVol === 'number') this.musicVol = musicVol;
      if (typeof sfxVol === 'number') this.sfxVol = sfxVol;
      this.applyVolumes();
    }

    toggleMute() {
      this.muted = !this.muted;
      this.applyVolumes();
      return this.muted;
    }

    startAmbience() {
      if (!this.ctx || this.ambienceNodes) return;
      const ctx = this.ctx;

      // Two detuned sub-bass oscillators for dark tension
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const droneGain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.value = 46;
      osc2.type = 'triangle';
      osc2.frequency.value = 47.4;

      filter.type = 'lowpass';
      filter.frequency.value = 140;
      filter.Q.value = 3.2;

      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 55;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      droneGain.gain.value = 0.18;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(droneGain);
      droneGain.connect(this.musicGain);

      // Filtered wind / breath noise
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 320;
      windFilter.Q.value = 1.6;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.045;

      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.musicGain);

      osc1.start();
      osc2.start();
      lfo.start();
      noise.start();

      this.ambienceNodes = { osc1, osc2, lfo, noise, droneGain, windGain, filter };
    }

    updateGhostProximity(proximity01) {
      this.proximityLevel = proximity01;
      if (!this.ctx || !this.ambienceNodes || this.muted) return;
      const now = this.ctx.currentTime;
      // Raise filter cutoff & play occasional whisper/heartbeat when ghost is near
      const targetCutoff = 140 + proximity01 * 280;
      this.ambienceNodes.filter.frequency.setTargetAtTime(targetCutoff, now, 0.15);

      if (proximity01 > 0.35 && now - this.lastWhisperTime > (1.3 - proximity01 * 0.7)) {
        this.lastWhisperTime = now;
        this.playGhostApproach(proximity01);
      }
    }

    playGhostApproach(intensity) {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Low heartbeat thump + breathy ghost whisper
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(68, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18 * intensity, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);

      if (Math.random() < 0.45) {
        const wOsc = ctx.createOscillator();
        const wGain = ctx.createGain();
        wOsc.type = 'sine';
        wOsc.frequency.setValueAtTime(520 + Math.random() * 240, now);
        wOsc.frequency.exponentialRampToValueAtTime(280, now + 0.45);
        wGain.gain.setValueAtTime(0.001, now);
        wGain.gain.linearRampToValueAtTime(0.04 * intensity, now + 0.12);
        wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        wOsc.connect(wGain);
        wGain.connect(this.sfxGain);
        wOsc.start(now);
        wOsc.stop(now + 0.5);
      }
    }

    playFootstep(nowMs) {
      if (!this.ctx || this.muted) return;
      if (nowMs - this.lastStepTime < 260) return;
      this.lastStepTime = nowMs;

      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.06);

      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playVisionActivate() {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const freqs = [240, 480, 720];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.35);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11 / (idx + 1), now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.58);
      });
    }

    playPickup(kind) {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes =
        kind === 'key' ? [523.25, 659.25, 783.99] :
        kind === 'artifact' || kind === 'relic' || kind === 'seal' ? [440, 554.37, 659.25, 880] :
        kind === 'potion' ? [392, 493.88, 587.33] :
        kind === 'crystal' ? [659.25, 987.77] :
        kind === 'switch' ? [330, 440, 660] :
        [784, 1046.5];

      notes.forEach((freq, i) => {
        const t = now + i * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    playDoorUnlock() {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.linearRampToValueAtTime(95, now + 0.28);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);
    }

    playDamage() {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.32);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.35);
    }

    playGameOver() {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      [220, 196, 155.56, 110].forEach((freq, i) => {
        const t = now + i * 0.16;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    }

    playVictory(isFinal = false) {
      if (!this.ctx || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const chord = isFinal
        ? [261.63, 329.63, 392.0, 523.25, 659.25, 783.99]
        : [329.63, 392.0, 493.88, 659.25];
      chord.forEach((freq, i) => {
        const t = now + i * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.72);
      });
    }
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.Audio = new HorrorAudio();
})(typeof window !== 'undefined' ? window : globalThis);
