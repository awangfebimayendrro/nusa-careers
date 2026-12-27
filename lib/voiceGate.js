// 16 kHz mono. Count samples rather than wall time so a busy tab cannot end speech.
export function pauseSeconds(text) {
  const words = text
    .trim()
    .toLowerCase()
    .replace(/[.,!?…]+$/, "");
  return /\b(dan|lalu|karena|misalnya|kemudian|jadi|kalau|yang|untuk|saya|eh|hmm|sebentar|and|because|then)$/.test(
    words,
  )
    ? 5.5
    : 3.2;
}
function rms(samples) {
  let power = 0;
  for (const v of samples) power += v * v;
  return Math.sqrt(power / samples.length);
}
// Use the quieter frames of the device check so a short mic test does not
// set the ambient threshold to the loudness of the user's voice.
export function calibration() {
  const levels = [];
  return {
    observe(samples) {
      levels.push(rms(samples));
      if (levels.length > 40) levels.shift();
    },
    floor() {
      if (levels.length < 5) return null;
      return [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.2)];
    },
  };
}
export function voiceGate(
  send,
  finished,
  partial = () => "",
  initialFloor = null,
) {
  const ambient = calibration();
  let peak = 0;
  const tail = [];
  let pending = [],
    speaking = false,
    quiet = 0,
    hot = 0,
    floor = initialFloor;
  function finish() {
    if (!speaking) return false;
    speaking = false;
    peak = 0;
    tail.length = 0;
    quiet = hot = 0;
    finished();
    send({ activityEnd: {} });
    return true;
  }
  const gate = (samples) => {
    const level = rms(samples);
    // A fan can start after calibration. Only adapt to a stable plateau
    // substantially quieter than this answer's peak, not a sustained vowel.
    if (speaking) {
      peak = Math.max(peak, level);
      tail.push(level);
      if (tail.length > 6) tail.shift();
      const high = Math.max(...tail);
      if (tail.length === 6 && high < peak * 0.5 && high <= Math.min(...tail) * 1.1)
        floor = Math.max(floor, high);
    }
    if (!speaking) {
      pending.push(samples.slice());
      if (pending.length > 6) pending.shift();
      if (floor === null) {
        ambient.observe(samples);
        floor = ambient.floor();
        if (floor === null) return;
      }
    }
    const voiced = level > Math.max(0.005, floor * (speaking ? 1.45 : 1.9));
    if (!speaking) {
      if (!voiced) floor = 0.9 * floor + 0.1 * level;
      hot = voiced ? hot + 1 : 0;
      if (hot < 2) return;
      speaking = true;
      peak = level;
      send({ activityStart: {} });
      for (const frame of pending) audio(frame);
      pending = [];
    } else audio(samples);
    quiet = voiced ? 0 : quiet + samples.length;
    if (quiet >= 16000 * pauseSeconds(partial())) {
      finish();
    }
  };
  gate.finish = finish;
  gate.speaking = () => speaking;
  return gate;
  function audio(frame) {
    const pcm = Int16Array.from(frame, (n) =>
      Math.max(-32768, Math.min(32767, n * 32767)),
    );
    send({
      audio: {
        mimeType: "audio/pcm;rate=16000",
        data: btoa(String.fromCharCode(...new Uint8Array(pcm.buffer))),
      },
    });
  }
}
