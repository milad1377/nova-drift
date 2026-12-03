// All sound is synthesized with WebAudio: short blips for pickups, a thud for a
// hit, a shimmer for a near miss, and a quiet pentatonic pulse underneath. Nothing
// is loaded from a file, and everything here is a no-op until the first gesture
// creates the audio context (browsers forbid sound before that).
const MUSIC_NOTES = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
const MUSIC_PATTERN = [0, 2, 4, 3, 5, 4, 2, 1];

export function createAudio() {
  let context = null;
  let master = null;
  let musicTimer = null;
  let musicStep = 0;

  /** Create the context on a user gesture; safe to call any number of times. */
  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
  }

  function tone(freq, duration, type, gainValue, slideTo) {
    if (!context || !master) return;
    try {
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(freq, now);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(duration, gainValue, lowFreq) {
    if (!context || !master) return;
    try {
      const now = context.currentTime;
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowFreq;
      const gain = context.createGain();
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  /** A pickup blip that climbs in pitch with the combo. */
  function pickup(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 8));
    tone(base, 0.12, 'sine', 0.5);
    tone(base * 1.5, 0.1, 'sine', 0.25);
  }

  /** A hit: a low thud and a burst of noise. */
  function hit() {
    tone(140, 0.25, 'square', 0.5, 55);
    noise(0.22, 0.5, 900);
  }

  /** A shield block: a metallic ping instead of a thud. */
  function block() {
    tone(880, 0.16, 'triangle', 0.45, 1320);
    tone(1320, 0.12, 'sine', 0.25);
  }

  /** A near miss: a quick bright shimmer. */
  function nearMiss() {
    tone(1560, 0.09, 'sine', 0.22, 2340);
  }

  /** A new wave: a two-note fanfare. */
  function wave() {
    tone(392, 0.14, 'triangle', 0.4);
    setTimeout(() => tone(523.25, 0.2, 'triangle', 0.4), 130);
  }

  /** A nova bomb: a falling sweep and a soft boom. */
  function bomb() {
    tone(900, 0.5, 'sawtooth', 0.3, 90);
    noise(0.4, 0.4, 600);
  }

  /** Start the quiet background pulse; call once when a run begins. */
  function startMusic() {
    if (!context || musicTimer !== null) return;
    musicTimer = setInterval(() => {
      if (!context || context.state !== 'running') return;
      const note = MUSIC_NOTES[MUSIC_PATTERN[musicStep % MUSIC_PATTERN.length]];
      musicStep += 1;
      tone(note, 0.34, 'triangle', 0.07);
    }, 420);
  }

  /** Stop the background pulse (game over, title screen). */
  function stopMusic() {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return { ensure, pickup, hit, block, nearMiss, wave, bomb, startMusic, stopMusic };
}
