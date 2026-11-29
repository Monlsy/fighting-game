// Every sound is synthesised with WebAudio — no audio files, no network.
// A punch is a low thud, a block a metallic clink, a KO a deep boom, and a
// round starts with a bell. The context is created on the first key press
// or click, because browsers refuse audio before the player interacts.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gainValue, slideTo) {
    const audio = ensure();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, gainValue, lowFreq) {
    const audio = ensure();
    if (!audio) return;
    const now = audio.currentTime;
    const length = Math.max(1, Math.floor(audio.sampleRate * dur));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    /** Call from any key or click handler so the browser unlocks sound. */
    unlock() {
      ensure();
    },
    /** A punch landing: a low thud, deeper and longer the heavier the blow. */
    punch(kind) {
      if (kind === 'heavy') {
        tone(90, 0.22, 'sine', 0.9, 45);
        noise(0.16, 0.5, 900);
      } else if (kind === 'medium') {
        tone(120, 0.15, 'sine', 0.7, 60);
        noise(0.1, 0.35, 1200);
      } else {
        tone(160, 0.09, 'sine', 0.5, 80);
        noise(0.06, 0.25, 1600);
      }
    },
    /** A fist meeting a guard: a bright metallic clink. */
    block() {
      tone(1240, 0.08, 'square', 0.16, 900);
      tone(1860, 0.06, 'triangle', 0.12);
      noise(0.05, 0.2, 4200);
    },
    /** A punch that hits only air: a short whoosh. */
    whiff() {
      noise(0.09, 0.14, 700);
    },
    jump() {
      tone(300, 0.12, 'sine', 0.14, 520);
    },
    /** The bell that opens a round. */
    bell() {
      tone(880, 0.7, 'sine', 0.32);
      tone(1320, 0.55, 'sine', 0.16);
    },
    /** A KO: a deep boom that hangs in the air. */
    ko() {
      tone(70, 0.7, 'sine', 1, 30);
      tone(140, 0.4, 'triangle', 0.4, 50);
      noise(0.5, 0.5, 500);
    },
  };
}
