import { calibration, voiceGate } from "./voiceGate.js";
import { transcript } from "./transcript.js";
import { bindCaptions } from "./captions.js";

export function attachCall(api, jobId, finish) {
  const $ = (id) => document.getElementById(id),
    box = $("call"),
    video = $("camera"),
    check = $("check"),
    start = $("start"),
    hang = $("hang"),
    say = (t) => ($("state").textContent = t);
  const ambient = calibration();
  const done = document.createElement("button");
  done.type = "button";
  done.id = "finish-answer";
  done.textContent = "Selesai menjawab";
  done.hidden = done.disabled = true;
  hang.before(done);
  done.onclick = () => {
    if (!ended && active && listening && ws?.readyState === 1) gate.finish();
  };
  let topics = [],
    index = 0,
    listening = false,
    gate,
    complete = false,
    closingNow = false,
    discard = false;
  function send(realtimeInput) {
    ws.send(JSON.stringify({ realtimeInput }));
  }
  function afterSpeech() {
    listening = false;
    done.hidden = done.disabled = true;
    index++;
    discard = index >= topics.length;
    $("speaker").textContent = "Memproses jawaban…";
  }
  function drained() {
    if (!complete || playing.size || ended) return;
    complete = false;
    if (closingNow) {
      end("Wawancara selesai");
      return;
    }
    log.listen(index, questionAt);
    questionAt = undefined;
    gate = voiceGate(send, afterSpeech, () => log.partial(), ambient.floor());
    done.hidden = false;
    done.disabled = true;
    listening = true;
    $("speaker").textContent = "Pewawancara AI · menunggu jawaban";
  }
  const candidateCaption = bindCaptions($);
  function subtitle(who, words) {
    $("speaker").textContent = who;
    $("caption").textContent = words;
    $("caption").scrollTop = $("caption").scrollHeight;
  }
  const log = transcript(),
    turns = log.turns;
  let media,
    ctx,
    mix,
    mic,
    rec,
    ws,
    node,
    call,
    clips = [],
    ended = false,
    deadline,
    clock,
    next = 0,
    playing = new Set(),
    active = false,
    started = false,
    stopTimer;
  async function post(op, extra = {}) {
    return api(op, { job: jobId, call, ...extra });
  }
  function interrupt() {
    clearTimeout(stopTimer);
    complete = false;
    for (const src of playing) src.stop();
    playing.clear();
    next = ctx.currentTime;
  }
  let recordedAt = 0,
    questionAt;
  function play(b64) {
    questionAt ??= Math.max(0, (performance.now() - recordedAt) / 1000);
    const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
      pcm = new Int16Array(raw.buffer);
    const buf = ctx.createBuffer(1, pcm.length, 24000);
    buf.getChannelData(0).set(Float32Array.from(pcm, (n) => n / 32768));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.connect(mix);
    playing.add(src);
    $("speaker").textContent = "Pewawancara AI sedang berbicara";
    src.onended = () => {
      playing.delete(src);
      drained();
    };
    next = Math.max(ctx.currentTime, next);
    src.start(next);
    next += buf.duration;
  }
  function collect() {
    log.commit();
  }
  function release() {
    media?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    node?.disconnect();
    mic?.disconnect();
    ctx?.close().catch(() => {});
  }
  function player() {
    const panel = document.createElement("div");
    if (!clips.length) {
      panel.textContent = "Tidak ada video yang berhasil direkam.";
      return panel;
    }
    const url = URL.createObjectURL(new Blob(clips, { type: "video/webm" }));
    const v = document.createElement("video");
    v.controls = true;
    v.src = url;
    v.playsInline = true;
    const a = document.createElement("a");
    a.href = url;
    a.download = "Wawancara-practice.webm";
    a.className = "btn";
    a.textContent = "Unduh rekaman pribadi";
    panel.append(
      v,
      a,
      document.createTextNode(
        "Simpan sebelum halaman ditutup atau dimuat ulang. Hanya Anda yang dapat memutar rekaman di tab ini.",
      ),
    );
    return panel;
  }
  async function end(reason) {
    if (ended) return;
    ended = true;
    done.hidden = done.disabled = true;
    $("speaker").textContent = "Sesi berakhir";
    active = false;
    clearTimeout(clock);
    clearTimeout(stopTimer);
    hang.hidden = true;
    ws?.close();
    collect();
    say(reason + " · Menyiapkan video pribadi…");
    if (rec?.state === "recording")
      await new Promise((resolve) => {
        rec.onstop = resolve;
        rec.stop();
      });
    release();
    if (!call) {
      say(reason);
      return;
    }
    const privateVideo = player();
    box.append(privateVideo);
    try {
      if (!turns.length) {
        await post("end");
        say("Panggilan berakhir. Tidak ada transkrip untuk dinilai.");
        return;
      }
      say("Menyiapkan hasil penilaian AI…");
      const result = await post("finish", { turns: turns.slice(0, 80) });
      if (!result.done) throw Error("Hasil belum tersedia.");
      finish(result, privateVideo);
    } catch (e) {
      say("Sesi berakhir. " + e.message);
    }
  }
  let resume = "",
    socketURL = "",
    reconnecting = false;
  function connect(handle = "") {
    const socket = (ws = new WebSocket(socketURL));
    socket.binaryType = "arraybuffer";
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          setup: {
            model: "models/gemini-live-1",
            ...(handle ? { sessionResumption: { handle } } : {}),
          },
        }),
      );
    socket.onmessage = (e) => {
      if (socket !== ws) return;
      try {
        receive(
          JSON.parse(
            typeof e.data === "string"
              ? e.data
              : new TextDecoder().decode(e.data),
          ),
        );
      } catch {
        end("Format suara bermasalah");
      }
    };
    socket.onclose = () => {
      if (socket !== ws || ended) return;
      done.disabled = true;
      active = false;
      if (!resume || reconnecting) {
        end("Koneksi Live berakhir");
        return;
      }
      reconnecting = true;
      say("Menyambung kembali · tunggu sebelum bicara");
      setTimeout(() => {
        if (!ended) connect(resume);
      }, 700);
    };
    setTimeout(() => {
      if (socket === ws && !active && !ended)
        end("Pewawancara tidak merespons");
    }, 30000);
  }
  function receive(msg) {
    if (ended) return;
    if (
      msg.sessionResumptionUpdate?.resumable &&
      msg.sessionResumptionUpdate.newHandle
    )
      resume = msg.sessionResumptionUpdate.newHandle;
    if (msg.goAway && resume) {
      active = false;
      ws.close();
      return;
    }
    if (msg.setupComplete) {
      active = true;
      say("● Merekam · Interview");
      if (reconnecting) {
        reconnecting = false;
        resume = "";
        return;
      }
      send({ activityStart: {} });
      send({
        text:
          index < 0
            ? "OPEN"
            : "Speak the opening and ask the first interview question.",
      });
      send({ activityEnd: {} });
      return;
    }
    const s = msg.serverContent;
    if (!s) return;
    if (s.inputTranscription?.text) {
      const answer = log.candidate(s.inputTranscription.text);
      candidateCaption(answer, listening);
    }
    // No model audio may enter the speakers or the recording during the candidate's turn.
    if (listening) return;
    if (discard) {
      if (s.turnComplete) {
        discard = false;
        closingNow = true;
        send({ activityStart: {} });
        send({ text: "CLOSE" });
        send({ activityEnd: {} });
      }
      return;
    }
    if (s.interrupted) {
      interrupt();
      return;
    }
    if (s.outputTranscription?.text) {
      subtitle(
        "Pewawancara AI sedang berbicara",
        log.model(s.outputTranscription.text),
      );
    }
    for (const p of s.modelTurn?.parts || [])
      if (p.inlineData?.data) play(p.inlineData.data);
    if (s.turnComplete) {
      complete = true;
      drained();
    }
  }
  check.onclick = async () => {
    check.disabled = true;
    try {
      if (
        !window.MediaRecorder ||
        !MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
      )
        throw Error("Gunakan Chrome dengan dukungan WebM.");
      ctx = new AudioContext({ sampleRate: 16000 });
      await ctx.resume();
      media = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 20 },
        },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      video.srcObject = media;
      await video.play();
      mic = ctx.createMediaStreamSource(media);
      mix = ctx.createMediaStreamDestination();
      mic.connect(mix);
      node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (e) => {
        const data = e.inputBuffer.getChannelData(0);
        $("meter").value = Math.min(100, Math.max(...data.map(Math.abs)) * 300);
        if (!started) ambient.observe(data);
        if (active && listening && ws.readyState === 1) {
          gate(data);
          done.disabled = !listening || !gate.speaking();
        }
      };
      mic.connect(node);
      node.connect(ctx.destination);
      rec = new MediaRecorder(
        new MediaStream([
          ...media.getVideoTracks(),
          ...mix.stream.getAudioTracks(),
        ]),
        {
          mimeType: "video/webm;codecs=vp8,opus",
          videoBitsPerSecond: 650000,
          audioBitsPerSecond: 64000,
        },
      );
      rec.ondataavailable = (e) => {
        if (e.data.size) clips.push(e.data);
      };
      rec.onerror = () => end("Perekaman gagal");
      for (const t of media.getTracks())
        t.onended = () => end("Perangkat terputus");
      say("Perangkat siap · Belum merekam");
      check.hidden = true;
      start.disabled = !$("consent").checked;
    } catch (e) {
      release();
      check.disabled = false;
      say("Periksa izin perangkat. " + e.message);
    }
  };
  $("consent").onchange = () =>
    (start.disabled = !rec || !$("consent").checked || started);
  start.onclick = async () => {
    if (started || !$("consent").checked || ended) return;
    started = true;
    start.disabled = true;
    say("Menghubungkan ke Interview…");
    try {
      await ctx.resume();
      const data = await post("start", { record: 1 });
      topics = data.topics;
      index = data.checkAudio ? -1 : 0;
      call = data.call;
      if (!call || !data.token) throw Error("Token Live tidak tersedia.");
      if (ended) return;
      deadline = data.until * 1000;
      $("guide").innerHTML =
        "<h3>Wawancara berlangsung</h3><p>Dengarkan pertanyaan dan jawab langsung. Anda dapat menyela. Jaga kamera dan mikrofon tetap aktif hingga selesai.</p>";
      $("setup").hidden = true;
      hang.hidden = false;
      recordedAt = performance.now();
      rec.start(2500);
      clock = setTimeout(
        () => end("Wawancara berakhir"),
        Math.max(0, deadline - Date.now()),
      );
      socketURL =
        "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" +
        encodeURIComponent(data.token);
      connect();
    } catch (e) {
      if (call) end(e.message);
      else {
        started = false;
        start.disabled = false;
        say(e.message);
      }
    }
  };
  hang.onclick = () => {
    if (confirm("Akhiri wawancara? Sesi ini tidak dapat diulang."))
      end("Panggilan berakhir");
  };
  window.addEventListener("beforeunload", (e) => {
    if (call && (!ended || clips.length)) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  window.addEventListener("pagehide", () => {
    if (!ended) {
      ended = true;
      ws?.close();
      release();
    }
  });
}
