/**
 * maze.js — Deterministic Procedural Maze Generator, Dynamic Tiles, & Biome Renderer
 */
(function (global) {
  'use strict';

  const { TILE } = global.GhostMaze;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const BIOMES = {
    1: {
      name: 'Forgotten Maze',
      floorA: '#131622',
      floorB: '#0f121b',
      wallFill: '#08090e',
      wallTop: '#24293d',
      wallEdge: '#394263',
      accent: '#6ee7ff',
      fogColor: 'rgba(20, 15, 42, 0.2)'
    },
    2: {
      name: 'Haunted Corridors',
      floorA: '#17131d',
      floorB: '#120e17',
      wallFill: '#09070c',
      wallTop: '#2f2036',
      wallEdge: '#4c3259',
      accent: '#c084fc',
      fogColor: 'rgba(42, 16, 56, 0.25)'
    },
    3: {
      name: 'Forgotten Catacombs',
      floorA: '#1a1816',
      floorB: '#141210',
      wallFill: '#080706',
      wallTop: '#352f29',
      wallEdge: '#574c41',
      accent: '#fbbf24',
      fogColor: 'rgba(35, 25, 18, 0.26)'
    },
    4: {
      name: 'Cursed Forest',
      floorA: '#0f1a15',
      floorB: '#0b1410',
      wallFill: '#060b08',
      wallTop: '#1b3326',
      wallEdge: '#2e5740',
      accent: '#34d399',
      fogColor: 'rgba(12, 42, 28, 0.32)'
    },
    5: {
      name: 'Abandoned Hospital',
      floorA: '#141b1e',
      floorB: '#101618',
      wallFill: '#070a0b',
      wallTop: '#26383e',
      wallEdge: '#426069',
      accent: '#38bdf8',
      fogColor: 'rgba(18, 34, 42, 0.25)'
    },
    6: {
      name: 'Phantom Labyrinth',
      floorA: '#141024',
      floorB: '#0f0c1c',
      wallFill: '#06040d',
      wallTop: '#2a1e4d',
      wallEdge: '#4e388a',
      accent: '#a78bfa',
      fogColor: 'rgba(45, 20, 90, 0.30)'
    },
    7: {
      name: 'Final Nightmare',
      floorA: '#1d0d14',
      floorB: '#15090e',
      wallFill: '#080305',
      wallTop: '#3d1522',
      wallEdge: '#70243c',
      accent: '#f43f5e',
      fogColor: 'rgba(65, 10, 26, 0.34)'
    }
  };

  class Maze {
    constructor(phaseConfig) {
      this.config = phaseConfig;
      this.cols = phaseConfig.cols;
      this.rows = phaseConfig.rows;
      this.tileSize = phaseConfig.tileSize || 44;
      this.biome = BIOMES[phaseConfig.level] || BIOMES[1];
      this.rng = mulberry32(phaseConfig.seed || phaseConfig.phase * 9973);

      this.grid = [];
      this.start = { col: 1, row: 1 };
      this.exit = { col: this.cols - 2, row: this.rows - 2 };
      this.unlockedDoors = new Set();

      this.items = [];
      this.movingHazards = [];
      this.safeZones = [];
      this.portals = [];
      this.fakeExits = [];

      // Dynamic phase timers
      this.cycleTime = 0;
      this.timedGateOpen = true;
      this.shiftWallClosed = false;
      this.trapState = 'safe'; // 'safe' | 'warn' | 'active'
      this.bridgeActive = true;
      this.bumpRevealTimers = new Map(); // "c,r" -> timer for bumped invisible walls

      this.buildMaze();
    }

    doorKey(col, row) {
      return `${col},${row}`;
    }

    isDoorUnlocked(col, row) {
      return this.unlockedDoors.has(this.doorKey(col, row));
    }

    unlockDoor(col, row) {
      this.unlockedDoors.add(this.doorKey(col, row));
    }

    unlockAllDoors() {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c] === TILE.LOCKED_DOOR) {
            this.unlockDoor(c, r);
          }
        }
      }
    }

    buildMaze() {
      const { cols, rows, layoutStyle } = this.config;
      // Initialize all walls
      this.grid = Array.from({ length: rows }, () => Array(cols).fill(TILE.WALL));

      if (layoutStyle === 'tutorial_corridor') {
        this.carveTutorialMaze();
      } else if (layoutStyle === 'mirrored') {
        this.carveMirroredMaze();
      } else if (layoutStyle === 'boss_arena') {
        this.carveBossArena();
      } else if (layoutStyle === 'rooms') {
        this.carveRoomsMaze();
      } else if (layoutStyle === 'forest') {
        this.carveForestMaze();
      } else {
        this.carveRecursiveBacktracker(this.config.braidFactor ?? 0.25);
      }

      // Guarantee start & exit positions are open
      this.start = { col: 1, row: 1 };
      this.grid[this.start.row][this.start.col] = TILE.FLOOR;

      // Pick exit far from start via BFS
      const distMap = this.computeDistances(this.start.col, this.start.row, true);
      if (layoutStyle === 'tutorial_corridor') {
        this.exit = { col: cols - 2, row: rows - 2 };
      } else if (layoutStyle === 'boss_arena') {
        this.exit = { col: Math.floor(cols / 2), row: 1 };
      } else {
        const farCell = this.pickFarthestCell(distMap, 0.78);
        this.exit = farCell || { col: cols - 2, row: rows - 2 };
      }
      this.grid[this.exit.row][this.exit.col] = TILE.EXIT;

      // Populate phase-specific doors, hazards, items, portals, traps
      this.populatePhaseFeatures();

      // Safety verification: ensure exit & all required collectibles are reachable
      this.ensureSolvability();
    }

    carveTutorialMaze() {
      const { cols, rows } = this.config;
      // Straight corridor with a clear side alcove to teach Ghost Vision
      const midRow = Math.floor(rows / 2);
      for (let c = 1; c < cols - 1; c++) {
        this.grid[midRow][c] = TILE.FLOOR;
      }
      // Connect start (1,1) down to midRow and end (cols-2, rows-2) up from midRow
      for (let r = 1; r <= midRow; r++) {
        this.grid[r][1] = TILE.FLOOR;
      }
      for (let r = midRow; r < rows - 1; r++) {
        this.grid[r][cols - 2] = TILE.FLOOR;
      }
      // Small side alcove with bonus crystal/coin
      const alcCol = Math.floor(cols / 2);
      if (midRow - 2 >= 1) {
        this.grid[midRow - 1][alcCol] = TILE.FLOOR;
        this.grid[midRow - 2][alcCol] = TILE.FLOOR;
      }
    }

    carveRecursiveBacktracker(braidFactor = 0.25) {
      const { cols, rows } = this.config;
      const stack = [{ c: 1, r: 1 }];
      this.grid[1][1] = TILE.FLOOR;

      const dirs = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2]
      ];

      while (stack.length > 0) {
        const cur = stack[stack.length - 1];
        const shuffled = dirs.slice().sort(() => this.rng() - 0.5);
        let carved = false;

        for (const [dc, dr] of shuffled) {
          const nc = cur.c + dc;
          const nr = cur.r + dr;
          if (nc > 0 && nc < cols - 1 && nr > 0 && nr < rows - 1 && this.grid[nr][nc] === TILE.WALL) {
            this.grid[cur.r + dr / 2][cur.c + dc / 2] = TILE.FLOOR;
            this.grid[nr][nc] = TILE.FLOOR;
            stack.push({ c: nc, r: nr });
            carved = true;
            break;
          }
        }
        if (!carved) stack.pop();
      }

      // Braid dead-ends to create multiple routes & loops
      for (let r = 1; r < rows - 1; r += 2) {
        for (let c = 1; c < cols - 1; c += 2) {
          if (this.grid[r][c] !== TILE.FLOOR) continue;
          const openNeighbors = this.countOpenNeighbors(c, r);
          if (openNeighbors === 1 && this.rng() < braidFactor) {
            const wallDirs = [
              [1, 0], [-1, 0], [0, 1], [0, -1]
            ].filter(([dc, dr]) => {
              const wc = c + dc;
              const wr = r + dr;
              const tc = c + dc * 2;
              const tr = r + dr * 2;
              return tc > 0 && tc < cols - 1 && tr > 0 && tr < rows - 1 && this.grid[wr][wc] === TILE.WALL;
            });
            if (wallDirs.length > 0) {
              const [dc, dr] = wallDirs[Math.floor(this.rng() * wallDirs.length)];
              this.grid[r + dr][c + dc] = TILE.FLOOR;
            }
          }
        }
      }
    }

    carveRoomsMaze() {
      const { cols, rows } = this.config;
      this.carveRecursiveBacktracker(0.35);

      const roomCount = Math.max(3, Math.floor((cols * rows) / 70));
      for (let i = 0; i < roomCount; i++) {
        const rw = 3;
        const rh = 3;
        const rc = 1 + Math.floor(this.rng() * Math.max(1, Math.floor((cols - rw - 2) / 2))) * 2;
        const rr = 1 + Math.floor(this.rng() * Math.max(1, Math.floor((rows - rh - 2) / 2))) * 2;
        for (let r = rr; r < Math.min(rows - 1, rr + rh); r++) {
          for (let c = rc; c < Math.min(cols - 1, rc + rw); c++) {
            this.grid[r][c] = TILE.FLOOR;
          }
        }
      }
    }

    carveForestMaze() {
      this.carveRecursiveBacktracker(0.52);
      const { cols, rows } = this.config;
      // Carve small mossy clearings
      for (let r = 2; r < rows - 2; r++) {
        for (let c = 2; c < cols - 2; c++) {
          if (this.grid[r][c] === TILE.WALL && this.rng() < 0.14) {
            this.grid[r][c] = TILE.FLOOR;
          }
        }
      }
    }

    carveMirroredMaze() {
      const { cols, rows } = this.config;
      this.carveRecursiveBacktracker(0.3);
      // Mirror left half onto right half while preserving center bridge
      const midC = Math.floor(cols / 2);
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < midC; c++) {
          const mirrorC = cols - 1 - c;
          this.grid[r][mirrorC] = this.grid[r][c];
        }
        // Open two center crossing corridors
        if (r === 1 || r === Math.floor(rows / 2) || r === rows - 2) {
          this.grid[r][midC] = TILE.FLOOR;
          this.grid[r][midC - 1] = TILE.FLOOR;
          this.grid[r][midC + 1] = TILE.FLOOR;
        }
      }
    }

    carveBossArena() {
      const { cols, rows } = this.config;
      this.carveRecursiveBacktracker(0.45);
      // Open large central ritual chamber for Ghost King
      const cStart = Math.max(3, Math.floor(cols / 2) - 3);
      const cEnd = Math.min(cols - 4, Math.floor(cols / 2) + 3);
      const rStart = Math.max(3, Math.floor(rows / 2) - 3);
      const rEnd = Math.min(rows - 4, Math.floor(rows / 2) + 3);
      for (let r = rStart; r <= rEnd; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          this.grid[r][c] = TILE.FLOOR;
        }
      }
      // Four symmetrical pillars in arena
      this.grid[rStart + 1][cStart + 1] = TILE.WALL;
      this.grid[rStart + 1][cEnd - 1] = TILE.WALL;
      this.grid[rEnd - 1][cStart + 1] = TILE.WALL;
      this.grid[rEnd - 1][cEnd - 1] = TILE.WALL;
      // Clear path to top center exit
      const midC = Math.floor(cols / 2);
      for (let r = 1; r <= rStart; r++) {
        this.grid[r][midC] = TILE.FLOOR;
      }
    }

    countOpenNeighbors(c, r) {
      let count = 0;
      if (this.grid[r - 1]?.[c] !== TILE.WALL) count++;
      if (this.grid[r + 1]?.[c] !== TILE.WALL) count++;
      if (this.grid[r]?.[c - 1] !== TILE.WALL) count++;
      if (this.grid[r]?.[c + 1] !== TILE.WALL) count++;
      return count;
    }

    computeDistances(startC, startR, ignoreDynamic = false) {
      const dist = Array.from({ length: this.rows }, () => Array(this.cols).fill(-1));
      const queue = [{ c: startC, r: startR }];
      dist[startR][startC] = 0;
      let head = 0;

      while (head < queue.length) {
        const { c, r } = queue[head++];
        const d = dist[r][c];
        const neighbors = [
          [c + 1, r],
          [c - 1, r],
          [c, r + 1],
          [c, r - 1]
        ];
        for (const [nc, nr] of neighbors) {
          if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
          if (dist[nr][nc] !== -1) continue;
          const t = this.grid[nr][nc];
          if (t === TILE.WALL || t === TILE.INVISIBLE_WALL) continue;
          if (!ignoreDynamic && t === TILE.LOCKED_DOOR && !this.isDoorUnlocked(nc, nr)) continue;
          dist[nr][nc] = d + 1;
          queue.push({ c: nc, r: nr });
        }
      }
      return dist;
    }

    pickFarthestCell(distMap, percentile = 0.85) {
      const cells = [];
      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          if (distMap[r][c] > 0 && this.grid[r][c] === TILE.FLOOR) {
            cells.push({ col: c, row: r, d: distMap[r][c] });
          }
        }
      }
      if (cells.length === 0) return null;
      cells.sort((a, b) => a.d - b.d);
      const idx = Math.min(cells.length - 1, Math.floor(cells.length * percentile));
      return { col: cells[idx].col, row: cells[idx].row };
    }

    getCandidateFloorCells(minDist = 3, excludeSet = new Set()) {
      const distMap = this.computeDistances(this.start.col, this.start.row, true);
      const list = [];
      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          if (this.grid[r][c] !== TILE.FLOOR) continue;
          if (c === this.start.col && r === this.start.row) continue;
          if (c === this.exit.col && r === this.exit.row) continue;
          if (excludeSet.has(`${c},${r}`)) continue;
          if (distMap[r][c] >= minDist) {
            list.push({ col: c, row: r, dist: distMap[r][c] });
          }
        }
      }
      return list;
    }

    populatePhaseFeatures() {
      const cfg = this.config;
      const used = new Set([`${this.start.col},${this.start.row}`, `${this.exit.col},${this.exit.row}`]);
      const ts = this.tileSize;

      const pickCell = (minDist = 3, maxDist = 999) => {
        const candidates = this.getCandidateFloorCells(minDist, used).filter((x) => x.dist <= maxDist);
        if (candidates.length === 0) {
          const fallback = this.getCandidateFloorCells(2, used);
          if (fallback.length === 0) return null;
          const pick = fallback[Math.floor(this.rng() * fallback.length)];
          used.add(`${pick.col},${pick.row}`);
          return pick;
        }
        const pick = candidates[Math.floor(this.rng() * candidates.length)];
        used.add(`${pick.col},${pick.row}`);
        return pick;
      };

      const addItem = (type, label, minDist = 4) => {
        const cell = pickCell(minDist);
        if (!cell) return;
        this.items.push({
          id: `${type}_${this.items.length}`,
          type,
          label,
          col: cell.col,
          row: cell.row,
          x: (cell.col + 0.5) * ts,
          y: (cell.row + 0.5) * ts,
          collected: false
        });
      };

      // Locked doors around exit if phase uses lockedExitDoor
      if (cfg.lockedDoor) {
        const adj = [
          [this.exit.col + 1, this.exit.row],
          [this.exit.col - 1, this.exit.row],
          [this.exit.col, this.exit.row + 1],
          [this.exit.col, this.exit.row - 1]
        ];
        for (const [dc, dr] of adj) {
          if (this.grid[dr]?.[dc] === TILE.FLOOR) {
            this.grid[dr][dc] = TILE.LOCKED_DOOR;
            used.add(`${dc},${dr}`);
          }
        }
      }

      // Required objective items
      for (let i = 0; i < (cfg.keys || 0); i++) {
        addItem('key', cfg.keyLabel || 'Key', 4);
      }
      for (let i = 0; i < (cfg.relics || 0); i++) {
        addItem('relic', cfg.relicLabel || 'Relic', 4);
      }
      for (let i = 0; i < (cfg.seals || 0); i++) {
        addItem('seal', 'Ancient Seal', 5);
      }
      for (let i = 0; i < (cfg.generators || 0); i++) {
        addItem('generator', 'Generator', 5);
      }
      for (let i = 0; i < (cfg.bossSwitches || 0); i++) {
        addItem('switch', 'Soul Switch', 4);
      }

      // Optional / bonus collectibles
      for (let i = 0; i < (cfg.crystals || 0); i++) addItem('crystal', 'Energy Crystal', 3);
      for (let i = 0; i < (cfg.potions || 0); i++) addItem('potion', 'Health Potion', 3);
      for (let i = 0; i < (cfg.artifacts || 0); i++) addItem('artifact', 'Artifact', 4);
      for (let i = 0; i < (cfg.coins || 0); i++) addItem('coin', 'Coin', 2);

      // Fake Exits (Phase 10, 28)
      for (let i = 0; i < (cfg.fakeExits || 0); i++) {
        const cell = pickCell(5);
        if (cell) {
          this.grid[cell.row][cell.col] = TILE.FAKE_EXIT;
          this.fakeExits.push({ col: cell.col, row: cell.row, triggered: false });
        }
      }

      // Safe Zones (Phase 15, 23, 25, 30)
      for (let i = 0; i < (cfg.safeZones || 0); i++) {
        const cell = pickCell(4);
        if (cell) {
          this.grid[cell.row][cell.col] = TILE.SAFE_ZONE;
          this.safeZones.push({ col: cell.col, row: cell.row });
        }
      }

      // Floor Traps (Phase 11, 25, 30)
      for (let i = 0; i < (cfg.traps || 0); i++) {
        const cell = pickCell(3);
        if (cell) {
          this.grid[cell.row][cell.col] = TILE.TRAP;
        }
      }

      // Timed Gates (Phase 7, 8, 24, 28)
      for (let i = 0; i < (cfg.timedGates || 0); i++) {
        const cell = pickCell(3);
        if (cell && this.countWallNeighbors(cell.col, cell.row) >= 2) {
          this.grid[cell.row][cell.col] = TILE.TIMED_GATE;
        }
      }

      // Shifting Walls (Phase 14, 25, 30)
      for (let i = 0; i < (cfg.shiftWalls || 0); i++) {
        const cell = pickCell(3);
        if (cell) {
          this.grid[cell.row][cell.col] = TILE.SHIFT_WALL;
        }
      }

      // Vanishing Bridges (Phase 24, 30)
      for (let i = 0; i < (cfg.bridges || 0); i++) {
        const cell = pickCell(4);
        if (cell) {
          this.grid[cell.row][cell.col] = TILE.BRIDGE;
        }
      }

      // Invisible Walls (Phase 21, 25, 30) — convert select interior corridor walls or add safe obstacle walls
      if ((cfg.invisibleWalls || 0) > 0) {
        let converted = 0;
        for (let r = 2; r < this.rows - 2 && converted < cfg.invisibleWalls; r++) {
          for (let c = 2; c < this.cols - 2 && converted < cfg.invisibleWalls; c++) {
            if (this.grid[r][c] === TILE.WALL && this.rng() < 0.35) {
              this.grid[r][c] = TILE.INVISIBLE_WALL;
              converted++;
            }
          }
        }
      }

      // Portals (Phase 28, 30)
      if (cfg.hasPortals) {
        const pA = pickCell(4);
        const pB = pickCell(8);
        if (pA && pB) {
          this.grid[pA.row][pA.col] = TILE.PORTAL_A;
          this.grid[pB.row][pB.col] = TILE.PORTAL_B;
          this.portals = [
            { type: TILE.PORTAL_A, col: pA.col, row: pA.row, target: pB },
            { type: TILE.PORTAL_B, col: pB.col, row: pB.row, target: pA }
          ];
        }
      }

      // Moving Hazards (Phase 7, 8, 25, 30)
      for (let i = 0; i < (cfg.movingHazards || 0); i++) {
        const cell = pickCell(4);
        if (!cell) continue;
        // Find horizontal or vertical run of floor tiles
        let minC = cell.col;
        let maxC = cell.col;
        while (minC > 1 && this.grid[cell.row][minC - 1] === TILE.FLOOR) minC--;
        while (maxC < this.cols - 2 && this.grid[cell.row][maxC + 1] === TILE.FLOOR) maxC++;
        if (maxC - minC >= 2) {
          this.movingHazards.push({
            x: (cell.col + 0.5) * ts,
            y: (cell.row + 0.5) * ts,
            axis: 'x',
            min: (minC + 0.5) * ts,
            max: (maxC + 0.5) * ts,
            dir: 1,
            speed: (cfg.hazardSpeed || 95),
            radius: ts * 0.28
          });
        } else {
          let minR = cell.row;
          let maxR = cell.row;
          while (minR > 1 && this.grid[minR - 1][cell.col] === TILE.FLOOR) minR--;
          while (maxR < this.rows - 2 && this.grid[maxR + 1][cell.col] === TILE.FLOOR) maxR++;
          this.movingHazards.push({
            x: (cell.col + 0.5) * ts,
            y: (cell.row + 0.5) * ts,
            axis: 'y',
            min: (minR + 0.5) * ts,
            max: (maxR + 0.5) * ts,
            dir: 1,
            speed: (cfg.hazardSpeed || 95),
            radius: ts * 0.28
          });
        }
      }
    }

    countWallNeighbors(c, r) {
      let n = 0;
      if (this.grid[r - 1]?.[c] === TILE.WALL) n++;
      if (this.grid[r + 1]?.[c] === TILE.WALL) n++;
      if (this.grid[r]?.[c - 1] === TILE.WALL) n++;
      if (this.grid[r]?.[c + 1] === TILE.WALL) n++;
      return n;
    }

    ensureSolvability() {
      // Check reachability from start ignoring doors/timed gates/shift walls, then ensure locked doors don't trap keys
      const distNoDoors = this.computeDistances(this.start.col, this.start.row, false);

      // If any key/relic/seal/generator/switch is behind a locked door, relocate it to a reachable floor tile
      for (const item of this.items) {
        if (distNoDoors[item.row][item.col] === -1) {
          // Relocate to a reachable cell
          for (let r = 1; r < this.rows - 1; r++) {
            let placed = false;
            for (let c = 1; c < this.cols - 1; c++) {
              if (distNoDoors[r][c] >= 3 && this.grid[r][c] === TILE.FLOOR) {
                item.col = c;
                item.row = r;
                item.x = (c + 0.5) * this.tileSize;
                item.y = (r + 0.5) * this.tileSize;
                placed = true;
                break;
              }
            }
            if (placed) break;
          }
        }
      }

      // Ensure exit is reachable once doors unlock
      const distWithDoorsOpen = this.computeDistances(this.start.col, this.start.row, true);
      if (distWithDoorsOpen[this.exit.row][this.exit.col] === -1) {
        // Carve a direct corridor segment from exit toward start until connected
        let c = this.exit.col;
        let r = this.exit.row;
        while (distWithDoorsOpen[r][c] === -1 && (c !== this.start.col || r !== this.start.row)) {
          if (c > this.start.col) c--;
          else if (c < this.start.col) c++;
          else if (r > this.start.row) r--;
          else if (r < this.start.row) r++;
          if (this.grid[r][c] === TILE.WALL || this.grid[r][c] === TILE.INVISIBLE_WALL) {
            this.grid[r][c] = TILE.FLOOR;
          }
          if (this.computeDistances(this.start.col, this.start.row, true)[this.exit.row][this.exit.col] !== -1) {
            break;
          }
        }
      }
    }

    markInvisibleWallBumped(col, row) {
      if (this.grid[row]?.[col] === TILE.INVISIBLE_WALL) {
        this.bumpRevealTimers.set(this.doorKey(col, row), 1.0);
      }
    }

    update(dt) {
      this.cycleTime += dt;

      // Timed gates: 3.5s open, 2.0s closed
      const gateMod = this.cycleTime % 5.5;
      this.timedGateOpen = gateMod < 3.5;

      // Shifting walls: 4.0s open, 2.5s closed
      const shiftMod = this.cycleTime % 6.5;
      this.shiftWallClosed = shiftMod >= 4.0;

      // Traps: 2.0s safe, 0.9s warn, 1.2s active
      const trapPeriod = this.config.trapPeriod || 4.1;
      const trapMod = this.cycleTime % trapPeriod;
      if (trapMod < trapPeriod * 0.5) this.trapState = 'safe';
      else if (trapMod < trapPeriod * 0.72) this.trapState = 'warn';
      else this.trapState = 'active';

      // Bridges: 3.8s active, 1.6s vanished
      const bridgeMod = this.cycleTime % 5.4;
      this.bridgeActive = bridgeMod < 3.8;

      // Moving hazards
      for (const hz of this.movingHazards) {
        if (hz.axis === 'x') {
          hz.x += hz.dir * hz.speed * dt;
          if (hz.x >= hz.max) { hz.x = hz.max; hz.dir = -1; }
          if (hz.x <= hz.min) { hz.x = hz.min; hz.dir = 1; }
        } else {
          hz.y += hz.dir * hz.speed * dt;
          if (hz.y >= hz.max) { hz.y = hz.max; hz.dir = -1; }
          if (hz.y <= hz.min) { hz.y = hz.min; hz.dir = 1; }
        }
      }

      // Decay bumped invisible wall glow
      for (const [k, t] of this.bumpRevealTimers.entries()) {
        if (t - dt <= 0) this.bumpRevealTimers.delete(k);
        else this.bumpRevealTimers.set(k, t - dt);
      }
    }

    render(ctx, camX, camY, viewW, viewH, visionStrength, exitUnlocked, timeSec) {
      const ts = this.tileSize;
      const startCol = Math.max(0, Math.floor(camX / ts) - 1);
      const endCol = Math.min(this.cols - 1, Math.ceil((camX + viewW) / ts) + 1);
      const startRow = Math.max(0, Math.floor(camY / ts) - 1);
      const endRow = Math.min(this.rows - 1, Math.ceil((camY + viewH) / ts) + 1);

      for (let r = startRow; r <= endRow; r++) {
        for (let c = startCol; c <= endCol; c++) {
          const tile = this.grid[r][c];
          const px = c * ts;
          const py = r * ts;

          // Checkerboard subtle stone texture
          ctx.fillStyle = (r + c) % 2 === 0 ? this.biome.floorA : this.biome.floorB;
          ctx.fillRect(px, py, ts, ts);

          // Subtle floor cracks
          if ((r * 13 + c * 7) % 11 === 0) {
            ctx.strokeStyle = 'rgba(255,255,255,0.035)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px + 6, py + 8);
            ctx.lineTo(px + ts * 0.45, py + ts * 0.5);
            ctx.lineTo(px + ts - 8, py + ts * 0.42);
            ctx.stroke();
          }

          if (tile === TILE.WALL) {
            this.drawWallTile(ctx, px, py, ts, visionStrength);
          } else if (tile === TILE.INVISIBLE_WALL) {
            const bumpAlpha = this.bumpRevealTimers.get(this.doorKey(c, r)) || 0;
            const alpha = Math.max(visionStrength * 0.9, bumpAlpha);
            if (alpha > 0.05) {
              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.fillStyle = 'rgba(30, 20, 65, 0.72)';
              ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
              ctx.strokeStyle = '#93c5fd';
              ctx.setLineDash([4, 4]);
              ctx.lineWidth = 2;
              ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
              ctx.restore();
            }
          } else if (tile === TILE.LOCKED_DOOR && !this.isDoorUnlocked(c, r)) {
            ctx.fillStyle = '#3f1d1d';
            ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2;
            ctx.strokeRect(px + 4, py + 4, ts - 8, ts - 8);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(px + ts * 0.5, py + ts * 0.46, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(px + ts * 0.5 - 2, py + ts * 0.5, 4, 8);
          } else if (tile === TILE.EXIT || tile === TILE.FAKE_EXIT) {
            const isFake = tile === TILE.FAKE_EXIT;
            const pulse = 0.65 + 0.35 * Math.sin(timeSec * 4);
            const unlocked = isFake ? true : exitUnlocked;
            ctx.save();
            ctx.fillStyle = unlocked
              ? `rgba(16, 185, 129, ${0.22 + 0.15 * pulse})`
              : 'rgba(239, 68, 68, 0.18)';
            ctx.fillRect(px + 3, py + 3, ts - 6, ts - 6);
            ctx.strokeStyle = unlocked ? '#34d399' : '#ef4444';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(px + 5, py + 5, ts - 10, ts - 10);

            // Inner portal spiral
            ctx.beginPath();
            ctx.arc(px + ts / 2, py + ts / 2, ts * 0.24, 0, Math.PI * 2);
            ctx.fillStyle = unlocked ? '#6ee7b7' : '#f87171';
            ctx.fill();
            ctx.restore();
          } else if (tile === TILE.TIMED_GATE) {
            if (!this.timedGateOpen) {
              ctx.fillStyle = '#450a0a';
              ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 2;
              ctx.strokeRect(px + 4, py + 4, ts - 8, ts - 8);
            } else {
              ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
              ctx.setLineDash([3, 3]);
              ctx.strokeRect(px + 5, py + 5, ts - 10, ts - 10);
              ctx.setLineDash([]);
            }
          } else if (tile === TILE.SHIFT_WALL) {
            if (this.shiftWallClosed) {
              this.drawWallTile(ctx, px, py, ts, visionStrength, '#4c1d95');
            } else {
              ctx.strokeStyle = 'rgba(167, 139, 250, 0.45)';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(px + 6, py + 6, ts - 12, ts - 12);
            }
          } else if (tile === TILE.TRAP) {
            if (this.trapState === 'safe') {
              ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
              ctx.fillRect(px + 8, py + 8, ts - 16, ts - 16);
            } else if (this.trapState === 'warn') {
              ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
              ctx.fillRect(px + 6, py + 6, ts - 12, ts - 12);
            } else {
              ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
              ctx.fillRect(px + 4, py + 4, ts - 8, ts - 8);
              ctx.strokeStyle = '#fecaca';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(px + 8, py + 8);
              ctx.lineTo(px + ts - 8, py + ts - 8);
              ctx.moveTo(px + ts - 8, py + 8);
              ctx.lineTo(px + 8, py + ts - 8);
              ctx.stroke();
            }
          } else if (tile === TILE.SAFE_ZONE) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
            ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px + ts / 2, py + ts / 2, ts * 0.3, 0, Math.PI * 2);
            ctx.stroke();
          } else if (tile === TILE.BRIDGE) {
            if (this.bridgeActive) {
              ctx.fillStyle = '#3b2f2f';
              ctx.fillRect(px + 4, py + 4, ts - 8, ts - 8);
              ctx.strokeStyle = '#a8a29e';
              ctx.strokeRect(px + 4, py + 4, ts - 8, ts - 8);
            } else {
              ctx.fillStyle = '#020205';
              ctx.fillRect(px, py, ts, ts);
              ctx.strokeStyle = 'rgba(148,163,184,0.2)';
              ctx.setLineDash([4, 4]);
              ctx.strokeRect(px + 6, py + 6, ts - 12, ts - 12);
              ctx.setLineDash([]);
            }
          } else if (tile === TILE.PORTAL_A || tile === TILE.PORTAL_B) {
            const pColor = tile === TILE.PORTAL_A ? '#38bdf8' : '#c084fc';
            ctx.save();
            ctx.strokeStyle = pColor;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(px + ts / 2, py + ts / 2, ts * 0.32, timeSec * 2, timeSec * 2 + Math.PI * 1.5);
            ctx.stroke();
            ctx.fillStyle = pColor;
            ctx.globalAlpha = 0.25;
            ctx.beginPath();
            ctx.arc(px + ts / 2, py + ts / 2, ts * 0.24, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // Draw collectibles
      for (const item of this.items) {
        if (item.collected) continue;
        this.drawItem(ctx, item, timeSec);
      }

      // Draw moving hazards
      for (const hz of this.movingHazards) {
        ctx.save();
        ctx.translate(hz.x, hz.y);
        ctx.rotate(timeSec * 5);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          const rad = i % 2 === 0 ? hz.radius : hz.radius * 0.45;
          const x = Math.cos(ang) * rad;
          const y = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawWallTile(ctx, px, py, ts, visionStrength, customEdge = null) {
      ctx.fillStyle = this.biome.wallFill;
      ctx.fillRect(px, py, ts, ts);

      // Top face
      ctx.fillStyle = this.biome.wallTop;
      ctx.fillRect(px + 2, py + 2, ts - 4, ts - 6);

      // Ghost vision blue-white glowing outline
      if (visionStrength > 0.04) {
        ctx.strokeStyle = `rgba(110, 231, 255, ${0.85 * visionStrength})`;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
      } else {
        ctx.strokeStyle = customEdge || this.biome.wallEdge;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
      }
    }

    drawItem(ctx, item, timeSec) {
      const bob = Math.sin(timeSec * 4 + item.col) * 3;
      const x = item.x;
      const y = item.y + bob;

      ctx.save();
      if (item.type === 'key') {
        ctx.fillStyle = '#fbbf24';
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x - 4, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x, y - 2, 10, 3);
        ctx.fillRect(x + 6, y, 2, 5);
      } else if (item.type === 'relic' || item.type === 'seal' || item.type === 'artifact') {
        ctx.fillStyle = item.type === 'seal' ? '#f43f5e' : '#34d399';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 8, y);
        ctx.lineTo(x, y + 9);
        ctx.lineTo(x - 8, y);
        ctx.closePath();
        ctx.fill();
      } else if (item.type === 'generator' || item.type === 'switch') {
        ctx.fillStyle = item.type === 'switch' ? '#c084fc' : '#38bdf8';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.fillRect(x - 8, y - 8, 16, 16);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 8, y - 8, 16, 16);
      } else if (item.type === 'crystal') {
        ctx.fillStyle = '#6ee7ff';
        ctx.shadowColor = '#6ee7ff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x + 6, y + 2);
        ctx.lineTo(x, y + 8);
        ctx.lineTo(x - 6, y + 2);
        ctx.closePath();
        ctx.fill();
      } else if (item.type === 'potion') {
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x, y + 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(x - 3, y - 8, 6, 4);
      } else if (item.type === 'coin') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.Maze = Maze;
  global.GhostMaze.BIOMES = BIOMES;
})(typeof window !== 'undefined' ? window : globalThis);
