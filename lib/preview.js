import { api } from "./browser";
export async function preview(job, plan) {
  const ctx = new AudioContext();
  let ws,
    next = 0,
    timer;
  try {
    const { token } = await api("sample", { job, plan });
    ws = new WebSocket(
      "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" +
        encodeURIComponent(token),
    );
    await new Promise((resolve, reject) => {
      const fail = () => reject(Error("Pratinjau suara gagal."));
      timer = setTimeout(fail, 30000);
      ws.onerror = fail;
      ws.onopen = () =>
        ws.send(JSON.stringify({ setup: { model: "models/gemini-live-1" } }));
      ws.onmessage = async (e) => {
        try {
          const m = JSON.parse(
            typeof e.data === "string" ? e.data : await e.data.text(),
          );
          if (m.setupComplete)
            ws.send(
              JSON.stringify({ realtimeInput: { text: "Bacakan pembuka." } }),
            );
          for (const part of m.serverContent?.modelTurn?.parts || []) {
            if (!part.inlineData) continue;
            const pcm = new Int16Array(
              Uint8Array.from(atob(part.inlineData.data), (x) =>
                x.charCodeAt(0),
              ).buffer,
            );
            const src = ctx.createBufferSource();
            src.buffer = ctx.createBuffer(1, pcm.length, 24000);
            src.buffer
              .getChannelData(0)
              .set(Float32Array.from(pcm, (x) => x / 32768));
            src.connect(ctx.destination);
            next = Math.max(next, ctx.currentTime);
            src.start(next);
            next += src.buffer.duration;
          }
          if (m.serverContent?.turnComplete) {
            if (!next) return fail();
            setTimeout(resolve, 100 + 1000 * (next - ctx.currentTime));
          }
        } catch {
          fail();
        }
      };
    });
  } finally {
    clearTimeout(timer);
    ws?.close();
    await ctx.close();
  }
}
