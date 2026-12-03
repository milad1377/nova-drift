// The renderer: paints the world on a canvas scaled to the window. One screen
// with the score at the top, hulls (lives) in the top-left corner, the wave
// number top-right, and a game-over panel that shows the final score.
import { COMBO, FIELD, LIVES, PALETTE, FONT, PLAYER } from './config.js';
import { KIND_HUNTER, KIND_SPINNER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function formatScore(score) {
  return String(Math.floor(score)).padStart(6, '0');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    return scale;
  }

  function drawHeart(x, y, size, color, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 16, size / 16);
    ctx.beginPath();
    ctx.moveTo(8, 14);
    ctx.bezierCurveTo(0, 8, 0, 3, 4, 3);
    ctx.bezierCurveTo(6, 3, 8, 5, 8, 6);
    ctx.bezierCurveTo(8, 5, 10, 3, 12, 3);
    ctx.bezierCurveTo(16, 3, 16, 8, 8, 14);
    ctx.closePath();
    if (filled) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackground(state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.spaceTop);
    gradient.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Nebulae: soft coloured clouds that never move, for depth.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const nebula of state.nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      glow.addColorStop(0, nebula.color + '26');
      glow.addColorStop(1, nebula.color + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(nebula.x, nebula.y, nebula.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Stars: three parallax layers drifting slowly downward, twinkling.
    for (const star of state.stars) {
      const speed = 3 + star.layer * 5;
      const y = (star.y + state.time * speed) % FIELD.height;
      const alpha = 0.45 + 0.4 * Math.sin(state.time * 2 + star.twinkle);
      ctx.globalAlpha = Math.max(0.1, alpha);
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(star.x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShard(shard, time) {
    const pulse = 1 + 0.18 * Math.sin(time * 5 + shard.phase);
    const fade = shard.life < 2 ? Math.max(0.25, shard.life / 2) : 1;
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.scale(pulse, pulse);
    ctx.globalAlpha = fade;
    ctx.shadowColor = PALETTE.shard;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.shard;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(2.5, -2.5, 11, 0);
    ctx.quadraticCurveTo(2.5, 2.5, 0, 11);
    ctx.quadraticCurveTo(-2.5, 2.5, -11, 0);
    ctx.quadraticCurveTo(-2.5, -2.5, 0, -11);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff7dd';
    ctx.beginPath();
    ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPickup(pickup, time) {
    const bob = Math.sin(time * 3 + pickup.phase) * 4;
    const color = pickup.kind === 'shield' ? PALETTE.shield : PALETTE.magnet;
    ctx.save();
    ctx.translate(pickup.x, pickup.y + bob);
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    if (pickup.kind === 'shield') {
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(8, -5);
      ctx.lineTo(8, 2);
      ctx.quadraticCurveTo(8, 8, 0, 11);
      ctx.quadraticCurveTo(-8, 8, -8, 2);
      ctx.lineTo(-8, -5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, -2, 8, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.lineTo(-8, 6);
      ctx.moveTo(8, -2);
      ctx.lineTo(8, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRock(rock) {
    const rim = rock.kind === KIND_HUNTER ? PALETTE.rockHunter : rock.kind === KIND_SPINNER ? PALETTE.rockSpinner : PALETTE.rockDrifter;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const angle = (i / rock.verts.length) * Math.PI * 2;
      const radius = rock.radius * rock.verts[i];
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.rock;
    ctx.fill();
    ctx.shadowColor = rim;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // A hunter watches the comet with one red eye.
    if (rock.kind === KIND_HUNTER) {
      ctx.fillStyle = '#ff6b61';
      ctx.beginPath();
      ctx.arc(rock.radius * 0.3, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Spinners carry spikes.
    if (rock.kind === KIND_SPINNER) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * rock.radius * 0.7, Math.sin(angle) * rock.radius * 0.7);
        ctx.lineTo(Math.cos(angle) * rock.radius * 1.25, Math.sin(angle) * rock.radius * 1.25);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawPlayer(state, time) {
    const player = state.player;
    if (state.over) return;
    const blink = player.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // The tail: fading circles along the last positions.
    for (let i = 0; i < player.trail.length; i += 1) {
      const point = player.trail[i];
      const fraction = (i + 1) / player.trail.length;
      ctx.globalAlpha = fraction * 0.45;
      ctx.fillStyle = PALETTE.comet;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3 + fraction * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (blink) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(player.x, player.y);
    ctx.shadowColor = PALETTE.comet;
    ctx.shadowBlur = 26;
    ctx.fillStyle = PALETTE.comet;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.cometCore;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.shield) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.strokeStyle = PALETTE.shield;
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 6);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, PLAYER.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFloats(state) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `700 17px ${FONT}`;
    for (const float of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, float.life));
      ctx.fillStyle = float.color;
      ctx.fillText(float.text, float.x, float.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best) {
    // Hulls (lives) top-left.
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(30 + i * 30, 32, 20, '#ff5d7e', i < state.lives);
    }
    // Score top-centre.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(formatScore(state.score), FIELD.width / 2, 44);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('S C O R E', FIELD.width / 2, 62);
    // Combo bar under the score.
    if (state.combo > 1) {
      const width = 120;
      const fraction = Math.max(0, state.comboTimer / COMBO.window);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.fillRect(FIELD.width / 2 - width / 2, 72, width, 6);
      ctx.fillStyle = PALETTE.shard;
      ctx.fillRect(FIELD.width / 2 - width / 2, 72, width * fraction, 6);
      ctx.fillStyle = PALETTE.shard;
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 96);
    }
    // Wave number top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 28, 40);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('BEST ' + formatScore(Math.max(best, state.score)), FIELD.width - 28, 60);
    // Nova bombs bottom-left.
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.magnet;
    for (let i = 0; i < state.bombs; i += 1) {
      ctx.beginPath();
      ctx.arc(30 + i * 26, FIELD.height - 30, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1030';
      ctx.beginPath();
      ctx.arc(30 + i * 26, FIELD.height - 30, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.magnet;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('B — NOVA BOMB', 30 + state.bombs * 26 + 8, FIELD.height - 25);
    // Magnet timer bottom-right.
    if (state.magnet > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.magnet;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`MAGNET ${state.magnet.toFixed(0)}s`, FIELD.width - 28, FIELD.height - 25);
    }
    ctx.restore();
  }

  function drawWaveBanner(state) {
    if (state.waveBanner <= 0) return;
    const alpha = Math.min(1, state.waveBanner);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 52px ${FONT}`;
    ctx.shadowColor = PALETTE.nebulaViolet;
    ctx.shadowBlur = 30;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 40);
    ctx.restore();
  }

  function panel(width, height) {
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(142, 246, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    return { x, y };
  }

  function drawTitle(state, best) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = PALETTE.comet;
    ctx.shadowBlur = 34;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('NOVA DRIFT', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('Ride the comet. Eat the stars. Dodge the rocks.', FIELD.width / 2, 296);
    ctx.font = `500 17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('WASD / ARROWS or MOUSE to fly  ·  B for a nova bomb', FIELD.width / 2, 360);
    ctx.fillText('Chain shards for a combo  ·  Near misses pay extra  ·  3 hulls', FIELD.width / 2, 390);
    if (best > 0) {
      ctx.fillStyle = PALETTE.shard;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText('BEST  ' + formatScore(best), FIELD.width / 2, 436);
    }
    ctx.fillStyle = PALETTE.comet;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO FLY', FIELD.width / 2, 500);
    ctx.restore();
  }

  function drawPaused() {
    const { x, y } = panel(420, 170);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, y + 78);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 17px ${FONT}`;
    ctx.fillText('P or ESC to keep flying', FIELD.width / 2, y + 118);
    ctx.restore();
  }

  function drawOver(state, best) {
    const { x, y } = panel(560, 380);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, y + 84);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('THE FIELD CLAIMED ANOTHER COMET', FIELD.width / 2, y + 116);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(formatScore(state.score), FIELD.width / 2, y + 178);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, y + 202);
    ctx.fillStyle = PALETTE.shard;
    ctx.font = `700 18px ${FONT}`;
    const bestLine = state.score >= best && state.score > 0 ? `NEW BEST  ${formatScore(state.score)}` : `BEST  ${formatScore(best)}`;
    ctx.fillText(bestLine, FIELD.width / 2, y + 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 17px ${FONT}`;
    ctx.fillText(
      `Waves survived ${state.stats.waves}   ·   Shards eaten ${state.stats.shards}   ·   Near misses ${state.stats.nearMisses}`,
      FIELD.width / 2,
      y + 282,
    );
    ctx.fillStyle = PALETTE.comet;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', FIELD.width / 2, y + 334);
    ctx.restore();
  }

  function draw(state, screen, best) {
    fit();
    ctx.save();
    if (state.shake > 0.5) {
      const magnitude = state.shake * 0.5;
      ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
    }
    drawBackground(state);
    for (const shard of state.shards) drawShard(shard, state.time);
    for (const pickup of state.pickups) drawPickup(pickup, state.time);
    for (const rock of state.rocks) drawRock(rock);
    drawParticles(state);
    drawPlayer(state, state.time);
    drawFloats(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER) drawHud(state, best);
    if (screen === SCREEN_PLAY) drawWaveBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
    if (state.flash > 0) {
      ctx.save();
      ctx.globalAlpha = state.flash * 0.35;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
    }
  }

  return { draw };
}
