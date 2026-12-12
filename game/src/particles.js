// Lightweight particle field in maze-cell coordinates: lantern dust, water
// and ember motes per biome, flare bursts, capture sparks and the confetti

export function createParticleField() {
  const particles = [];
  const MAX = 420;

  function spawn(x, y, options = {}) {
    if (particles.length >= MAX) particles.splice(0, particles.length - MAX + 1);
    particles.push({
      x, y,
      vx: options.vx ?? 0,
      vy: options.vy ?? 0,
      life: 0,
      maxLife: options.maxLife ?? 1,
      size: options.size ?? 0.05,
      color: options.color ?? '#ffd98a',
      gravity: options.gravity ?? 0,
      drag: options.drag ?? 0.92,
      shape: options.shape ?? 'circle',
      rotation: options.rotation ?? 0,
      spin: options.spin ?? 0,
    });
  }

  return {
    count() { return particles.length; },
    clear() { particles.length = 0; },
    burst(x, y, count, color, speed = 2.2, maxLife = 0.8, rng = Math.random) {
      for (let i = 0; i < count; i += 1) {
        const angle = rng() * Math.PI * 2;
        const velocity = speed * (0.3 + rng() * 0.9);
        spawn(x, y, {
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          maxLife: maxLife * (0.5 + rng()),
          size: 0.035 + rng() * 0.06,
          color,
        });
      }
    },
    confetti(x, y, colors, rng = Math.random) {
      for (let i = 0; i < 90; i += 1) {
        const angle = -Math.PI / 2 + (rng() - 0.5) * 1.9;
        const velocity = 3.2 + rng() * 3.4;
        spawn(x, y, {
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          maxLife: 1.4 + rng() * 1.1,
          size: 0.07 + rng() * 0.08,
          color: colors[i % colors.length],
          gravity: 3.4,
          drag: 0.985,
          shape: 'rect',
          rotation: rng() * Math.PI,
          spin: (rng() - 0.5) * 9,
        });
      }
    },
    ambientMote(x, y, color, rng = Math.random) {
      spawn(x, y, {
        vx: (rng() - 0.5) * 0.22,
        vy: -0.12 - rng() * 0.25,
        maxLife: 2.4 + rng() * 2,
        size: 0.025 + rng() * 0.045,
        color,
        drag: 0.995,
      });
    },
    trail(x, y, color) {
      spawn(x, y, { maxLife: 0.45, size: 0.09, color, drag: 0.9 });
    },
    update(dt) {
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.spin * dt;
      }
    },
    draw(ctx, project, cellSize) {
      for (const p of particles) {
        const fade = 1 - p.life / p.maxLife;
        const point = project(p.x, p.y);
        ctx.globalAlpha = Math.max(0, Math.min(1, fade)) * 0.9;
        ctx.fillStyle = p.color;
        const size = p.size * cellSize;
        if (p.shape === 'rect') {
          ctx.save();
          ctx.translate(point.x, point.y);
          ctx.rotate(p.rotation);
          ctx.fillRect(-size / 2, -size / 4, size, size / 2);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(point.x, point.y, Math.max(1, size / 2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
