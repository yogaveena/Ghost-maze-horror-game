/**
 * collision.js — Grid & Circle Collision Helpers
 */
(function (global) {
  'use strict';

  const TILE = {
    FLOOR: 0,
    WALL: 1,
    LOCKED_DOOR: 2,
    EXIT: 3,
    FAKE_EXIT: 4,
    TIMED_GATE: 5,
    SHIFT_WALL: 6,
    TRAP: 7,
    SAFE_ZONE: 8,
    INVISIBLE_WALL: 9,
    BRIDGE: 10,
    PORTAL_A: 11,
    PORTAL_B: 12
  };

  function worldToTile(px, py, tileSize) {
    return {
      col: Math.floor(px / tileSize),
      row: Math.floor(py / tileSize)
    };
  }

  function tileToWorld(col, row, tileSize) {
    return {
      x: (col + 0.5) * tileSize,
      y: (row + 0.5) * tileSize
    };
  }

  function isTileBlocking(maze, col, row, options = {}) {
    if (row < 0 || row >= maze.rows || col < 0 || col >= maze.cols) return true;
    const t = maze.grid[row][col];
    if (t === TILE.WALL || t === TILE.INVISIBLE_WALL) return true;
    if (t === TILE.LOCKED_DOOR) {
      if (options.ignoreDoors) return false;
      return !maze.isDoorUnlocked(col, row);
    }
    if (t === TILE.TIMED_GATE) {
      return !maze.timedGateOpen;
    }
    if (t === TILE.SHIFT_WALL) {
      return maze.shiftWallClosed;
    }
    if (t === TILE.BRIDGE) {
      if (options.ghost) return false;
      return !maze.bridgeActive;
    }
    return false;
  }

  function circleIntersectsTile(cx, cy, radius, col, row, tileSize) {
    const left = col * tileSize;
    const right = left + tileSize;
    const top = row * tileSize;
    const bottom = top + tileSize;

    const closestX = Math.max(left, Math.min(cx, right));
    const closestY = Math.max(top, Math.min(cy, bottom));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < radius * radius;
  }

  function canCircleStandAt(maze, cx, cy, radius, tileSize, options = {}) {
    const minCol = Math.floor((cx - radius) / tileSize);
    const maxCol = Math.floor((cx + radius) / tileSize);
    const minRow = Math.floor((cy - radius) / tileSize);
    const maxRow = Math.floor((cy + radius) / tileSize);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (isTileBlocking(maze, c, r, options)) {
          if (circleIntersectsTile(cx, cy, radius, c, r, tileSize)) {
            return false;
          }
        }
      }
    }
    return true;
  }

  function moveCircleWithSlide(maze, x, y, dx, dy, radius, tileSize, options = {}) {
    let nx = x + dx;
    let ny = y;
    let hitWall = false;

    if (!canCircleStandAt(maze, nx, ny, radius, tileSize, options)) {
      nx = x;
      hitWall = true;
    }

    ny = y + dy;
    if (!canCircleStandAt(maze, nx, ny, radius, tileSize, options)) {
      ny = y;
      hitWall = true;
    }

    return { x: nx, y: ny, hitWall };
  }

  function circlesOverlap(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    const sum = ar + br;
    return dx * dx + dy * dy <= sum * sum;
  }

  function hasLineOfSight(maze, x1, y1, x2, y2, tileSize) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(2, Math.ceil(dist / (tileSize * 0.25)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      const { col, row } = worldToTile(sx, sy, tileSize);
      if (isTileBlocking(maze, col, row)) return false;
    }
    return true;
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.TILE = TILE;
  global.GhostMaze.Collision = {
    worldToTile,
    tileToWorld,
    isTileBlocking,
    circleIntersectsTile,
    canCircleStandAt,
    moveCircleWithSlide,
    circlesOverlap,
    hasLineOfSight
  };
})(typeof window !== 'undefined' ? window : globalThis);
