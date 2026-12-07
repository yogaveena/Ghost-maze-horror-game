/**
 * ghost.js — Ghost Enemy AI (Patrol, Stalker/Watcher, Fast Wraith, and Ghost King Boss)
 */
(function (global) {
  'use strict';

  const { Collision, TILE } = global.GhostMaze;

  class Ghost {
    constructor(opts) {
      this.type = opts.type || 'patrol'; // 'patrol' | 'stalker' | 'fast' | 'boss'
      this.x = opts.x;
      this.y = opts.y;
      this.radius = opts.radius || 13;
      this.baseSpeed = opts.speed || 85;
      this.speed = this.baseSpeed;
      this.damage = opts.damage || 35;
      this.aggroRange = opts.aggroRange || 260;

      this.dirX = 1;
      this.dirY = 0;
      this.floatPhase = Math.random() * Math.PI * 2;
      this.repathTimer = 0;
      this.stunTimer = 0;
      this.weakenedStacks = 0;
      this.isChasing = false;
      this.lastGridKey = '';
    }

    weaken() {
      if (this.type !== 'boss') return;
      this.weakenedStacks++;
      this.stunTimer = 2.6;
      this.speed = Math.max(58, this.baseSpeed * (1 - this.weakenedStacks * 0.16));
      this.damage = Math.max(20, this.damage - 10);
    }

    update(dt, maze, player, visionStrength) {
      this.floatPhase += dt * 4.2;
      if (this.stunTimer > 0) {
        this.stunTimer = Math.max(0, this.stunTimer - dt);
        return;
      }

      const ts = maze.tileSize;
      const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);
      const playerSafe = player.isInSafeZone(maze);

      // Determine chase behavior
      let wantChase = false;
      if (!playerSafe) {
        if (this.type === 'stalker' || this.type === 'boss') {
          const effectiveRange = this.aggroRange * (visionStrength > 0.2 ? 1.25 : 1.0);
          if (distToPlayer <= effectiveRange) {
            wantChase = true;
          }
        } else if (this.type === 'fast') {
          if (distToPlayer <= this.aggroRange * 0.75 && Collision.hasLineOfSight(maze, this.x, this.y, player.x, player.y, ts)) {
            wantChase = true;
          }
        }
      }
      this.isChasing = wantChase;

      // Choose direction at tile center or on wall collision
      const tile = Collision.worldToTile(this.x, this.y, ts);
      const center = Collision.tileToWorld(tile.col, tile.row, ts);
      const atCenter = Math.hypot(this.x - center.x, this.y - center.y) < Math.max(3.5, this.speed * dt * 1.1);
      const gridKey = `${tile.col},${tile.row}`;

      this.repathTimer -= dt;
      if ((atCenter && gridKey !== this.lastGridKey) || this.repathTimer <= 0) {
        if (atCenter) {
          this.x = center.x;
          this.y = center.y;
          this.lastGridKey = gridKey;
        }
        this.chooseNextDirection(maze, tile.col, tile.row, player, wantChase);
        this.repathTimer = wantChase ? 0.28 : 0.65;
      }

      const moveSpeed = wantChase ? this.speed * 1.12 : this.speed;
      const dx = this.dirX * moveSpeed * dt;
      const dy = this.dirY * moveSpeed * dt;

      const nextX = this.x + dx;
      const nextY = this.y + dy;

      // Ghosts ignore player-only safe zones (cannot enter safe zones)
      const nextTile = Collision.worldToTile(nextX, nextY, ts);
      const nextTileType = maze.grid[nextTile.row]?.[nextTile.col];
      if (nextTileType === TILE.SAFE_ZONE) {
        this.dirX = -this.dirX;
        this.dirY = -this.dirY;
        this.repathTimer = 0.2;
        return;
      }

      const res = Collision.moveCircleWithSlide(
        maze,
        this.x,
        this.y,
        dx,
        dy,
        this.radius * 0.85,
        ts,
        { ghost: true, ignoreDoors: this.type === 'boss' }
      );
      this.x = res.x;
      this.y = res.y;

      if (res.hitWall) {
        this.lastGridKey = '';
        this.chooseNextDirection(maze, tile.col, tile.row, player, wantChase);
      }
    }

    chooseNextDirection(maze, col, row, player, wantChase) {
      const dirs = [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 }
      ];

      const valid = dirs.filter((d) => {
        const nc = col + d.x;
        const nr = row + d.y;
        if (maze.grid[nr]?.[nc] === TILE.SAFE_ZONE) return false;
        return !Collision.isTileBlocking(maze, nc, nr, {
          ghost: true,
          ignoreDoors: this.type === 'boss'
        });
      });

      if (valid.length === 0) return;

      if (wantChase) {
        const bfsDir = this.findNextStepBFS(maze, col, row, player);
        if (bfsDir) {
          this.dirX = bfsDir.x;
          this.dirY = bfsDir.y;
          return;
        }
        // Fallback: pick direction minimizing Euclidean distance to player
        valid.sort((a, b) => {
          const da = Math.hypot((col + a.x + 0.5) * maze.tileSize - player.x, (row + a.y + 0.5) * maze.tileSize - player.y);
          const db = Math.hypot((col + b.x + 0.5) * maze.tileSize - player.x, (row + b.y + 0.5) * maze.tileSize - player.y);
          return da - db;
        });
        this.dirX = valid[0].x;
        this.dirY = valid[0].y;
        return;
      }

      // Patrol: avoid immediate 180° reversal unless it's the only option
      const nonReverse = valid.filter((d) => !(d.x === -this.dirX && d.y === -this.dirY));
      const pool = nonReverse.length > 0 ? nonReverse : valid;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.dirX = pick.x;
      this.dirY = pick.y;
    }

    findNextStepBFS(maze, startC, startR, player) {
      const target = Collision.worldToTile(player.x, player.y, maze.tileSize);
      if (target.col === startC && target.row === startR) return null;

      const visited = new Set([`${startC},${startR}`]);
      const queue = [{ c: startC, r: startR, firstDir: null }];
      let head = 0;
      const dirs = [
        { x: 1, y: 0 },
        { x: -1, y: 0 },
        { x: 0, y: 1 },
        { x: 0, y: -1 }
      ];

      while (head < queue.length && head < 260) {
        const cur = queue[head++];
        for (const d of dirs) {
          const nc = cur.c + d.x;
          const nr = cur.r + d.y;
          const key = `${nc},${nr}`;
          if (visited.has(key)) continue;
          if (maze.grid[nr]?.[nc] === TILE.SAFE_ZONE) continue;
          if (Collision.isTileBlocking(maze, nc, nr, { ghost: true, ignoreDoors: this.type === 'boss' })) continue;

          const firstDir = cur.firstDir || d;
          if (nc === target.col && nr === target.row) {
            return firstDir;
          }
          visited.add(key);
          queue.push({ c: nc, r: nr, firstDir });
        }
      }
      return null;
    }

    render(ctx, timeSec) {
      const floatY = Math.sin(this.floatPhase) * 3.5;
      const r = this.radius;

      ctx.save();
      ctx.translate(this.x, this.y + floatY);

      if (this.stunTimer > 0) {
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(timeSec * 20);
      } else {
        ctx.globalAlpha = 0.86;
      }

      // Spectral outer aura
      const auraColor =
        this.type === 'boss' ? 'rgba(244, 63, 94, 0.35)' :
        this.type === 'stalker' ? 'rgba(168, 85, 247, 0.3)' :
        this.type === 'fast' ? 'rgba(56, 189, 248, 0.28)' :
        'rgba(226, 232, 240, 0.22)';

      const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.9);
      aura.addColorStop(0, auraColor);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Ghost body (domed head + wavy spectral hem)
      ctx.fillStyle =
        this.type === 'boss' ? 'rgba(255, 210, 220, 0.88)' :
        this.type === 'stalker' ? 'rgba(225, 200, 255, 0.84)' :
        this.type === 'fast' ? 'rgba(195, 240, 255, 0.84)' :
        'rgba(241, 245, 249, 0.82)';

      ctx.beginPath();
      ctx.arc(0, -r * 0.18, r * 0.85, Math.PI, 0, false);
      ctx.lineTo(r * 0.85, r * 0.72);
      for (let i = 3; i >= -3; i--) {
        const wx = (i / 3) * r * 0.85;
        const wy = r * 0.72 + Math.sin(timeSec * 8 + i) * 3;
        ctx.lineTo(wx, wy);
      }
      ctx.closePath();
      ctx.fill();

      // Boss crown
      if (this.type === 'boss') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.85);
        ctx.lineTo(-r * 0.3, -r * 1.3);
        ctx.lineTo(0, -r * 0.95);
        ctx.lineTo(r * 0.3, -r * 1.3);
        ctx.lineTo(r * 0.55, -r * 0.85);
        ctx.closePath();
        ctx.fill();
      }

      // Glowing red eyes
      ctx.fillStyle = this.stunTimer > 0 ? '#94a3b8' : '#ef4444';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = this.isChasing ? 12 : 6;
      const eyeOffset = this.dirX * 2;
      ctx.beginPath();
      ctx.arc(-r * 0.28 + eyeOffset, -r * 0.2, r * 0.17, 0, Math.PI * 2);
      ctx.arc(r * 0.28 + eyeOffset, -r * 0.2, r * 0.17, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function spawnGhostsForPhase(maze, phaseConfig) {
    const ghosts = [];
    const ts = maze.tileSize;
    const used = new Set([`${maze.start.col},${maze.start.row}`, `${maze.exit.col},${maze.exit.row}`]);
    const candidates = maze.getCandidateFloorCells(6, used);

    const pickSpawn = () => {
      if (candidates.length === 0) return { col: maze.exit.col, row: maze.exit.row };
      const idx = Math.floor(maze.rng() * candidates.length);
      return candidates.splice(idx, 1)[0];
    };

    const specs = phaseConfig.ghosts || [];
    for (const spec of specs) {
      let spawn;
      if (spec.type === 'boss') {
        spawn = { col: Math.floor(maze.cols / 2), row: Math.floor(maze.rows / 2) };
      } else {
        spawn = pickSpawn();
      }
      const pos = Collision.tileToWorld(spawn.col, spawn.row, ts);
      ghosts.push(
        new Ghost({
          type: spec.type,
          x: pos.x,
          y: pos.y,
          radius: spec.type === 'boss' ? ts * 0.42 : ts * 0.30,
          speed: spec.speed || 85,
          damage: spec.damage || 35,
          aggroRange: spec.aggroRange || 260
        })
      );
    }
    return ghosts;
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.Ghost = Ghost;
  global.GhostMaze.spawnGhostsForPhase = spawnGhostsForPhase;
})(typeof window !== 'undefined' ? window : globalThis);
