(() => {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 1080
  const H = canvas.height;  // 1920
  const CX = W / 2;

  const $ = (id) => document.getElementById(id);

  const THEMES = {
    purple: { bg1: "#12092b", bg2: "#2d124d", accent: "#f472b6", bar: "#a855f7" },
    swiss:  { bg1: "#1c070b", bg2: "#4d0d1a", accent: "#ff4d6d", bar: "#ef4444" },
    ocean:  { bg1: "#061326", bg2: "#0a2a4a", accent: "#38bdf8", bar: "#00d4ff" },
    gold:   { bg1: "#141108", bg2: "#2c220a", accent: "#fbbf24", bar: "#f59e0b" }
  };

  // ---- Audio (Tick-Tack + Reveal Ding -> recorded directly into Video!) ----
  let audioCtx = null;
  let audioDest = null;
  let masterGain = null;

  function ensureAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.25;
      audioDest = audioCtx.createMediaStreamDestination();
      masterGain.connect(audioCtx.destination);
      masterGain.connect(audioDest);
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  }

  function tone(freq, dur, type = "sine", vol = 0.35) {
    if (!$("sound-on").checked) return;
    try {
      ensureAudio();
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(vol, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(g);
      g.connect(masterGain);
      osc.start();
      osc.stop(audioCtx.currentTime + dur + 0.02);
    } catch (_) {}
  }

  function playTick() { tone(880, 0.055, "square", 0.16); }
  function playReveal() {
    tone(523.25, 0.12, "triangle", 0.32);
    setTimeout(() => tone(659.25, 0.12, "triangle", 0.32), 80);
    setTimeout(() => tone(783.99, 0.25, "triangle", 0.35), 160);
  }
  function playWhoosh() { tone(310, 0.12, "sine", 0.2); }

  // ---- Quiz Selection ----
  let selectedQuestions = [];
  let startTime = 0;
  let lastTickSec = -1;
  let revealedIdx = -1;
  let lastSlideIdx = -1;
  let isRecording = false;
  let recorder = null;
  let chunks = [];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickQuestions() {
    const pack = window.QUIZ_PACKS[$("pack").value];
    const count = Number($("q-count").value) || 3;
    selectedQuestions = shuffle(pack.questions).slice(0, count);
    if (!$("hook-text").dataset.custom) {
      $("hook-text").value = pack.hook;
    }
    $("caption").value = `${pack.hook}\n${pack.cta}\n\n${pack.hashtags}`;
    resetPlayback();
  }

  function resetPlayback() {
    startTime = performance.now();
    lastTickSec = -1;
    revealedIdx = -1;
    lastSlideIdx = -1;
  }

  function getTiming() {
    const introMs = 1500;
    const thinkMs = Math.max(3, Number($("think-sec").value) || 4) * 1000;
    const revealMs = 1700;
    const perQMs = thinkMs + revealMs;
    const outroMs = 2000;
    const totalMs = introMs + selectedQuestions.length * perQMs + outroMs;
    return { introMs, thinkMs, revealMs, perQMs, outroMs, totalMs };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(text, maxW, font) {
    ctx.font = font;
    const words = text.split(" ");
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? cur + " " + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawBg(theme, progress) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, theme.bg1);
    g.addColorStop(1, theme.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Ambient circles
    ctx.fillStyle = theme.accent + "22";
    ctx.beginPath(); ctx.arc(160, 260, 280, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = theme.bar + "22";
    ctx.beginPath(); ctx.arc(920, 1550, 320, 0, Math.PI * 2); ctx.fill();

    // Overall top progress line
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(0, 0, W, 16);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, W * Math.min(1, progress), 16);
  }

  function renderFrame(now) {
    const t = getTiming();
    const elapsed = now - startTime;
    const pack = window.QUIZ_PACKS[$("pack").value];
    const theme = THEMES[$("theme").value];
    const hook = $("hook-text").value.trim() || pack.hook;

    drawBg(theme, elapsed / t.totalMs);
    ctx.textAlign = "center";

    // ---- INTRO ----
    if (elapsed < t.introMs) {
      const p = elapsed / t.introMs;
      const scale = 0.85 + Math.sin(p * Math.PI) * 0.12 + p * 0.08;
      ctx.save();
      ctx.translate(CX, H / 2 - 40);
      ctx.scale(scale, scale);
      ctx.fillStyle = theme.accent;
      ctx.font = "900 42px system-ui, sans-serif";
      ctx.fillText("QUICK QUIZ CHALLENGE", 0, -180);

      ctx.fillStyle = "#ffffff";
      const lines = wrapLines(hook, W - 180, "900 78px system-ui, sans-serif");
      lines.forEach((l, i) => ctx.fillText(l, 0, -40 + i * 94));

      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = "800 46px system-ui, sans-serif";
      ctx.fillText("Los geht's! ⏱️", 0, 210);
      ctx.restore();
    }
    // ---- QUESTIONS ----
    else if (elapsed < t.introMs + selectedQuestions.length * t.perQMs) {
      const qElapsed = elapsed - t.introMs;
      const qIdx = Math.floor(qElapsed / t.perQMs);
      const local = qElapsed % t.perQMs;
      const isReveal = local >= t.thinkMs;
      const q = selectedQuestions[qIdx];

      if (qIdx !== lastSlideIdx) {
        lastSlideIdx = qIdx;
        lastTickSec = -1;
        playWhoosh();
      }
      if (!isReveal) {
        const secLeft = Math.ceil((t.thinkMs - local) / 1000);
        if (secLeft !== lastTickSec && secLeft > 0) {
          lastTickSec = secLeft;
          playTick();
        }
      } else if (revealedIdx !== qIdx) {
        revealedIdx = qIdx;
        playReveal();
      }

      // Header dots
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "900 42px system-ui, sans-serif";
      ctx.fillText(`FRAGE ${qIdx + 1} / ${selectedQuestions.length}`, CX, 180);

      const dotStart = CX - ((selectedQuestions.length - 1) * 58) / 2;
      for (let i = 0; i < selectedQuestions.length; i++) {
        ctx.fillStyle = i < qIdx ? "#22c55e" : i === qIdx ? theme.accent : "rgba(255,255,255,0.25)";
        ctx.beginPath(); ctx.arc(dotStart + i * 58, 240, 14, 0, Math.PI * 2); ctx.fill();
      }

      // Question Card
      ctx.fillStyle = "rgba(255,255,255,0.09)";
      roundRect(70, 310, W - 140, 370, 42);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 4;
      ctx.stroke();

      const isEmoji = $("pack").value === "emoji";
      const qFont = isEmoji ? "900 132px system-ui, sans-serif" : "900 62px system-ui, sans-serif";
      const lines = wrapLines(q.q, W - 220, qFont);
      ctx.fillStyle = "#ffffff";
      ctx.font = qFont;
      const startY = 495 - ((lines.length - 1) * (isEmoji ? 130 : 76)) / 2 + 20;
      lines.forEach((l, i) => ctx.fillText(l, CX, startY + i * (isEmoji ? 130 : 76)));

      // Timer Bar
      const remRatio = isReveal ? 0 : Math.max(0, 1 - local / t.thinkMs);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      roundRect(100, 740, W - 200, 34, 17);
      ctx.fill();
      ctx.fillStyle = remRatio > 0.35 ? theme.bar : "#ef4444";
      roundRect(100, 740, Math.max(34, (W - 200) * remRatio), 34, 17);
      ctx.fill();

      ctx.fillStyle = isReveal ? "#22c55e" : "#ffffff";
      ctx.font = "900 44px system-ui, sans-serif";
      ctx.fillText(isReveal ? "✅ RICHTIGE ANTWORT!" : `⏱️ ${Math.max(1, Math.ceil((t.thinkMs - local) / 1000))} Sek.`, CX, 845);

      // 4 Options
      const letters = ["A", "B", "C", "D"];
      q.options.forEach((opt, i) => {
        const y = 920 + i * 185;
        const isCorrect = i === q.answer;
        let fill = "rgba(255,255,255,0.08)";
        let stroke = "rgba(255,255,255,0.22)";
        if (isReveal && isCorrect) {
          fill = "rgba(34, 197, 94, 0.38)";
          stroke = "#22c55e";
        } else if (isReveal && !isCorrect) {
          fill = "rgba(255,255,255,0.04)";
          stroke = "rgba(255,255,255,0.1)";
        }

        ctx.fillStyle = fill;
        roundRect(80, y, W - 160, 150, 30);
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = isReveal && isCorrect ? 7 : 3;
        ctx.stroke();

        // Badge
        ctx.fillStyle = isReveal && isCorrect ? "#22c55e" : theme.accent;
        ctx.beginPath(); ctx.arc(165, y + 75, 42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "900 42px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(letters[i], 165, y + 90);

        // Text
        ctx.textAlign = "left";
        ctx.fillStyle = isReveal && !isCorrect ? "rgba(255,255,255,0.45)" : "#ffffff";
        ctx.font = "800 48px system-ui, sans-serif";
        ctx.fillText(opt, 235, y + 92);
        ctx.textAlign = "center";
      });
    }
    // ---- OUTRO ----
    else {
      ctx.fillStyle = theme.accent;
      ctx.font = "120px system-ui, sans-serif";
      ctx.fillText("🏆", CX, H / 2 - 180);

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 72px system-ui, sans-serif";
      ctx.fillText("Wie viele richtig?", CX, H / 2 - 40);

      ctx.fillStyle = "#fbbf24";
      ctx.font = "900 54px system-ui, sans-serif";
      const lines = wrapLines(pack.cta, W - 160, "800 50px system-ui, sans-serif");
      lines.forEach((l, i) => ctx.fillText(l, CX, H / 2 + 80 + i * 68));

      ctx.fillStyle = "rgba(255,255,255,0.78)";
      ctx.font = "800 40px system-ui, sans-serif";
      ctx.fillText("Folgen für tägliche Challenges! 🔥", CX, H / 2 + 310);
    }

    // Footer watermark
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "700 32px system-ui, sans-serif";
    ctx.fillText(pack.name, CX, H - 90);

    if (elapsed >= t.totalMs) {
      if (isRecording && recorder && recorder.state !== "inactive") {
        recorder.stop();
      } else {
        resetPlayback();
      }
    }
    requestAnimationFrame(renderFrame);
  }

  function startRecording() {
    ensureAudio();
    resetPlayback();
    chunks = [];

    const stream = canvas.captureStream(30);
    if ($("sound-on").checked && audioDest) {
      audioDest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    }

    const mimes = [
      "video/mp4;codecs=avc1,mp4a.40.2",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm"
    ];
    const mimeType = mimes.find((m) => MediaRecorder.isTypeSupported(m)) || "";
    recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 }) : new MediaRecorder(stream);

    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = () => {
      const ext = mimeType.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `quiz-short-${$("pack").value}-${Date.now()}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      isRecording = false;
      $("btn-record").disabled = false;
      $("status").textContent = `✅ Fertig! Dein Quiz-Video (.${ext}) wurde gespeichert. Direkt hochladen & Post-Text kopieren!`;
    };

    isRecording = true;
    $("btn-record").disabled = true;
    const totalSec = Math.round(getTiming().totalMs / 1000);
    $("status").textContent = `⏺ Aufnahme läuft (${totalSec} Sek.)… Bitte Tab geöffnet lassen!`;
    recorder.start(250);
  }

  $("pack").addEventListener("change", () => { delete $("hook-text").dataset.custom; pickQuestions(); });
  $("hook-text").addEventListener("input", () => { $("hook-text").dataset.custom = "1"; });
  $("q-count").addEventListener("change", pickQuestions);
  $("think-sec").addEventListener("change", resetPlayback);
  $("btn-shuffle").addEventListener("click", () => { ensureAudio(); pickQuestions(); });
  $("btn-record").addEventListener("click", startRecording);
  $("btn-copy-caption").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("caption").value);
      $("status").textContent = "📋 Post-Text & Hashtags kopiert!";
    } catch (_) {}
  });

  pickQuestions();
  requestAnimationFrame(renderFrame);
})();
