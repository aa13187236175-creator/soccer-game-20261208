// Pocket Pitch: every sound is synthesised with WebAudio — no audio files,
// no network. The context is created on the first user gesture; until then
// every call is a safe no-op.
export function createSoundBank() {
  let ctx = null;
  let muted = false;
  let cheerNodes = [];

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const audio = ensure();
    if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    try {
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audio.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
      amp.gain.setValueAtTime(gain, audio.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      osc.connect(amp).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + dur);
    } catch {
      /* audio is decoration; never break the game */
    }
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    try {
      const len = Math.floor(audio.sampleRate * dur);
      const buffer = audio.createBuffer(1, len, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.createBufferSource();
      src.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const amp = audio.createGain();
      amp.gain.setValueAtTime(gain, audio.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      src.connect(filter).connect(amp).connect(audio.destination);
      src.start();
    } catch {
      /* audio is decoration; never break the game */
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) cheerNodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } });
      cheerNodes = [];
      return muted;
    },
    click() {
      tone(660, 0.07, 'sine', 0.12);
    },
    kick(power) {
      noise(0.09, 0.25 + power * 0.3, 300);
      tone(140, 0.12, 'sine', 0.3, 55);
    },
    bounce() {
      tone(190, 0.06, 'sine', 0.1, 120);
    },
    whistle(long) {
      tone(2350, long ? 0.55 : 0.18, 'square', 0.07);
      setTimeout(() => tone(2350, long ? 0.55 : 0.18, 'square', 0.07), long ? 650 : 220);
      if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.07), 1350);
    },
    cheer() {
      noise(1.6, 0.32, 900);
      tone(520, 0.5, 'sine', 0.05, 780);
    },
    groan() {
      noise(0.9, 0.14, 500);
    },
  };
}
