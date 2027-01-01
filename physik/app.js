(() => {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 1080
  const H = canvas.height;  // 1920
  const CX = W / 2;
  const CY = H / 2 + 40;

  const $ = (id) => document.getElementById(id);

  const THEMES = {
    neon:    { bg1: "#070914", bg2: "#160d2b", ring: "#00d4ff", accent: "#ff3b5c", palette: ["#00d4ff", "#ff3b5c", "#a855f7", "#22c55e", "#facc15", "#fb7185"] },
    sunset:  { bg1: "#14080e", bg2: "#2b1024", ring: "#fb923c", accent: "#f43f5e", palette: ["#fb923c", "#f43f5e", "#facc15", "#e879f9", "#38bdf8", "#f97316"] },
    emerald: { bg1: "#04110e", bg2: "#0a221d", ring: "#10b981", accent: "#34d399", palette: ["#10b981", "#34d399", "#06b6d4", "#a3e635", "#fde047", "#2dd4bf"] },
    gold:    { bg1: "#0d0b07", bg2: "#241d0f", ring: "#fbbf24", accent: "#f59e0b", palette: ["#fbbf24", "#f59e0b", "#fef08a", "#fb7185", "#60a5fa", "#ffffff"] }
  };

  const DEFAULT_HOOKS = {
    bouncing: "Wird der Ball schneller als das Licht? ⚡",
    rings: "Schafft er alle 6 Ringe? 🤯",
    battle: "100 Bälle kämpfen – welcher gewinnt? 🏆",
    race: "Welcher Balken holt Platz 1? 📊"
  };

  const CAPTIONS = {
    bouncing: "Bei jedem Treffer wird er schneller & grösser! ⚡ Welche Zahl hat er am Schluss erreicht? Schreib es in die Kommentare!\n\n#simulation #oddlysatisfying #physics #viral #shorts",
    rings: "Wie viele Ringe bricht der Ball vor dem Ende? 🤯 Rate bevor du weiterschaust!\n\n#satisfying #bouncingball #challenge #viral #reels",
    battle: "100 Bälle, nur 1 Gewinner! 🏆 Auf welche Farbe hast du gesetzt? Schreib deine Farbe in die Kommentare!\n\n#battle #simulation #satisfying #viral #tiktok",
    race: "Das spannendste Rennen des Tages! 📊 Hast du den Gewinner vorher erraten?\n\n#barchartrace #daten #ranking #viral #shorts"
  };

  // ---- Audio (Procedural Pentatonic Synth -> recorded into Video!) ----
  const SCALE = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];
  let audioCtx = null;
  let audioDest = null;
  let masterGain = null;
  let noteStep = 0;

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

  function playHit(boost = 0, type = "sine") {
    if (!$("sound-on").checked) return;
    try {
      ensureAudio();
      const freq = SCALE[(noteStep++ + Math.floor(boost)) % SCALE.length];
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, audioCtx.currentTime + 0.05);
      g.gain.setValueAtTime(0.35, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.16);
      osc.connect(g);
      g.connect(masterGain);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.17);
    } catch (_) {}
  }

  // ---- Particles ----
  let particles = [];
  function spawnBurst(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 11;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color, r: 4 + Math.random() * 7 });
    }
  }
  function updateParticles() {
    particles = particles.filter((p) => p.life > 0.02);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22;
      p.life *= 0.92;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- Background & Frame Chrome ----
  function drawChrome(theme, statLabel, statValue, progress) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Top Hook Box
    const hook = $("hook-text").value.trim() || DEFAULT_HOOKS[$("mode").value];
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    roundRect(70, 120, W - 140, 165, 36);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 50px system-ui, sans-serif";
    wrapText(hook, CX, 195, W - 200, 58);

    // Stat pill
    ctx.fillStyle = theme.accent;
    ctx.font = "800 36px system-ui, sans-serif";
    ctx.fillText(`${statLabel}: ${statValue}`, CX, 360);

    // Bottom CTA & Progress
    const cta = $("cta-text").value.trim() || "Schau bis zum Ende!";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = "800 40px system-ui, sans-serif";
    ctx.fillText(cta, CX, H - 175);

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    roundRect(140, H - 120, W - 280, 18, 9);
    ctx.fill();
    ctx.fillStyle = theme.ring;
    roundRect(140, H - 120, Math.max(18, (W - 280) * Math.min(1, progress)), 18, 9);
    ctx.fill();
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

  function wrapText(text, x, y, maxW, lineH) {
    const words = text.split(" ");
    let line = "";
    let lines = [];
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    const startY = lines.length > 1 ? y - (lineH * (lines.length - 1)) / 2 + 12 : y + 18;
    lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, x, startY + i * lineH));
  }

  // ---- Simulation State ----
  let sim = {};
  let simStart = 0;
  let rafId = null;

  function initSim() {
    particles = [];
    noteStep = 0;
    simStart = performance.now();
    const mode = $("mode").value;
    const theme = THEMES[$("theme").value];

    if (mode === "bouncing") {
      sim = {
        x: CX - 80, y: CY - 160,
        vx: 9.5, vy: 0,
        r: 30, ringR: 410,
        bounces: 0, trail: [],
        hue: 185
      };
    } else if (mode === "rings") {
      const rings = [];
      for (let i = 0; i < 6; i++) {
        rings.push({ r: 220 + i * 44, gap: 0.55, angle: Math.random() * Math.PI * 2, speed: (i % 2 ? 1 : -1) * (0.02 + i * 0.004), alive: true, color: theme.palette[i % theme.palette.length] });
      }
      sim = { x: CX, y: CY - 40, vx: 8.5, vy: -7, r: 26, rings, broken: 0, trail: [] };
    } else if (mode === "battle") {
      const balls = [];
      const names = ["BLAU", "ROT", "LILA", "GRÜN", "GELB", "PINK"];
      for (let i = 0; i < 100; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * 290;
        const spd = 6 + Math.random() * 7;
        const cIdx = i % theme.palette.length;
        balls.push({
          x: CX + Math.cos(ang) * dist,
          y: CY + Math.sin(ang) * dist,
          vx: Math.cos(ang + 1.2) * spd,
          vy: Math.sin(ang + 1.2) * spd,
          r: 18, hp: 1, alive: true,
          color: theme.palette[cIdx],
          team: names[cIdx]
        });
      }
      sim = { balls, ringR: 415, eliminated: 0, winner: null, lastHitAt: 0 };
    } else if (mode === "race") {
      const teams = [
        { name: "YouTube", emoji: "📺", val: 120, speed: 4.1, color: "#ef4444" },
        { name: "TikTok",  emoji: "🎵", val: 95,  speed: 4.6, color: "#00d4ff" },
        { name: "Insta",   emoji: "📸", val: 110, speed: 4.0, color: "#e879f9" },
        { name: "Gaming",  emoji: "🎮", val: 85,  speed: 4.4, color: "#22c55e" },
        { name: "KI-Tools",emoji: "🤖", val: 60,  speed: 5.1, color: "#facc15" },
        { name: "Sport",   emoji: "⚽", val: 90,  speed: 3.9, color: "#fb923c" }
      ];
      sim = { teams, phase: 0, lastSound: 0 };
    }
  }

  function stepFrame(now) {
    const durMs = Math.max(8, Number($("duration").value) || 18) * 1000;
    const elapsed = now - simStart;
    const progress = elapsed / durMs;
    const mode = $("mode").value;
    const theme = THEMES[$("theme").value];

    if (mode === "bouncing") {
      sim.vy += 0.58;
      sim.x += sim.vx;
      sim.y += sim.vy;
      sim.trail.push({ x: sim.x, y: sim.y, r: sim.r });
      if (sim.trail.length > 28) sim.trail.shift();

      const dx = sim.x - CX, dy = sim.y - CY;
      const dist = Math.hypot(dx, dy);
      if (dist + sim.r >= sim.ringR) {
        const nx = dx / (dist || 1), ny = dy / (dist || 1);
        sim.x = CX + nx * (sim.ringR - sim.r);
        sim.y = CY + ny * (sim.ringR - sim.r);
        const dot = sim.vx * nx + sim.vy * ny;
        sim.vx = (sim.vx - 2 * dot * nx) * 1.032;
        sim.vy = (sim.vy - 2 * dot * ny) * 1.032;
        // Speed cap to stay visually awesome
        const spd = Math.hypot(sim.vx, sim.vy);
        if (spd > 42) { sim.vx = (sim.vx / spd) * 42; sim.vy = (sim.vy / spd) * 42; }
        sim.bounces++;
        sim.r = Math.min(135, sim.r + 2.4);
        sim.hue = (sim.hue + 14) % 360;
        spawnBurst(sim.x + nx * sim.r * 0.7, sim.y + ny * sim.r * 0.7, `hsl(${sim.hue}, 95%, 60%)`, 18);
        playHit(sim.bounces, "triangle");
      }

      drawChrome(theme, "TREFFER", sim.bounces, progress);

      // Ring
      ctx.strokeStyle = `hsl(${sim.hue}, 95%, 60%)`;
      ctx.shadowColor = `hsl(${sim.hue}, 95%, 60%)`;
      ctx.shadowBlur = 28;
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(CX, CY, sim.ringR, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;

      // Trail
      sim.trail.forEach((t, i) => {
        ctx.fillStyle = `hsla(${sim.hue}, 95%, 60%, ${(i / sim.trail.length) * 0.35})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.85, 0, Math.PI * 2); ctx.fill();
      });

      // Ball
      ctx.fillStyle = `hsl(${sim.hue}, 95%, 65%)`;
      ctx.beginPath(); ctx.arc(sim.x, sim.y, sim.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 5;
      ctx.stroke();

      updateParticles();
    } else if (mode === "rings") {
      sim.vy += 0.42;
      sim.x += sim.vx;
      sim.y += sim.vy;
      sim.trail.push({ x: sim.x, y: sim.y });
      if (sim.trail.length > 24) sim.trail.shift();

      const dx = sim.x - CX, dy = sim.y - CY;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      for (const ring of sim.rings) {
        if (!ring.alive) continue;
        ring.angle += ring.speed;
        const diff = Math.abs(Math.atan2(Math.sin(ang - ring.angle), Math.cos(ang - ring.angle)));
        if (Math.abs(dist - ring.r) < sim.r + 7) {
          if (diff < ring.gap / 2) {
            ring.alive = false;
            sim.broken++;
            spawnBurst(sim.x, sim.y, ring.color, 34);
            playHit(sim.broken * 2, "square");
          } else {
            const nx = dx / (dist || 1), ny = dy / (dist || 1);
            const dot = sim.vx * nx + sim.vy * ny;
            if (dist < ring.r && dot > 0) {
              sim.vx = (sim.vx - 2 * dot * nx) * 1.02;
              sim.vy = (sim.vy - 2 * dot * ny) * 1.02;
              sim.x = CX + nx * (ring.r - sim.r - 8);
              sim.y = CY + ny * (ring.r - sim.r - 8);
              spawnBurst(sim.x, sim.y, ring.color, 10);
              playHit(sim.broken, "sine");
            }
          }
        }
      }
      if (dist > 475) {
        const nx = dx / dist, ny = dy / dist;
        sim.x = CX + nx * 475; sim.y = CY + ny * 475;
        sim.vx *= -0.9; sim.vy *= -0.9;
      }

      drawChrome(theme, "RINGE GESPRENGT", `${sim.broken} / ${sim.rings.length}`, progress);

      for (const ring of sim.rings) {
        if (!ring.alive) continue;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(CX, CY, ring.r, ring.angle + ring.gap / 2, ring.angle + Math.PI * 2 - ring.gap / 2);
        ctx.stroke();
      }
      sim.trail.forEach((t, i) => {
        ctx.fillStyle = `rgba(255,255,255,${(i / sim.trail.length) * 0.35})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, sim.r * 0.7, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(sim.x, sim.y, sim.r, 0, Math.PI * 2); ctx.fill();
      updateParticles();
    } else if (mode === "battle") {
      const aliveBalls = sim.balls.filter((b) => b.alive);
      // Gradually shrink ring so a winner always emerges
      sim.ringR = Math.max(115, 415 - progress * 280);

      for (const b of aliveBalls) {
        b.x += b.vx;
        b.y += b.vy;
        const dx = b.x - CX, dy = b.y - CY;
        const d = Math.hypot(dx, dy);
        if (d + b.r > sim.ringR) {
          const nx = dx / (d || 1), ny = dy / (d || 1);
          b.x = CX + nx * (sim.ringR - b.r);
          b.y = CY + ny * (sim.ringR - b.r);
          const dot = b.vx * nx + b.vy * ny;
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
        }
      }

      // Collisions eliminate random one if more than 1 alive
      if (aliveBalls.length > 1) {
        for (let i = 0; i < aliveBalls.length; i++) {
          const a = aliveBalls[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < aliveBalls.length; j++) {
            const b = aliveBalls[j];
            if (!b.alive) continue;
            const dx = b.x - a.x, dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            if (dist < a.r + b.r) {
              const tvx = a.vx, tvy = a.vy;
              a.vx = b.vx; a.vy = b.vy; b.vx = tvx; b.vy = tvy;
              if (now - sim.lastHitAt > Math.max(45, 220 - aliveBalls.length * 1.5)) {
                const loser = Math.random() > 0.5 ? a : b;
                loser.alive = false;
                sim.eliminated++;
                sim.lastHitAt = now;
                spawnBurst(loser.x, loser.y, loser.color, 12);
                playHit(sim.eliminated, "triangle");
              }
            }
          }
        }
      }
      const left = sim.balls.filter((b) => b.alive);
      if (left.length === 1) sim.winner = left[0];

      drawChrome(theme, "NOCH ÜBRIG", `${left.length} / 100`, progress);

      ctx.strokeStyle = theme.ring;
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(CX, CY, sim.ringR, 0, Math.PI * 2); ctx.stroke();

      for (const b of left) {
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }
      if (sim.winner) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 72px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`SIEGER: ${sim.winner.team}! 🏆`, CX, CY + 220);
      }
      updateParticles();
    } else if (mode === "race") {
      sim.phase += 0.03;
      for (const t of sim.teams) {
        t.val += t.speed * (0.5 + 0.9 * Math.abs(Math.sin(sim.phase + t.name.length)));
      }
      if (now - sim.lastSound > 700) {
        sim.lastSound = now;
        playHit(Math.floor(sim.phase * 2), "sine");
      }
      const sorted = sim.teams.slice().sort((a, b) => b.val - a.val);
      const maxVal = sorted[0].val || 1;

      drawChrome(theme, "FÜHRT GERADE", `${sorted[0].emoji} ${sorted[0].name}`, progress);

      const startY = 470;
      const barH = 120;
      const gap = 36;
      const maxBarW = W - 260;

      sorted.forEach((t, i) => {
        const y = startY + i * (barH + gap);
        const bw = Math.max(90, (t.val / maxVal) * maxBarW);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        roundRect(90, y, W - 180, barH, 24);
        ctx.fill();

        ctx.fillStyle = t.color;
        roundRect(90, y, bw, barH, 24);
        ctx.fill();

        ctx.textAlign = "left";
        ctx.fillStyle = "#fff";
        ctx.font = "900 44px system-ui, sans-serif";
        ctx.fillText(`${i + 1}. ${t.emoji} ${t.name}`, 120, y + 76);

        ctx.textAlign = "right";
        ctx.fillText(Math.round(t.val).toLocaleString("de-CH"), W - 120, y + 76);
      });
    }

    if (elapsed >= durMs && !isRecording) {
      initSim();
    } else if (elapsed >= durMs && isRecording) {
      stopRecording();
    }
    rafId = requestAnimationFrame(stepFrame);
  }

  // ---- Video Recording (MediaRecorder -> WebM/MP4 download) ----
  let recorder = null;
  let chunks = [];
  let isRecording = false;

  function startRecording() {
    ensureAudio();
    initSim();
    chunks = [];

    const stream = canvas.captureStream(30);
    if ($("sound-on").checked && audioDest) {
      audioDest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    }

    const mimeCandidates = [
      "video/mp4;codecs=avc1,mp4a.40.2",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm"
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
    recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 }) : new MediaRecorder(stream);

    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = () => {
      const ext = mimeType.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `physik-short-${$("mode").value}-${Date.now()}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      $("status").textContent = `✅ Fertig! Video (.${ext}) wurde heruntergeladen. Bereit zum Upload auf TikTok / Shorts / Reels!`;
      $("btn-record").classList.remove("hidden");
      $("btn-stop").classList.add("hidden");
      isRecording = false;
    };

    isRecording = true;
    recorder.start(250);
    $("btn-record").classList.add("hidden");
    $("btn-stop").classList.remove("hidden");
    $("status").textContent = `⏺ Aufnahme läuft (${$("duration").value} Sek.)… Bitte Tab geöffnet lassen!`;
  }

  function stopRecording() {
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
  }

  // ---- Wire Controls ----
  $("mode").addEventListener("change", () => {
    const m = $("mode").value;
    $("hook-text").value = DEFAULT_HOOKS[m];
    $("caption").value = CAPTIONS[m];
    initSim();
  });
  $("theme").addEventListener("change", initSim);
  $("btn-preview").addEventListener("click", () => { ensureAudio(); initSim(); });
  $("btn-record").addEventListener("click", startRecording);
  $("btn-stop").addEventListener("click", stopRecording);
  $("btn-copy-caption").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("caption").value);
      $("status").textContent = "📋 Post-Text & Hashtags kopiert!";
    } catch (_) {}
  });

  // Boot
  $("caption").value = CAPTIONS[$("mode").value];
  initSim();
  rafId = requestAnimationFrame(stepFrame);
})();
