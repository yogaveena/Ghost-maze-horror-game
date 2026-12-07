/**
 * player.js — Player Movement, Collision, Health, and Animated Lantern Sprite
 */
(function (global) {
  'use strict';

  const { Collision, TILE } = global.GhostMaze;

  class Player {
    constructor() {
      this.x = 0;
      this.y = 0;
      this.radius = 12;
      this.speed = 155;
      this.maxHealth = 100;
      this.health = 100;
      this.invulnTimer = 0;
      this.portalCooldown = 0;
      this.facingX = 0;
      this.facingY = 1;
      this.walkTime = 0;
      this.isMoving = false;
      this.tookDamageThisPhase = false;
      this.lastSafePos = { x: 0, y: 0 };
    }

    spawn(col, row, tileSize) {
      const pos = Collision.tileToWorld(col, row, tileSize);
      this.x = pos.x;
      this.y = pos.y;
      this.radius = Math.max(10, tileSize * 0.28);
      this.health = this.maxHealth;
      this.invulnTimer = 0;
      this.portalCooldown = 0;
      this.walkTime = 0;
      this.isMoving = false;
      this.tookDamageThisPhase = false;
      this.lastSafePos = { x: pos.x, y: pos.y };
    }

    update(dt, inputVec, maze) {
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);

      const ts = maze.tileSize;
      // Record safe floor tile
      const curTile = Collision.worldToTile(this.x, this.y, ts);
      const tVal = maze.grid[curTile.row]?.[curTile.col];
      if (tVal === TILE.FLOOR || tVal === TILE.SAFE_ZONE || tVal === TILE.EXIT) {
        this.lastSafePos = { x: this.x, y: this.y };
      }

      // If standing on closed shift wall, nudge to safe spot
      if (!Collision.canCircleStandAt(maze, this.x, this.y, this.radius * 0.85, ts)) {
        this.x = this.lastSafePos.x;
        this.y = this.lastSafePos.y;
      }

      const len = Math.hypot(inputVec.x, inputVec.y);
      if (len > 0.01) {
        const nx = inputVec.x / len;
        const ny = inputVec.y / len;
        this.facingX = nx;
        this.facingY = ny;
        this.isMoving = true;
        this.walkTime += dt * 10;

        const stepX = nx * this.speed * dt;
        const stepY = ny * this.speed * dt;
        const res = Collision.moveCircleWithSlide(maze, this.x, this.y, stepX, stepY, this.radius, ts);
        this.x = res.x;
        this.y = res.y;

        if (res.hitWall) {
          // Check adjacent invisible walls to trigger shimmer feedback
          const probeCol = Math.floor((this.x + nx * (this.radius + 6)) / ts);
          const probeRow = Math.floor((this.y + ny * (this.radius + 6)) / ts);
          maze.markInvisibleWallBumped(probeCol, probeRow);
        }
      } else {
        this.isMoving = false;
      }
    }

    takeDamage(amount) {
      if (this.invulnTimer > 0) return false;
      this.health = Math.max(0, this.health - amount);
      this.invulnTimer = 1.15;
      this.tookDamageThisPhase = true;
      return true;
    }

    heal(amount) {
      this.health = Math.min(this.maxHealth, this.health + amount);
    }

    isInSafeZone(maze) {
      const { col, row } = Collision.worldToTile(this.x, this.y, maze.tileSize);
      return maze.grid[row]?.[col] === TILE.SAFE_ZONE;
    }

    render(ctx) {
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0) {
        return; // Invulnerability blink
      }

      const bob = this.isMoving ? Math.sin(this.walkTime) * 2.2 : Math.sin(Date.now() * 0.004) * 0.8;
      const footSwing = this.isMoving ? Math.sin(this.walkTime) * 3.5 : 0;

      ctx.save();
      ctx.translate(this.x, this.y + bob);

      // Soft personal aura
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius * 2.4);
      aura.addColorStop(0, 'rgba(147, 239, 255, 0.35)');
      aura.addColorStop(1, 'rgba(147, 239, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Walking feet
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(-4, 7 + footSwing * 0.4, 3.2, 0, Math.PI * 2);
      ctx.arc(4, 7 - footSwing * 0.4, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Cloak / body
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 1, this.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hood / head
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, -3, this.radius * 0.48, 0, Math.PI * 2);
      ctx.fill();

      // Facing lantern / visor glow
      const lx = this.facingX * (this.radius * 0.65);
      const ly = this.facingY * (this.radius * 0.65);
      ctx.fillStyle = '#6ee7ff';
      ctx.shadowColor = '#6ee7ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.Player = Player;
})(typeof window !== 'undefined' ? window : globalThis);
