/* ==========================================================================
 * app.js — Núcleo ligero de navegación, sobre, media, audio y nieve
 * Optimizado para mínimo consumo de RAM y CPU en equipos antiguos/baja gama
 * ========================================================================== */
(function () {
  "use strict";

  const CONFIG = {
    nombre: "Anaju",
    edad: "3",
    ciudad: "Chimbote",
    videoUrl: "./papa-noel-anaju.mp4",
    audioUrl: "",
    qrUrl: "",
    codigoCertificado: "PN-2026-ANJ-03"
  };

  const STEP_NAMES = {
    1: "Paso 1: Sobre mágico para Anaju",
    2: "Paso 2: Mensaje en video de Papá Noel",
    3: "Paso 3: Lista Oficial de Niñas y Niños Buenos 2026",
    4: "Paso 4: Carta del Taller para Anaju",
    5: "Paso 5: Certificado Oficial y Tarjetita QR"
  };

  const STATE_KEY = "pn2026_anaju_state";
  const DEFAULT_READY_SUBTITLE =
    '"Toca el botón verde para contestar y escuchar el saludo de Papá Noel para Anaju."';

  const reduceMotion = Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  function checkLowEndDevice() {
    const dm = navigator.deviceMemory || 0;
    const hc = navigator.hardwareConcurrency || 0;
    const sd = Boolean(navigator.connection && navigator.connection.saveData);
    let forceLite = false;
    try {
      forceLite = new URLSearchParams(window.location.search).get("lite") === "1";
    } catch (e) {}
    return forceLite || (dm > 0 && dm <= 2) || (hc > 0 && hc <= 2) || sd;
  }
  const isLowEndDevice = checkLowEndDevice();
  const isModerateDevice =
    isLowEndDevice ||
    ((navigator.deviceMemory || 0) > 0 && navigator.deviceMemory <= 4) ||
    ((navigator.hardwareConcurrency || 0) > 0 && navigator.hardwareConcurrency <= 4);

  let currentStep = 1;
  let highestStepReached = 1;
  let activeKeepsakeTab = "cert";
  let envelopeOpened = false;
  let envelopeTimeoutId = null;
  let userToggledMusic = false;
  let musicPausedForMedia = false;

  function isPublicHttpOrigin() {
    const proto = window.location.protocol;
    if (proto !== "http:" && proto !== "https:") return false;
    const host = window.location.hostname;
    return Boolean(host && host !== "localhost" && host !== "127.0.0.1" && !host.endsWith(".local"));
  }

  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  /* -------------------- CARGA DIFERIDA DEL MÓDULO DE PASO 5 -------------------- */
  let exportModulePromise = null;
  function loadExportModule() {
    if (window.NorthPoleExport) return Promise.resolve(window.NorthPoleExport);
    if (exportModulePromise) return exportModulePromise;

    exportModulePromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "./js/keepsake-export.js";
      script.async = true;
      script.onload = () => resolve(window.NorthPoleExport || null);
      script.onerror = () => {
        exportModulePromise = null;
        resolve(null);
      };
      document.head.appendChild(script);
    });
    return exportModulePromise;
  }

  function scheduleExportPreload() {
    if (window.NorthPoleExport || exportModulePromise) return;
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(() => loadExportModule(), { timeout: 1800 });
    } else {
      setTimeout(() => loadExportModule(), 350);
    }
  }

  /* -------------------- 1. NAVEGACIÓN SECUENCIAL Y FOCO -------------------- */
  function saveNavState() {
    try {
      sessionStorage.setItem(
        STATE_KEY,
        JSON.stringify({ step: currentStep, highest: highestStepReached })
      );
    } catch (e) {}
  }

  function restoreNavState() {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramStep = Number(params.get("paso"));
      if (paramStep >= 2 && paramStep <= 5) {
        highestStepReached = paramStep;
        return paramStep;
      }
      const raw = sessionStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.step >= 2 && parsed.step <= 5) {
          highestStepReached = Math.max(parsed.step, Number(parsed.highest) || parsed.step);
          return parsed.step;
        }
      }
    } catch (e) {}
    return 1;
  }

  function focusActiveStepHeading(stepNumber) {
    const announcer = document.getElementById("step-announcer");
    if (announcer && STEP_NAMES[stepNumber]) {
      announcer.textContent = STEP_NAMES[stepNumber];
    }
    const section = document.getElementById("step-" + stepNumber);
    if (!section) return;
    const focusTarget = section.querySelector("[tabindex='-1']") || section;
    try {
      focusTarget.focus({ preventScroll: true });
    } catch (e) {}
  }

  function goToStep(stepNumber, skipFocus = false) {
    const target = Math.max(1, Math.min(5, Number(stepNumber) || 1));
    if (target === 1) {
      replayEnvelope(skipFocus);
      return;
    }

    if (envelopeTimeoutId) {
      clearTimeout(envelopeTimeoutId);
      envelopeTimeoutId = null;
    }

    if (target !== 2) {
      stopAllSantaMedia(true);
      SnowController.setVideoPaused(false);
    }

    currentStep = target;
    if (target > highestStepReached) {
      highestStepReached = target;
    }
    saveNavState();

    document.querySelectorAll(".step-screen").forEach((section, idx) => {
      const isTarget = idx + 1 === target;
      section.classList.toggle("is-active", isTarget);
      section.setAttribute("aria-hidden", String(!isTarget));
    });

    const stepNav = document.getElementById("step-nav");
    if (stepNav) {
      stepNav.hidden = false;
      stepNav.querySelectorAll(".step-dot").forEach((dot) => {
        const stepIdx = Number(dot.dataset.jump);
        if (stepIdx === target) {
          dot.setAttribute("aria-current", "step");
        } else {
          dot.removeAttribute("aria-current");
        }
        dot.classList.toggle("is-done", stepIdx < target);
        dot.disabled = stepIdx > highestStepReached;
      });
    }

    if (target === 2) setupMediaModule();
    if (target === 4) scheduleExportPreload();
    if (target === 5) {
      loadExportModule().then((mod) => {
        if (mod) {
          mod.ensureReady();
          mod.updateOriginNotice();
        }
      });
    }

    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    if (!skipFocus) {
      requestAnimationFrame(() => focusActiveStepHeading(target));
    }
  }

  /* -------------------- 2. SOBRE LACRADO 3D (PASO 1) -------------------- */
  function spawnSparks() {
    if (reduceMotion) return;
    const stage = document.getElementById("envelope-stage");
    if (!stage) return;

    const count = isLowEndDevice ? 8 : isModerateDevice ? 12 : 16;
    const frag = document.createDocumentFragment();
    const sparks = [];

    for (let i = 0; i < count; i++) {
      const spark = document.createElement("i");
      spark.className = "magic-spark";
      spark.style.left = "50%";
      spark.style.top = "40%";
      frag.appendChild(spark);
      sparks.push(spark);
    }
    stage.appendChild(frag);

    sparks.forEach((spark, i) => {
      if (!spark.animate) {
        spark.remove();
        return;
      }
      const angle = Math.random() * Math.PI * 2;
      const dist = 65 + Math.random() * 110;
      spark.animate(
        [
          { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
          {
            transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist - 48}px)) scale(0)`,
            opacity: 0
          }
        ],
        { duration: 840 + Math.random() * 480, delay: i * 18, easing: "ease-out" }
      ).onfinish = () => spark.remove();
    });
  }

  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;

    const step1 = document.getElementById("step-1");
    const envelope = document.getElementById("envelope");
    const hint = document.getElementById("envelope-hint");

    if (step1) step1.classList.add("is-opening");
    if (envelope) envelope.classList.add("opened");
    if (hint) hint.style.opacity = "0";

    playMagicChime();
    if (!userToggledMusic && !CONFIG.videoUrl) {
      toggleMusic(true);
    }
    setTimeout(spawnSparks, 240);

    const delayMs = reduceMotion ? 350 : 1750;
    envelopeTimeoutId = setTimeout(() => {
      envelopeTimeoutId = null;
      goToStep(2);
    }, delayMs);
  }

  function replayEnvelope(skipFocus = false) {
    if (envelopeTimeoutId) {
      clearTimeout(envelopeTimeoutId);
      envelopeTimeoutId = null;
    }
    stopAllSantaMedia(true);
    SnowController.setVideoPaused(false);
    envelopeOpened = false;
    currentStep = 1;
    saveNavState();

    const step1 = document.getElementById("step-1");
    const envelope = document.getElementById("envelope");
    const hint = document.getElementById("envelope-hint");
    if (step1) step1.classList.remove("is-opening");
    if (envelope) envelope.classList.remove("opened");
    if (hint) hint.style.opacity = "1";

    document.querySelectorAll(".step-screen").forEach((section, idx) => {
      const isTarget = idx === 0;
      section.classList.toggle("is-active", isTarget);
      section.setAttribute("aria-hidden", String(!isTarget));
    });

    const stepNav = document.getElementById("step-nav");
    if (stepNav) stepNav.hidden = true;

    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    if (!skipFocus) {
      requestAnimationFrame(() => focusActiveStepHeading(1));
    }
  }

  /* -------------------- 3. VIDEO / AUDIO / LLAMADA (PASO 2) -------------------- */
  let santaSpeakingActive = false;
  let demoRunning = false;
  let callSessionId = 0;
  let demoTimeouts = [];
  let callTimerInterval = null;
  let callElapsedSec = 0;

  function formatClock(sec) {
    const safe = Math.max(0, Math.floor(Number(sec) || 0));
    const m = String(Math.floor(safe / 60)).padStart(2, "0");
    const s = String(safe % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function formatTimer(sec, totalSec = 24) {
    return `${formatClock(sec)} / ${formatClock(totalSec)}`;
  }

  function setMusicDucking(shouldDuck) {
    santaSpeakingActive = shouldDuck;
    updateMusicGain();
  }

  function pauseMusicForMedia() {
    if (musicPlaying) {
      musicPausedForMedia = true;
      toggleMusic(false, true);
    }
  }

  function resumeMusicAfterMedia() {
    if (musicPausedForMedia) {
      musicPausedForMedia = false;
      toggleMusic(true, true);
    }
  }

  function promoteStep2NextButton() {
    const btn = document.getElementById("btn-step2-next");
    if (!btn) return;
    btn.classList.remove("btn-secondary");
    btn.classList.add("btn-primary");
  }

  function setVideoOverlayState(paused) {
    const overlay = document.getElementById("video-play-overlay");
    const caption = document.getElementById("video-caption");
    if (overlay) overlay.hidden = !paused;
    if (caption) {
      caption.textContent = paused
        ? "Toca el botón dorado para reproducir el mensaje de Papá Noel."
        : "Escucha a Papá Noel hablando con Anaju…";
    }
  }

  function activateDemoFallback(reason) {
    const modeVideo = document.getElementById("mode-video");
    const modeAudio = document.getElementById("mode-audio");
    const modeDemo = document.getElementById("mode-demo");
    const timerEl = document.getElementById("media-timer");
    modeVideo.hidden = true;
    modeAudio.hidden = true;
    modeDemo.hidden = false;
    SnowController.setVideoPaused(false);
    if (timerEl) {
      timerEl.hidden = false;
      timerEl.textContent = formatTimer(0, 24);
    }
    modeDemo.classList.add("call-ringing");
    modeDemo.classList.remove("is-speaking");
    if (reason) showToast(reason);
  }

  function bindExternalMedia(mediaEl, wavesEl, isVideo) {
    const timerEl = document.getElementById("media-timer");
    const caption = document.getElementById("video-caption");
    const updateClock = () => {
      if (!timerEl || isVideo) return;
      const dur = isFinite(mediaEl.duration) && mediaEl.duration > 0 ? mediaEl.duration : 24;
      timerEl.textContent = formatTimer(mediaEl.currentTime || 0, dur);
    };

    mediaEl.onloadedmetadata = updateClock;
    mediaEl.ontimeupdate = () => {
      updateClock();
      if (mediaEl.duration && mediaEl.currentTime >= Math.max(7, mediaEl.duration - 1.5)) {
        promoteStep2NextButton();
      }
    };
    mediaEl.onplay = () => {
      pauseMusicForMedia();
      if (wavesEl) wavesEl.classList.add("wave-active");
      if (isVideo) {
        setVideoOverlayState(false);
        SnowController.setVideoPaused(true);
      }
    };
    mediaEl.onpause = () => {
      if (wavesEl) wavesEl.classList.remove("wave-active");
      if (isVideo) {
        SnowController.setVideoPaused(false);
        if (!mediaEl.ended) setVideoOverlayState(true);
      }
    };
    mediaEl.onended = () => {
      if (wavesEl) wavesEl.classList.remove("wave-active");
      promoteStep2NextButton();
      if (isVideo) {
        SnowController.setVideoPaused(false);
        const overlay = document.getElementById("video-play-overlay");
        if (overlay) overlay.hidden = true;
        if (caption) caption.textContent = "¡Mensaje completado! Ya puedes abrir la Lista Oficial.";
      }
      resumeMusicAfterMedia();
    };
    mediaEl.onerror = () => {
      if (!mediaEl.getAttribute("src")) return;
      SnowController.setVideoPaused(false);
      resumeMusicAfterMedia();
      activateDemoFallback("Activando llamada interactiva de respaldo");
    };
  }

  function releaseMediaBuffers() {
    const videoEl = document.getElementById("santa-video");
    const audioEl = document.getElementById("santa-audio");
    if (videoEl && videoEl.getAttribute("src")) {
      videoEl.onplay = null;
      videoEl.onpause = null;
      videoEl.onended = null;
      videoEl.onerror = null;
      videoEl.ontimeupdate = null;
      videoEl.onloadedmetadata = null;
      videoEl.pause();
      videoEl.removeAttribute("src");
      videoEl.removeAttribute("data-loaded-src");
      videoEl.load();
    }
    if (audioEl && audioEl.getAttribute("src")) {
      audioEl.onerror = null;
      audioEl.pause();
      audioEl.removeAttribute("src");
      audioEl.load();
    }
  }

  function stopAllSantaMedia(releaseBuffers = false) {
    stopDemoCall(false);
    const videoEl = document.getElementById("santa-video");
    const audioEl = document.getElementById("santa-audio");
    if (videoEl && !videoEl.paused) videoEl.pause();
    if (audioEl && !audioEl.paused) audioEl.pause();
    if (releaseBuffers) releaseMediaBuffers();
    setMusicDucking(false);
    resumeMusicAfterMedia();
  }

  function setupMediaModule() {
    const modeVideo = document.getElementById("mode-video");
    const modeAudio = document.getElementById("mode-audio");
    const modeDemo = document.getElementById("mode-demo");
    const videoEl = document.getElementById("santa-video");
    const audioEl = document.getElementById("santa-audio");
    const timerEl = document.getElementById("media-timer");

    stopAllSantaMedia(false);
    modeVideo.hidden = true;
    modeAudio.hidden = true;
    modeDemo.hidden = true;

    if (CONFIG.videoUrl) {
      modeVideo.hidden = false;
      if (timerEl) timerEl.hidden = true;
      if (videoEl.getAttribute("data-loaded-src") !== CONFIG.videoUrl) {
        videoEl.src = CONFIG.videoUrl;
        videoEl.setAttribute("data-loaded-src", CONFIG.videoUrl);
      } else {
        videoEl.currentTime = 0;
      }
      bindExternalMedia(videoEl, null, true);
      setVideoOverlayState(true);
      const tryPlay = videoEl.play();
      if (tryPlay && typeof tryPlay.then === "function") {
        tryPlay.then(() => setVideoOverlayState(false)).catch(() => setVideoOverlayState(true));
      }
    } else if (CONFIG.audioUrl) {
      modeAudio.hidden = false;
      if (timerEl) {
        timerEl.hidden = false;
        timerEl.textContent = formatTimer(0, 24);
      }
      audioEl.src = CONFIG.audioUrl;
      bindExternalMedia(audioEl, document.getElementById("audio-waves"), false);
    } else {
      modeDemo.hidden = false;
      if (timerEl) {
        timerEl.hidden = false;
        timerEl.textContent = formatTimer(0, 24);
      }
      modeDemo.classList.add("call-ringing");
      modeDemo.classList.remove("is-speaking");
    }
  }

  function stopDemoCall(completed = false) {
    callSessionId++;
    demoRunning = false;
    demoTimeouts.forEach((t) => clearTimeout(t));
    demoTimeouts = [];
    if (callTimerInterval) {
      clearInterval(callTimerInterval);
      callTimerInterval = null;
    }

    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }

    const modeDemo = document.getElementById("mode-demo");
    const waves = document.getElementById("demo-waves");
    const status = document.getElementById("demo-status");
    const subs = document.getElementById("demo-subtitles");
    const btn = document.getElementById("btn-play-demo");
    const btnText = document.getElementById("btn-play-demo-text");
    const timerEl = document.getElementById("media-timer");
    const ttsHint = document.getElementById("tts-voice-hint");

    if (waves) waves.classList.remove("wave-active");
    if (modeDemo) {
      modeDemo.classList.add("call-ringing");
      modeDemo.classList.remove("is-speaking");
    }
    if (btn) btn.classList.remove("is-stop");
    if (ttsHint) ttsHint.hidden = true;

    if (completed) {
      if (status) status.textContent = "Mensaje completado · puedes avanzar";
      if (btnText) btnText.textContent = "Volver a escuchar a Papá Noel";
      promoteStep2NextButton();
    } else {
      if (status) status.textContent = "Llamada entrante · Polo Norte";
      if (btnText) btnText.textContent = "Contestar a Papá Noel";
      if (subs) subs.textContent = DEFAULT_READY_SUBTITLE;
      if (timerEl && !timerEl.hidden) timerEl.textContent = formatTimer(0, 24);
    }
    setMusicDucking(false);
  }

  function buildSantaLines() {
    return [
      "¡Ho, ho, ho! ¡Hola, Anaju! Soy Papá Noel y te llamo desde el Polo Norte.",
      "Sé que ya tienes 3 añitos en Chimbote y los duendes me contaron lo alegre y cariñosa que eres en casa.",
      "Estoy muy orgulloso de ti. Ya tengo listo en mi trineo un regalo muy especial para tu Nochebuena.",
      "Sigue brillando con tu hermosa sonrisa, Anaju. ¡Nos vemos muy pronto en Navidad!"
    ];
  }

  function startDemoCall() {
    if (demoRunning) {
      stopDemoCall(false);
      return;
    }

    const mySession = ++callSessionId;
    demoRunning = true;
    setMusicDucking(true);

    const modeDemo = document.getElementById("mode-demo");
    const waves = document.getElementById("demo-waves");
    const status = document.getElementById("demo-status");
    const subs = document.getElementById("demo-subtitles");
    const btn = document.getElementById("btn-play-demo");
    const btnText = document.getElementById("btn-play-demo-text");
    const timerEl = document.getElementById("media-timer");
    const ttsHint = document.getElementById("tts-voice-hint");

    modeDemo.classList.remove("call-ringing");
    modeDemo.classList.add("is-speaking");
    status.textContent = "En llamada desde el Polo Norte…";
    btn.classList.add("is-stop");
    btnText.textContent = "Detener llamada";
    waves.classList.add("wave-active");

    const lines = buildSantaLines();
    let elapsed = 0;
    let boundaryActive = false;

    lines.forEach((line, idx) => {
      const t = setTimeout(() => {
        if (!demoRunning || callSessionId !== mySession) return;
        if (!boundaryActive || idx === 0) subs.textContent = `"${line}"`;
      }, elapsed);
      demoTimeouts.push(t);
      elapsed += Math.max(3600, Math.round(line.length * 66));
    });

    const totalSec = Math.max(22, Math.round(elapsed / 1000));
    callElapsedSec = 0;
    if (timerEl) timerEl.textContent = formatTimer(0, totalSec);
    callTimerInterval = setInterval(() => {
      if (!demoRunning || callSessionId !== mySession) return;
      callElapsedSec++;
      if (timerEl) timerEl.textContent = formatTimer(callElapsedSec, totalSec);
    }, 1000);

    const fallbackEnd = setTimeout(() => {
      if (demoRunning && callSessionId === mySession) stopDemoCall(true);
    }, elapsed + 800);
    demoTimeouts.push(fallbackEnd);

    const voices = "speechSynthesis" in window ? window.speechSynthesis.getVoices() : [];
    const esVoice = voices.find((v) => /^es/i.test(v.lang));
    if (ttsHint) ttsHint.hidden = Boolean(esVoice && "speechSynthesis" in window);

    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(lines.join(" "));
        utter.lang = "es-ES";
        if (esVoice) utter.voice = esVoice;
        utter.pitch = 0.72;
        utter.rate = 0.9;

        utter.onboundary = (e) => {
          if (!demoRunning || callSessionId !== mySession) return;
          boundaryActive = true;
          if (e.name === "sentence" || e.name === "word") {
            let acc = 0;
            for (let k = 0; k < lines.length; k++) {
              acc += lines[k].length + 1;
              if (e.charIndex < acc) {
                if (subs.textContent !== `"${lines[k]}"`) subs.textContent = `"${lines[k]}"`;
                break;
              }
            }
          }
        };
        utter.onerror = () => {
          if (demoRunning && callSessionId === mySession && ttsHint) ttsHint.hidden = false;
        };
        utter.onend = () => {
          if (demoRunning && callSessionId === mySession) stopDemoCall(true);
        };
        window.speechSynthesis.speak(utter);
      } catch (err) {
        if (ttsHint) ttsHint.hidden = false;
      }
    }
  }

  /* -------------------- 4. PESTAÑAS PASO 5 -------------------- */
  function switchKeepsakeTab(tabName) {
    activeKeepsakeTab = tabName === "qr" ? "qr" : "cert";
    const isCert = activeKeepsakeTab === "cert";
    const tabCert = document.getElementById("tab-cert");
    const tabQr = document.getElementById("tab-qr");
    tabCert.setAttribute("aria-selected", String(isCert));
    tabQr.setAttribute("aria-selected", String(!isCert));
    tabCert.setAttribute("tabindex", isCert ? "0" : "-1");
    tabQr.setAttribute("tabindex", !isCert ? "0" : "-1");
    document.getElementById("panel-cert").hidden = !isCert;
    document.getElementById("panel-qr").hidden = isCert;

    const dlLabel = document.getElementById("btn-download-label");
    if (dlLabel) {
      dlLabel.textContent = isCert
        ? "Descargar Certificado (PNG)"
        : "Descargar Tarjetita QR (PNG)";
    }

    if (!isCert) {
      loadExportModule().then((mod) => mod && mod.ensureOrnamentReady());
    }
  }

  /* -------------------- 5. WEB AUDIO API (CON SUSPENSION Y LIMPIEZA) -------------------- */
  let audioCtx = null;
  let musicMasterGain = null;
  let musicPlaying = false;
  let musicTimer = null;
  let suspendTimer = null;
  let melodyStep = 0;

  const melody = [
    [659.25, 0.35], [659.25, 0.35], [659.25, 0.7],
    [659.25, 0.35], [659.25, 0.35], [659.25, 0.7],
    [659.25, 0.35], [783.99, 0.35], [523.25, 0.45], [587.33, 0.25], [659.25, 1.0],
    [698.46, 0.35], [698.46, 0.35], [698.46, 0.45], [698.46, 0.25],
    [698.46, 0.35], [659.25, 0.35], [659.25, 0.35], [659.25, 0.35],
    [587.33, 0.35], [587.33, 0.35], [659.25, 0.35], [587.33, 0.7], [783.99, 0.8]
  ];

  function getAudioCtx() {
    clearTimeout(suspendTimer);
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
        musicMasterGain = audioCtx.createGain();
        musicMasterGain.gain.value = 0.9;
        musicMasterGain.connect(audioCtx.destination);
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function updateMusicGain() {
    if (!audioCtx || !musicMasterGain) return;
    const target = santaSpeakingActive ? 0.16 : 0.9;
    musicMasterGain.gain.cancelScheduledValues(audioCtx.currentTime);
    musicMasterGain.gain.linearRampToValueAtTime(target, audioCtx.currentTime + 0.35);
  }

  function playMagicChime() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + i * 0.08;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (e) {}
      };
      osc.start(start);
      osc.stop(start + 1.15);
    });
  }

  function playNextMusicBoxNote() {
    if (!musicPlaying) return;
    const ctx = getAudioCtx();
    if (!ctx || !musicMasterGain) return;

    const [freq, dur] = melody[melodyStep % melody.length];
    melodyStep++;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.4);

    osc.connect(gain);
    gain.connect(musicMasterGain);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (e) {}
    };
    osc.start(now);
    osc.stop(now + dur * 1.45);

    musicTimer = setTimeout(playNextMusicBoxNote, dur * 1000);
  }

  function toggleMusic(forceState, isAuto = false) {
    musicPlaying = typeof forceState === "boolean" ? forceState : !musicPlaying;
    if (!isAuto) musicPausedForMedia = false;

    const btn = document.getElementById("music-toggle");
    const label = document.getElementById("music-label");
    if (btn) {
      btn.setAttribute("aria-pressed", String(musicPlaying));
      btn.setAttribute(
        "aria-label",
        musicPlaying
          ? "Música navideña: activada. Toca para silenciar"
          : "Música navideña: apagada. Toca para activar"
      );
    }
    if (label) label.textContent = musicPlaying ? "Música: ON" : "Música: OFF";

    clearTimeout(musicTimer);
    if (musicPlaying) {
      updateMusicGain();
      playNextMusicBoxNote();
    } else if (audioCtx && audioCtx.state === "running") {
      clearTimeout(suspendTimer);
      suspendTimer = setTimeout(() => {
        if (!musicPlaying && audioCtx && audioCtx.state === "running") {
          audioCtx.suspend().catch(() => {});
        }
      }, 600);
    }
  }

  /* -------------------- 6. NIEVE AMBIENTAL LIGERA (0 GC, AUTO-PAUSA) -------------------- */
  let snowEnabled = !reduceMotion;

  const SnowController = (() => {
    let canvas = null;
    let ctx = null;
    let width = 0;
    let height = 0;
    let whiteFlakes = [];
    let goldFlakes = [];
    let rafId = null;
    let lastFrame = 0;
    let videoPaused = false;
    let resizeTimer = null;

    function shouldAnimate() {
      return Boolean(canvas && ctx && snowEnabled && !videoPaused && !document.hidden && !reduceMotion);
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function drawBatch(list, fill) {
      if (list.length === 0) return;
      ctx.beginPath();
      const PI2 = Math.PI * 2;
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        f.y += f.sy;
        f.x += f.sx;
        if (f.y > height) {
          f.y = -4;
          f.x = Math.random() * width;
        }
        if (f.x > width) f.x = 0;
        else if (f.x < 0) f.x = width;

        ctx.moveTo(f.x + f.r, f.y);
        ctx.arc(f.x, f.y, f.r, 0, PI2);
      }
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function tick(timestamp) {
      if (!shouldAnimate()) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(tick);
      if (timestamp - lastFrame < 33) return;
      lastFrame = timestamp;

      ctx.clearRect(0, 0, width, height);
      drawBatch(whiteFlakes, "rgba(255, 255, 255, 0.56)");
      drawBatch(goldFlakes, "rgba(245, 215, 127, 0.68)");
    }

    function startLoop() {
      if (!shouldAnimate() || rafId !== null) return;
      lastFrame = 0;
      rafId = requestAnimationFrame(tick);
    }

    function setupFlakes() {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      whiteFlakes = [];
      goldFlakes = [];
      if (reduceMotion) return;

      const isSmallScreen = width < 640;
      const count = isLowEndDevice ? 14 : (isSmallScreen || isModerateDevice) ? 22 : 36;
      for (let i = 0; i < count; i++) {
        const flake = {
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 2.1 + 0.9,
          sy: Math.random() * 0.85 + 0.4,
          sx: Math.random() * 0.35 - 0.175
        };
        if (i % 5 === 0) goldFlakes.push(flake);
        else whiteFlakes.push(flake);
      }
    }

    function init() {
      canvas = document.getElementById("snow-canvas");
      if (!canvas) return;
      ctx = canvas.getContext("2d", { alpha: true });
      const btnSnow = document.getElementById("snow-toggle");

      setupFlakes();
      window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          setupFlakes();
          if (!shouldAnimate() && ctx) ctx.clearRect(0, 0, width, height);
        }, 180);
      });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopLoop();
        else startLoop();
      });

      const syncSnowState = () => {
        if (btnSnow) {
          btnSnow.setAttribute("aria-pressed", String(snowEnabled));
          btnSnow.setAttribute(
            "aria-label",
            snowEnabled ? "Nieve: activada. Toca para pausar" : "Nieve: pausada. Toca para activar"
          );
        }
        canvas.style.opacity = snowEnabled && !videoPaused ? "1" : "0";
        if (shouldAnimate()) {
          startLoop();
        } else {
          stopLoop();
          if (!snowEnabled && ctx) ctx.clearRect(0, 0, width, height);
        }
      };

      if (btnSnow) {
        syncSnowState();
        btnSnow.addEventListener("click", () => {
          snowEnabled = !snowEnabled;
          syncSnowState();
        });
      } else {
        startLoop();
      }
    }

    function setVideoPaused(paused) {
      videoPaused = Boolean(paused);
      if (!canvas) return;
      canvas.style.opacity = snowEnabled && !videoPaused ? "1" : "0";
      if (shouldAnimate()) startLoop();
      else stopLoop();
    }

    return { init, setVideoPaused };
  })();

  /* -------------------- 7. INICIALIZACIÓN -------------------- */
  window.NorthPoleApp = {
    CONFIG,
    isLowEndDevice,
    isPublicHttpOrigin,
    showToast
  };

  window.addEventListener("DOMContentLoaded", () => {
    if (isLowEndDevice) {
      document.body.classList.add("low-end-device");
    }

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("video")) CONFIG.videoUrl = params.get("video").trim();
      if (params.get("audio")) CONFIG.audioUrl = params.get("audio").trim();
      if (params.get("qr")) CONFIG.qrUrl = params.get("qr").trim();
    } catch (e) {}

    SnowController.init();

    if ("speechSynthesis" in window && window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }

    const envelope = document.getElementById("envelope");
    if (envelope) {
      envelope.addEventListener("click", openEnvelope);
      envelope.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openEnvelope();
        }
      });
    }

    document.querySelectorAll("[data-go]").forEach((btn) => {
      btn.addEventListener("click", () => goToStep(btn.dataset.go));
    });

    document.querySelectorAll("[data-jump]").forEach((dot) => {
      dot.addEventListener("click", () => {
        const stepIdx = Number(dot.dataset.jump);
        if (stepIdx <= highestStepReached) goToStep(stepIdx);
      });
    });

    document.getElementById("music-toggle").addEventListener("click", () => {
      userToggledMusic = true;
      toggleMusic();
    });

    document.getElementById("btn-play-demo").addEventListener("click", startDemoCall);

    const overlayPlayBtn = document.getElementById("btn-video-overlay-play");
    if (overlayPlayBtn) {
      overlayPlayBtn.addEventListener("click", () => {
        const videoEl = document.getElementById("santa-video");
        if (videoEl) videoEl.play().catch(() => {});
      });
    }

    const tabCert = document.getElementById("tab-cert");
    const tabQr = document.getElementById("tab-qr");
    tabCert.addEventListener("click", () => switchKeepsakeTab("cert"));
    tabQr.addEventListener("click", () => switchKeepsakeTab("qr"));
    [tabCert, tabQr].forEach((tab) => {
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
          e.preventDefault();
          const next = e.key === "Home" ? "cert" : e.key === "End" ? "qr" : activeKeepsakeTab === "cert" ? "qr" : "cert";
          switchKeepsakeTab(next);
          document.getElementById(next === "cert" ? "tab-cert" : "tab-qr").focus();
        }
      });
    });

    const qrForm = document.getElementById("qr-url-form");
    if (qrForm) {
      qrForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = document.getElementById("qr-url-input").value.trim();
        if (!/^https?:\/\//i.test(val)) {
          showToast("Ingresa un enlace válido (https://...)");
          return;
        }
        CONFIG.qrUrl = val;
        loadExportModule().then((mod) => {
          if (mod) {
            mod.rebuildAll();
            mod.updateOriginNotice();
          }
          showToast("Código QR actualizado con tu enlace");
        });
      });
    }

    document.getElementById("btn-download-png").addEventListener("click", () => {
      loadExportModule().then((mod) => mod && mod.downloadActive(activeKeepsakeTab));
    });

    document.getElementById("btn-print").addEventListener("click", () => {
      loadExportModule().then(async (mod) => {
        if (mod) await mod.preparePrint();
        window.print();
      });
    });

    document.getElementById("btn-replay-envelope").addEventListener("click", () => replayEnvelope(false));

    window.addEventListener("beforeprint", () => {
      if (window.NorthPoleExport) window.NorthPoleExport.preparePrint();
    });

    const savedStep = restoreNavState();
    if (savedStep > 1) {
      goToStep(savedStep, true);
    }
  });
})();
