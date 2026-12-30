// Gentle Web Audio API chime + Android haptic vibration for Rest Timer completion (zero external audio files).

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export function primeTimerAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // ignore if browser blocks audio context before gesture
  }
}

export function playRestCompleteAlert() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([180, 90, 180, 90, 240]);
    }
  } catch {
    // ignore vibration errors on iOS
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const notes = [587.33, 739.99, 880]; // D5 -> F#5 -> A5 uplifting triad
    const start = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, start + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.22, start + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + idx * 0.14 + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + idx * 0.14);
      osc.stop(start + idx * 0.14 + 0.3);
    });
  } catch {
    // ignore if audio output is unavailable
  }
}
