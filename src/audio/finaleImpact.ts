/**
 * Ultra-subtle, non-musical physical cinema sound design for the Secret Finale.
 * Uses filtered acoustic noise & sub-bass air displacement only (zero musical notes/melodies).
 * Strictly silent until the user has interacted with the page (never triggers autoplay warnings).
 */

let sharedCtx: AudioContext | null = null;
let unlockBound = false;

function getAudioContextConstructor(): (typeof AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function unlockAudioContext(): void {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return;
  try {
    if (!sharedCtx) {
      sharedCtx = new Ctor();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {
        // Ignore browser gesture restrictions silently
      });
    }
  } catch {
    // Graceful no-op on restricted environments
  }
}

/**
 * Registers lightweight one-time gesture listeners so AudioContext unlocks only
 * after a genuine user click/tap/keypress (zero console warnings on page load).
 */
export function initFinaleAudioUnlock(): void {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;

  const onGesture = () => {
    unlockAudioContext();
    if (sharedCtx && sharedCtx.state === 'running') {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      window.removeEventListener('touchend', onGesture);
    }
  };

  window.addEventListener('pointerdown', onGesture, { passive: true });
  window.addEventListener('keydown', onGesture, { passive: true });
  window.addEventListener('touchend', onGesture, { passive: true });
}

/**
 * Plays a warm, restrained cinema air-compression thump when the Secret Finale unveils.
 * Zero musical pitch — built purely from low-pass swept brown noise + muted sub-air impulse.
 */
export function playFinaleSubImpact(): void {
  if (!sharedCtx || sharedCtx.state !== 'running') return;

  try {
    const ctx = sharedCtx;
    const now = ctx.currentTime;

    // 1. Cushioned air-displacement noise puff (brown-weighted noise through sweeping 240Hz -> 48Hz LPF)
    const duration = 0.58;
    const frameCount = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 3.2;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.Q.setValueAtTime(0.85, now);
    noiseFilter.frequency.setValueAtTime(240, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(46, now + 0.44);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.18, now + 0.022);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseSrc.start(now);
    noiseSrc.stop(now + duration + 0.02);

    // 2. Deep tactile cinema sub-thump (strictly low-passed below 90Hz so it feels like air weight, never a musical note)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(64, now);
    subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.36);

    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(88, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.16, now + 0.016);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.45);
  } catch {
    // Silent fallback
  }
}

/**
 * Plays a whisper-subtle 14ms horology crown micro-click when focusing an orbiting 3D emblem.
 */
export function playOrbitDetentTick(): void {
  if (!sharedCtx || sharedCtx.state !== 'running') return;

  try {
    const ctx = sharedCtx;
    const now = ctx.currentTime;
    const duration = 0.018;
    const frameCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      const env = Math.pow(1 - i / frameCount, 2.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, now);
    filter.Q.setValueAtTime(2.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.005);
  } catch {
    // Silent fallback
  }
}
