// The screenshot scenes behind ?shot=start|play|storm|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest shard, push away from rocks that get close), so the
// frame is what a short game really looks like and the same seed always gives the
// same frame. The end scene's pilot is reckless (it chases shards and never dodges),
// so it is caught out once the rocks speed up, as a hurried player is.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const STORM_SECONDS = 58;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
const DANGER_RADIUS = 190;

/**
 * The autopilot's thrust: toward the nearest shard, plus a push away from every
 * rock inside the danger radius (stronger the closer it is), plus a nudge back
 * inside when the comet nears a wall. `dodge` off means chase shards only; a
 * small radius means a sloppy pilot that only dodges at the last moment.
 */
function autopilot(state, dodge, dangerRadius = DANGER_RADIUS) {
  const player = state.player;
  let x = 0;
  let y = 0;
  let shard = null;
  let bestDistance = Infinity;
  for (const candidate of state.shards) {
    const distance = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      shard = candidate;
    }
  }
  if (shard) {
    x += (shard.x - player.x) / (bestDistance || 1);
    y += (shard.y - player.y) / (bestDistance || 1);
  }
  if (dodge) {
    for (const rock of state.rocks) {
      const dx = player.x - rock.x;
      const dy = player.y - rock.y;
      const distance = Math.hypot(dx, dy);
      if (distance < dangerRadius && distance > 1) {
        const weight = ((dangerRadius - distance) / dangerRadius) * 2.4;
        x += (dx / distance) * weight;
        y += (dy / distance) * weight;
      }
    }
    const edge = 70;
    if (player.x < edge) x += (edge - player.x) / edge;
    if (player.x > FIELD.width - edge) x -= (player.x - (FIELD.width - edge)) / edge;
    if (player.y < edge) y += (edge - player.y) / edge;
    if (player.y > FIELD.height - edge) y -= (player.y - (FIELD.height - edge)) / edge;
  }
  const length = Math.hypot(x, y);
  if (length < 0.01) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

function runFor(world, seconds, dodge, dangerRadius) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, dodge, dangerRadius), false) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play, storm or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'storm' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // One hull and a good pilot: it plays a real run for a while, then one
    // mistake ends it. If it somehow survives the long run, a reckless pilot
    // finishes the job, so the scene always ends on the game-over panel.
    world.state.lives = 1;
    runFor(world, 180, true);
    if (world.state.lives > 0) runFor(world, END_LIMIT_SECONDS - 180, false);
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  runFor(world, name === 'storm' ? STORM_SECONDS : PLAY_SECONDS, true);
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
