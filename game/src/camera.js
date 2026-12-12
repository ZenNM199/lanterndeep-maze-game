// Camera for the maze view. By default the whole vault fits the play area,
// so the maze, the exit and the route read instantly in a screenshot; the

export function createCamera(viewRect) {
  return {
    view: viewRect,
    zoom: 1,
    centerX: 0,
    centerY: 0,
    shake: 0,
    shakeSeed: 0,
    fitCellSize(level) {
      const byWidth = this.view.w / level.width;
      const byHeight = this.view.h / level.height;
      return Math.floor(Math.min(byWidth, byHeight));
    },
    cellSize(level) {
      return this.fitCellSize(level) * this.zoom;
    },
    // Top-left pixel of cell (0,0) for the current zoom and follow.
    origin(level) {
      const size = this.cellSize(level);
      const mazeW = size * level.width;
      const mazeH = size * level.height;
      let ox;
      let oy;
      if (mazeW <= this.view.w) {
        ox = this.view.x + (this.view.w - mazeW) / 2;
      } else {
        ox = this.view.x + this.view.w / 2 - this.centerX * size;
        ox = Math.min(this.view.x, Math.max(this.view.x + this.view.w - mazeW, ox));
      }
      if (mazeH <= this.view.h) {
        oy = this.view.y + (this.view.h - mazeH) / 2;
      } else {
        oy = this.view.y + this.view.h / 2 - this.centerY * size;
        oy = Math.min(this.view.y, Math.max(this.view.y + this.view.h - mazeH, oy));
      }
      if (this.shake > 0.01) {
        this.shakeSeed += 1;
        const wobble = Math.sin(this.shakeSeed * 12.9898) * 43758.5453;
        const frac = wobble - Math.floor(wobble);
        ox += (frac - 0.5) * 2 * this.shake * 7;
        oy += (Math.cos(this.shakeSeed * 7.233) * 0.5) * this.shake * 7;
      }
      return { x: ox, y: oy, size };
    },
    project(level, cellX, cellY) {
      const o = this.origin(level);
      return { x: o.x + cellX * o.size, y: o.y + cellY * o.size, size: o.size };
    },
    // Convert a screen pixel back to fractional cell coordinates.
    unproject(level, px, py) {
      const o = this.origin(level);
      return { x: (px - o.x) / o.size, y: (py - o.y) / o.size };
    },
    follow(playerX, playerY, dt) {
      const ease = Math.min(1, dt * 5);
      this.centerX += (playerX - this.centerX) * ease;
      this.centerY += (playerY - this.centerY) * ease;
    },
    snapTo(playerX, playerY) {
      this.centerX = playerX;
      this.centerY = playerY;
    },
    zoomBy(factor) {
      this.zoom = Math.max(1, Math.min(2.6, this.zoom * factor));
      return this.zoom;
    },
    addShake(amount, reducedMotion) {
      if (reducedMotion) return;
      this.shake = Math.min(1, this.shake + amount);
    },
    update(dt) {
      this.shake = Math.max(0, this.shake - dt * 2.6);
    },
  };
}
