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
export function voiceGate(send, finished, partial = () => "") {
  let pending = [],
    speaking = false,
    quiet = 0,
    hot = 0,
    floor = 0.001;
  return (samples) => {
    let power = 0;
    for (const v of samples) power += v * v;
    const level = Math.sqrt(power / samples.length);
    const voiced = level > Math.max(0.005, floor * 3);
    if (!speaking) {
      pending.push(samples.slice());
      if (pending.length > 6) pending.shift();
      if (!voiced) floor = 0.94 * floor + 0.06 * level;
      hot = voiced ? hot + 1 : 0;
      if (hot < 2) return;
      speaking = true;
      send({ activityStart: {} });
      for (const frame of pending) audio(frame);
      pending = [];
    } else audio(samples);
    quiet = voiced ? 0 : quiet + samples.length;
    if (quiet >= 16000 * pauseSeconds(partial())) {
      speaking = false;
      quiet = hot = 0;
      finished();
      send({ activityEnd: {} });
    }
  };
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
