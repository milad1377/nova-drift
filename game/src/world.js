// The world: one comet, falling rocks, star shards, pickups, particles and
// floating score text. A run is waves of rocks that get faster and denser; the
// comet eats shards to build a combo, and rocks that brush past without touching
// pay a near-miss bonus. Three hulls; a hit costs one (a shield ring absorbs it
// instead), and a nova bomb clears the field.
import {
  COMBO,
  FIELD,
  LIVES,
  MAX_BOMBS,
  NEAR_MISS,
  PICKUP,
  PLAYER,
  ROCK,
  SHARD,
  WAVE,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_SHARD = 8;
export const EVENT_NEAR = 16;
export const EVENT_PICKUP = 32;
export const EVENT_BOMB = 64;
export const EVENT_BLOCK = 128;

export const KIND_DRIFTER = 'drifter';
export const KIND_SPINNER = 'spinner';
export const KIND_HUNTER = 'hunter';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    lives: LIVES,
    wave: 1,
    waveTime: 0,
    waveBanner: 0,
    combo: 0,
    comboTimer: 0,
    bombs: 1,
    shield: false,
    magnet: 0,
    over: false,
    shake: 0,
    flash: 0,
    player: null,
    rocks: [],
    shards: [],
    pickups: [],
    particles: [],
    floats: [],
    stars: [],
    nebulae: [],
    stats: { shards: 0, nearMisses: 0, waves: 1, bombsUsed: 0 },
  };
  let rockTimer = 0.8;
  let shardTimer = 0.4;
  let pickupTimer = PICKUP.interval;

  function makeStars() {
    const stars = [];
    for (let i = 0; i < 150; i += 1) {
      stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        size: 0.6 + random() * 1.8,
        layer: 1 + Math.floor(random() * 3),
        twinkle: random() * Math.PI * 2,
      });
    }
    return stars;
  }

  function makeNebulae() {
    const colors = ['#ff5da2', '#7b5cff', '#2ee6c8', '#5b8cff'];
    const nebulae = [];
    for (let i = 0; i < 5; i += 1) {
      nebulae.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        radius: 160 + random() * 220,
        color: colors[i % colors.length],
      });
    }
    return nebulae;
  }

  function resetPlayer() {
    state.player = {
      x: FIELD.width / 2,
      y: FIELD.height * 0.62,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      invuln: 0,
      trail: [],
    };
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.waveTime = 0;
    state.waveBanner = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.bombs = 1;
    state.shield = false;
    state.magnet = 0;
    state.over = false;
    state.shake = 0;
    state.flash = 0;
    state.rocks = [];
    state.shards = [];
    state.pickups = [];
    state.particles = [];
    state.floats = [];
    state.stars = makeStars();
    state.nebulae = makeNebulae();
    state.stats = { shards: 0, nearMisses: 0, waves: 1, bombsUsed: 0 };
    rockTimer = 0.8;
    shardTimer = 0.4;
    pickupTimer = PICKUP.interval;
    resetPlayer();
  }

  function rockSpeed() {
    return Math.min(ROCK.maxSpeed, ROCK.speed + ROCK.speedPerWave * (state.wave - 1));
  }

  function rockInterval() {
    return Math.max(ROCK.minInterval, ROCK.interval * Math.pow(ROCK.intervalScale, state.wave - 1));
  }

  function pickKind() {
    const roll = random();
    if (state.wave >= ROCK.hunterFromWave && roll < ROCK.hunterChance) return KIND_HUNTER;
    if (roll < ROCK.hunterChance + ROCK.spinnerChance) return KIND_SPINNER;
    return KIND_DRIFTER;
  }

  function spawnRock() {
    const kind = pickKind();
    const radius = ROCK.minRadius + random() * (ROCK.maxRadius - ROCK.minRadius);
    const speed = rockSpeed() * (0.85 + random() * 0.4);
    // Enter from a random edge, aimed at a random point inside the field.
    const edge = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = random() * FIELD.width;
      y = -radius - 8;
    } else if (edge === 1) {
      x = FIELD.width + radius + 8;
      y = random() * FIELD.height;
    } else if (edge === 2) {
      x = random() * FIELD.width;
      y = FIELD.height + radius + 8;
    } else {
      x = -radius - 8;
      y = random() * FIELD.height;
    }
    const targetX = FIELD.width * (0.15 + random() * 0.7);
    const targetY = FIELD.height * (0.15 + random() * 0.7);
    const dx = targetX - x;
    const dy = targetY - y;
    const length = Math.hypot(dx, dy) || 1;
    const verts = [];
    const points = 9 + Math.floor(random() * 4);
    for (let i = 0; i < points; i += 1) verts.push(0.72 + random() * 0.42);
    state.rocks.push({
      x,
      y,
      vx: (dx / length) * speed,
      vy: (dy / length) * speed,
      radius,
      rot: random() * Math.PI * 2,
      spin: (random() - 0.5) * (kind === KIND_SPINNER ? 5.2 : 1.6),
      kind,
      verts,
      nearMissed: false,
    });
  }

  function spawnShard() {
    state.shards.push({
      x: 40 + random() * (FIELD.width - 80),
      y: 60 + random() * (FIELD.height - 140),
      vx: (random() - 0.5) * 24,
      vy: (random() - 0.5) * 24,
      radius: SHARD.radius,
      life: SHARD.lifetime,
      maxLife: SHARD.lifetime,
      phase: random() * Math.PI * 2,
    });
  }

  function spawnPickup() {
    const kind = random() < 0.5 ? 'shield' : 'magnet';
    state.pickups.push({
      x: 60 + random() * (FIELD.width - 120),
      y: -30,
      vy: 46,
      kind,
      life: 12,
      phase: random() * Math.PI * 2,
    });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const power = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        life: 0.45 + random() * 0.5,
        maxLife: 0.95,
        size: 1.5 + random() * 3,
        color,
      });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, life: 1.1, color });
    if (state.floats.length > 24) state.floats.shift();
  }

  function collectShard(shard, index) {
    state.shards.splice(index, 1);
    state.combo = state.comboTimer > 0 ? Math.min(COMBO.max, state.combo + 1) : 1;
    state.comboTimer = COMBO.window;
    const points = SHARD.points * state.combo;
    state.score += points;
    state.stats.shards += 1;
    addFloat(shard.x, shard.y - 14, `+${points}`, '#ffd166');
    burst(shard.x, shard.y, '#ffd166', 8, 130);
    return EVENT_SHARD;
  }

  function collectPickup(pickup, index) {
    state.pickups.splice(index, 1);
    if (pickup.kind === 'shield') {
      state.shield = true;
      addFloat(pickup.x, pickup.y - 14, 'SHIELD UP', '#4fc3f7');
    } else {
      state.magnet = PICKUP.magnetSeconds;
      addFloat(pickup.x, pickup.y - 14, 'MAGNET 8s', '#c77dff');
    }
    burst(pickup.x, pickup.y, pickup.kind === 'shield' ? '#4fc3f7' : '#c77dff', 10, 120);
    return EVENT_PICKUP;
  }

  function hitRock(rock, index) {
    state.rocks.splice(index, 1);
    burst(state.player.x, state.player.y, '#ff5d5d', 26, 260);
    burst(rock.x, rock.y, '#ff5d8f', 14, 200);
    state.shake = 16;
    state.flash = 0.55;
    state.combo = 0;
    state.comboTimer = 0;
    if (state.shield) {
      state.shield = false;
      state.player.invuln = 1.0;
      addFloat(state.player.x, state.player.y - 26, 'SHIELD DOWN', '#4fc3f7');
      return EVENT_BLOCK;
    }
    state.lives -= 1;
    state.player.invuln = PLAYER.invulnerable;
    if (state.lives <= 0) {
      state.over = true;
      burst(state.player.x, state.player.y, '#8ef6ff', 60, 340);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  /**
   * Fire a nova bomb: every rock on the field shatters at once. Returns the
   * event bits, or 0 when there is no bomb left or the run is over.
   */
  function bomb() {
    if (state.over || state.bombs <= 0) return 0;
    state.bombs -= 1;
    state.stats.bombsUsed += 1;
    for (const rock of state.rocks) burst(rock.x, rock.y, '#c77dff', 10, 220);
    state.rocks = [];
    state.flash = 1;
    state.shake = 14;
    return EVENT_BOMB;
  }

  function stepPlayer(dt, control) {
    const player = state.player;
    player.vx += control.x * PLAYER.accel * dt;
    player.vy += control.y * PLAYER.accel * dt;
    const drag = Math.exp(-PLAYER.drag * dt);
    player.vx *= drag;
    player.vy *= drag;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x = clamp(player.x + player.vx * dt, PLAYER.radius, FIELD.width - PLAYER.radius);
    player.y = clamp(player.y + player.vy * dt, PLAYER.radius, FIELD.height - PLAYER.radius);
    if (speed > 24) player.angle = Math.atan2(player.vy, player.vx);
    if (player.invuln > 0) player.invuln -= dt;
    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > PLAYER.trail) player.trail.shift();
  }

  function stepRocks(dt) {
    const player = state.player;
    for (let i = state.rocks.length - 1; i >= 0; i -= 1) {
      const rock = state.rocks[i];
      if (rock.kind === KIND_HUNTER) {
        // Hunters bend their course toward the comet, but only a little.
        const dx = player.x - rock.x;
        const dy = player.y - rock.y;
        const length = Math.hypot(dx, dy) || 1;
        const turn = 1.35 * dt;
        rock.vx += (dx / length) * rockSpeed() * turn;
        rock.vy += (dy / length) * rockSpeed() * turn;
        const speed = Math.hypot(rock.vx, rock.vy);
        const cap = rockSpeed() * 1.05;
        if (speed > cap) {
          rock.vx = (rock.vx / speed) * cap;
          rock.vy = (rock.vy / speed) * cap;
        }
      }
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      const margin = rock.radius + 60;
      if (rock.x < -margin || rock.x > FIELD.width + margin || rock.y < -margin || rock.y > FIELD.height + margin) {
        state.rocks.splice(i, 1);
      }
    }
  }

  function stepShards(dt) {
    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const shard = state.shards[i];
      shard.life -= dt;
      if (shard.life <= 0) {
        state.shards.splice(i, 1);
        continue;
      }
      if (state.magnet > 0) {
        const dx = state.player.x - shard.x;
        const dy = state.player.y - shard.y;
        const distance = Math.hypot(dx, dy);
        if (distance < PICKUP.magnetRadius && distance > 1) {
          shard.vx += (dx / distance) * 900 * dt;
          shard.vy += (dy / distance) * 900 * dt;
        }
      }
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      shard.x = clamp(shard.x, 20, FIELD.width - 20);
      shard.y = clamp(shard.y, 20, FIELD.height - 20);
    }
  }

  function stepPickups(dt) {
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = state.pickups[i];
      pickup.life -= dt;
      pickup.y += pickup.vy * dt;
      if (pickup.life <= 0 || pickup.y > FIELD.height + 40) state.pickups.splice(i, 1);
    }
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const particle = state.particles[i];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.exp(-1.6 * dt);
      particle.vy *= Math.exp(-1.6 * dt);
      if (particle.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const float = state.floats[i];
      float.life -= dt;
      float.y -= 34 * dt;
      if (float.life <= 0) state.floats.splice(i, 1);
    }
  }

  function checkCollisions() {
    const player = state.player;
    let events = 0;
    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const shard = state.shards[i];
      const dx = shard.x - player.x;
      const dy = shard.y - player.y;
      if (dx * dx + dy * dy < SHARD.collectRadius * SHARD.collectRadius) events |= collectShard(shard, i);
    }
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = state.pickups[i];
      const dx = pickup.x - player.x;
      const dy = pickup.y - player.y;
      if (dx * dx + dy * dy < 32 * 32) events |= collectPickup(pickup, i);
    }
    for (let i = state.rocks.length - 1; i >= 0; i -= 1) {
      const rock = state.rocks[i];
      const dx = rock.x - player.x;
      const dy = rock.y - player.y;
      const distance = Math.hypot(dx, dy);
      const touch = PLAYER.radius + rock.radius;
      if (distance < touch) {
        if (player.invuln > 0) continue;
        events |= hitRock(rock, i);
        if (state.over) return events;
        continue;
      }
      if (!rock.nearMissed && distance < touch + NEAR_MISS.gap) {
        rock.nearMissed = true;
        const points = NEAR_MISS.points * Math.max(1, state.combo);
        state.score += points;
        state.stats.nearMisses += 1;
        addFloat(player.x, player.y - 30, `NEAR MISS +${points}`, '#8ef6ff');
        events |= EVENT_NEAR;
      }
    }
    return events;
  }

  /**
   * Advance the world one fixed step. `control` is the thrust direction
   * ({x, y}, each -1..1). In attract mode the comet drifts on its own, rocks
   * drift by, and nothing scores or kills. Returns the event bits of the step.
   */
  function step(dt, control, attract) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 42 * dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - 2.4 * dt);
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.magnet > 0) state.magnet -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    let events = 0;
    if (attract) {
      const angle = state.time * 0.45;
      const target = {
        x: FIELD.width / 2 + Math.cos(angle) * 300,
        y: FIELD.height / 2 + Math.sin(angle * 1.3) * 150,
      };
      const dx = target.x - state.player.x;
      const dy = target.y - state.player.y;
      const length = Math.hypot(dx, dy) || 1;
      stepPlayer(dt, { x: dx / length, y: dy / length });
      rockTimer -= dt;
      if (rockTimer <= 0) {
        spawnRock();
        rockTimer = rockInterval() * 1.6;
      }
      stepRocks(dt);
      stepParticles(dt);
      return 0;
    }

    if (state.over) {
      stepParticles(dt);
      return 0;
    }

    state.waveTime += dt;
    if (state.waveTime >= WAVE.seconds && state.wave < WAVE.max) {
      state.wave += 1;
      state.waveTime = 0;
      state.waveBanner = 2.4;
      state.bombs = Math.min(MAX_BOMBS, state.bombs + 1);
      state.stats.waves = state.wave;
      events |= EVENT_WAVE;
    }

    stepPlayer(dt, control);
    rockTimer -= dt;
    if (rockTimer <= 0) {
      spawnRock();
      rockTimer = rockInterval() * (0.75 + random() * 0.5);
    }
    shardTimer -= dt;
    if (shardTimer <= 0) {
      spawnShard();
      shardTimer = SHARD.interval * (0.8 + random() * 0.5);
    }
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnPickup();
      pickupTimer = PICKUP.interval * (0.9 + random() * 0.4);
    }
    stepRocks(dt);
    stepShards(dt);
    stepPickups(dt);
    stepParticles(dt);
    events |= checkCollisions();
    return events;
  }

  reset();
  return { state, reset, step, bomb };
}
