// Sunset Apex GP — the sound: a synthesized engine, a skid, and the start and
// lap beeps, all made with WebAudio oscillators. No audio files, no network.

/** The sound engine: created lazily on the first user gesture, so browsers allow it. */
export function createAudio() {
  return {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    skidGain: null,
    skidSource: null,
    started: false,
  };
}

/** Build the audio graph on the first gesture that allows sound. */
function ensureAudio(audio) {
  if (audio.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    audio.ctx = new Ctx();
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engineOsc.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engineOsc.start();
    // Skid: looped filtered noise, silent until a drift.
    const buffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    audio.skidSource = audio.ctx.createBufferSource();
    audio.skidSource.buffer = buffer;
    audio.skidSource.loop = true;
    const skidFilter = audio.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 900;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSource.connect(skidFilter);
    skidFilter.connect(audio.skidGain);
    audio.skidGain.connect(audio.ctx.destination);
    audio.skidSource.start();
    return true;
  } catch {
    return false;
  }
}

/** Resume the context after a gesture; browsers start it suspended. */
export function unlockAudio(audio) {
  if (!ensureAudio(audio)) return;
  if (audio.ctx.state === 'suspended') void audio.ctx.resume();
}

/** The engine note follows the speed; the skid follows the drift. */
export function updateEngineSound(audio, speedRatio, drifting, offroad, racing) {
  if (!audio.ctx || audio.muted) {
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
    return;
  }
  const target = racing ? 0.045 + speedRatio * 0.05 : 0;
  audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  audio.engineOsc.frequency.setTargetAtTime(58 + speedRatio * 190 + (offroad ? 12 : 0), audio.ctx.currentTime, 0.08);
  const skid = drifting && racing ? 0.05 : 0;
  audio.skidGain.gain.setTargetAtTime(skid, audio.ctx.currentTime, 0.05);
}

/** One short beep: the start lights, a lap, or the finish fanfare. */
export function beep(audio, frequency = 880, seconds = 0.12, when = 0) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = frequency;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

/** The three start lights, each with a beep, then a higher GO beep. */
export function countdownBeeps(audio, lights) {
  beep(audio, 440, 0.1, 0);
  beep(audio, 440, 0.1, 0.8);
  beep(audio, 440, 0.1, 1.6);
  beep(audio, 880, 0.35, 2.4);
  void lights;
}

/** A little two-note chime for a lap, and a four-note fanfare for the finish. */
export function lapChime(audio) {
  beep(audio, 660, 0.1, 0);
  beep(audio, 880, 0.16, 0.1);
}

export function finishFanfare(audio) {
  beep(audio, 523, 0.14, 0);
  beep(audio, 659, 0.14, 0.14);
  beep(audio, 784, 0.14, 0.28);
  beep(audio, 1047, 0.4, 0.42);
}
