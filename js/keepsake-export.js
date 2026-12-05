/* ==========================================================================
 * keepsake-export.js — QR, Certificado PNG y Adorno QR bajo demanda (Paso 5)
 * Usa toBlob() + Blob URL y libera cada canvas al terminar para minimizar RAM
 * ========================================================================== */
(function () {
  "use strict";

  const app = window.NorthPoleApp;
  if (!app) return;

  const { CONFIG, isLowEndDevice, isPublicHttpOrigin, showToast } = app;

  let certBlobUrl = "";
  let ornamentBlobUrl = "";
  let assetsInitialized = false;
  let ornamentBuilt = false;
  let pendingDownloadTab = null;
  let qrLibPromise = null;

  function loadQRCodeLibrary() {
    if (typeof window.QRCode !== "undefined") return Promise.resolve(true);
    if (qrLibPromise) return qrLibPromise;

    qrLibPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
      s.async = true;
      s.onload = () => resolve(typeof window.QRCode !== "undefined");
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
    return qrLibPromise;
  }

  function getQRTarget() {
    if (CONFIG.qrUrl && CONFIG.qrUrl.trim() !== "") return CONFIG.qrUrl.trim();
    try {
      const u = new URL(window.location.href.split("#")[0]);
      u.searchParams.set("paso", "2");
      return u.toString();
    } catch (e) {
      return window.location.href.split("#")[0];
    }
  }

  function updateOriginNotice() {
    const box = document.getElementById("qr-origin-details");
    if (!box) return;
    const needsPublicLink = !CONFIG.qrUrl && !isPublicHttpOrigin();
    box.hidden = !needsPublicLink;
  }

  function revokeUrl(url) {
    if (url && url.startsWith("blob:")) {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }
  }

  function canvasToBlobUrl(canvas) {
    return new Promise((resolve) => {
      if (canvas.toBlob) {
        canvas.toBlob((blob) => {
          const url = blob ? URL.createObjectURL(blob) : "";
          canvas.width = 0;
          canvas.height = 0;
          resolve(url);
        }, "image/png");
      } else {
        const url = canvas.toDataURL("image/png");
        canvas.width = 0;
        canvas.height = 0;
        resolve(url);
      }
    });
  }

  function renderQRInto(id, size) {
    const box = document.getElementById(id);
    if (!box) return;
    box.innerHTML = "";
    if (typeof window.QRCode !== "undefined") {
      new window.QRCode(box, {
        text: getQRTarget(),
        width: size,
        height: size,
        colorDark: "#52060e",
        colorLight: "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } else {
      box.textContent = "Conéctate a internet para generar el QR";
    }
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(" ");
    let line = "";
    let currY = y;
    for (let i = 0; i < words.length; i++) {
      const testLine = line + words[i] + " ";
      if (ctx.measureText(testLine).width > maxWidth && i > 0) {
        ctx.fillText(line.trim(), x, currY);
        line = words[i] + " ";
        currY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), x, currY);
  }

  function whenCanvasFontsReady() {
    if (!document.fonts) return Promise.resolve();
    const loads = [
      document.fonts.load("800 84px 'Cinzel'").catch(() => {}),
      document.fonts.load("400 68px 'Great Vibes'").catch(() => {}),
      document.fonts.load("700 34px 'Nunito'").catch(() => {})
    ];
    return Promise.all(loads).then(() => document.fonts.ready).catch(() => {});
  }

  function triggerDownload(url, isQR) {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = isQR
      ? "Tarjetita-QR-Polo-Norte-2026-Anaju.png"
      : "Certificado-Polo-Norte-2026-Anaju.png";
    document.body.appendChild(a);
    a.click();
    a.remove();

    if (!CONFIG.qrUrl && !isPublicHttpOrigin()) {
      showToast(isQR
        ? "Tarjetita descargada (recuerda configurar su enlace web si la abres local)"
        : "Certificado descargado (QR local; configura el enlace web abajo si deseas)"
      );
    } else {
      showToast(isQR ? "Tarjetita QR PNG descargada" : "Certificado PNG descargado");
    }
  }

  async function buildCertificateCanvas() {
    await whenCanvasFontsReady();
    const scale = isLowEndDevice ? 0.707 : 1;
    const c = document.createElement("canvas");
    c.width = Math.round(1754 * scale);
    c.height = Math.round(1240 * scale);
    const g = c.getContext("2d");
    if (scale !== 1) g.scale(scale, scale);

    g.fillStyle = "#fdf6e3";
    g.fillRect(0, 0, 1754, 1240);
    const grad = g.createRadialGradient(877, 620, 180, 877, 620, 1020);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(1, "rgba(212,175,55,0.24)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1754, 1240);

    g.strokeStyle = "#7a0c18";
    g.lineWidth = 14;
    g.strokeRect(48, 48, 1658, 1144);
    g.strokeStyle = "#d4af37";
    g.lineWidth = 5;
    g.strokeRect(76, 76, 1602, 1088);

    g.textAlign = "center";
    const SERIF = "'Cinzel', Georgia, serif";
    const SCRIPT = "'Great Vibes', Georgia, serif";
    const SANS = "'Nunito', system-ui, sans-serif";

    g.fillStyle = "#7a0c18";
    g.font = `700 40px ${SERIF}`;
    g.fillText("✦  POLO NORTE · TALLER DE PAPÁ NOEL  ✦", 877, 180);

    g.fillStyle = "#0b132b";
    g.font = `800 84px ${SERIF}`;
    g.fillText("Certificado de Niña Buena", 877, 295);

    g.fillStyle = "#92610c";
    g.font = `700 28px ${SERIF}`;
    g.fillText("EDICIÓN ESPECIAL NAVIDAD 2026", 877, 350);

    g.fillStyle = "#3d2514";
    g.font = `600 32px ${SANS}`;
    g.fillText("Por medio del presente documento oficial se certifica que", 877, 425);

    g.fillStyle = "#7a0c18";
    g.font = `700 148px ${SERIF}`;
    g.fillText(CONFIG.nombre, 877, 565);

    g.strokeStyle = "#d4af37";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(460, 600);
    g.lineTo(1294, 600);
    g.stroke();

    g.fillStyle = "#3d2514";
    g.font = `700 34px ${SANS}`;
    g.fillText(`de ${CONFIG.edad} años, de ${CONFIG.ciudad}, figura oficialmente inscrita en la`, 877, 665);

    g.font = `700 42px ${SERIF}`;
    g.fillStyle = "#0b132b";
    g.fillText("Lista Oficial de Niñas y Niños Buenos 2026", 877, 725);

    g.font = `600 30px ${SANS}`;
    g.fillStyle = "#3d2514";
    wrapCanvasText(
      g,
      "Por su corazón dulce, alegre y cariñoso durante toda esta Navidad 2026.",
      877,
      788,
      1220,
      42
    );

    const sg = g.createRadialGradient(340, 995, 10, 340, 995, 92);
    sg.addColorStop(0, "#f6e08a");
    sg.addColorStop(0.6, "#d4af37");
    sg.addColorStop(1, "#8d6f14");
    g.fillStyle = sg;
    g.beginPath();
    g.arc(340, 995, 92, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#7a0c18";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(340, 995, 80, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#7a0c18";
    g.font = `800 22px ${SERIF}`;
    g.fillText("APROBADO", 340, 996);
    g.font = `700 16px ${SERIF}`;
    g.fillText("2026", 340, 1022);

    g.fillStyle = "#7a0c18";
    g.font = `68px ${SCRIPT}`;
    g.fillText("Papá Noel", 877, 990);
    g.strokeStyle = "#7a0c18";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(710, 1008);
    g.lineTo(1044, 1008);
    g.stroke();
    g.fillStyle = "#3d2514";
    g.font = `700 22px ${SANS}`;
    g.fillText(`Registro ${CONFIG.codigoCertificado} • Polo Norte, Navidad 2026`, 877, 1046);

    const finalize = async () => {
      const nextUrl = await canvasToBlobUrl(c);
      const oldUrl = certBlobUrl;
      certBlobUrl = nextUrl;

      const preview = document.getElementById("cert-png-preview");
      if (preview) preview.src = certBlobUrl;
      revokeUrl(oldUrl);

      if (pendingDownloadTab === "cert") {
        pendingDownloadTab = null;
        triggerDownload(certBlobUrl, false);
      }
    };

    try {
      const box = document.getElementById("cert-qr-helper");
      box.innerHTML = "";
      if (typeof window.QRCode !== "undefined") {
        new window.QRCode(box, {
          text: getQRTarget(),
          width: 204,
          height: 204,
          colorDark: "#52060e",
          colorLight: "#ffffff",
          correctLevel: window.QRCode.CorrectLevel.M
        });
        setTimeout(() => {
          const qrCanvas = box.querySelector("canvas");
          if (qrCanvas) {
            g.fillStyle = "#ffffff";
            g.fillRect(1368, 850, 232, 232);
            g.strokeStyle = "#d4af37";
            g.lineWidth = 3;
            g.strokeRect(1368, 850, 232, 232);
            g.drawImage(qrCanvas, 1382, 864, 204, 204);
            g.fillStyle = "#3d2514";
            g.font = `700 22px ${SANS}`;
            g.fillText("Escanea para oír a Papá Noel", 1484, 1114);
          }
          box.innerHTML = "";
          finalize();
        }, 60);
      } else {
        g.fillStyle = "#ffffff";
        g.fillRect(1368, 850, 232, 232);
        g.strokeStyle = "#7a0c18";
        g.lineWidth = 2;
        g.strokeRect(1368, 850, 232, 232);
        g.fillStyle = "#7a0c18";
        g.font = `700 20px ${SANS}`;
        g.fillText("QR disponible", 1484, 960);
        g.fillText("con conexión", 1484, 988);
        finalize();
      }
    } catch (err) {
      finalize();
    }
  }

  async function buildOrnamentCanvas() {
    await whenCanvasFontsReady();
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 1220;
    const g = c.getContext("2d");

    const grad = g.createLinearGradient(0, 0, 0, 1220);
    grad.addColorStop(0, "#7a0c18");
    grad.addColorStop(1, "#52060e");
    g.fillStyle = grad;
    g.fillRect(0, 0, 900, 1220);

    g.setLineDash([18, 12]);
    g.strokeStyle = "#f5d77f";
    g.lineWidth = 6;
    g.strokeRect(26, 26, 848, 1168);
    g.setLineDash([]);

    g.beginPath();
    g.arc(450, 95, 22, 0, Math.PI * 2);
    g.fillStyle = "#ffffff";
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = "#f5d77f";
    g.stroke();

    g.textAlign = "center";
    g.fillStyle = "#fde68a";
    g.font = "800 22px 'Nunito', sans-serif";
    g.fillText("RECORTAR Y COLGAR EN EL ÁRBOL", 450, 165);

    g.fillStyle = "#f5d77f";
    g.font = "700 28px 'Cinzel', Georgia, serif";
    g.fillText("POLO NORTE 2026", 450, 235);

    g.fillStyle = "#ffffff";
    g.font = "116px 'Great Vibes', Georgia, serif";
    g.fillText("Para Anaju", 450, 355);

    g.fillStyle = "#fde68a";
    g.font = "600 28px 'Nunito', sans-serif";
    g.fillText("Escanea para oír a Papá Noel", 450, 420);

    const qrCanvas = document.querySelector("#qr-container canvas");
    g.fillStyle = "#ffffff";
    g.fillRect(215, 480, 470, 470);
    if (qrCanvas) {
      g.drawImage(qrCanvas, 245, 510, 410, 410);
    } else {
      g.fillStyle = "#52060e";
      g.font = "700 26px 'Nunito', sans-serif";
      g.fillText("QR disponible con conexión", 450, 725);
    }

    g.fillStyle = "#f5d77f";
    g.font = "700 28px ui-monospace, monospace";
    g.fillText(CONFIG.codigoCertificado, 450, 1055);

    const nextUrl = await canvasToBlobUrl(c);
    const oldUrl = ornamentBlobUrl;
    ornamentBlobUrl = nextUrl;
    revokeUrl(oldUrl);

    if (pendingDownloadTab === "qr") {
      pendingDownloadTab = null;
      triggerDownload(ornamentBlobUrl, true);
    }
  }

  async function ensureReady() {
    if (assetsInitialized) return;
    assetsInitialized = true;
    await loadQRCodeLibrary();
    renderQRInto("qr-container", 140);
    buildCertificateCanvas();
  }

  async function ensureOrnamentReady() {
    if (ornamentBuilt) return;
    ornamentBuilt = true;
    await loadQRCodeLibrary();
    renderQRInto("qr-container", 140);
    buildOrnamentCanvas();
  }

  async function preparePrint() {
    await loadQRCodeLibrary();
    renderQRInto("qr-container-print", 136);
    const printImg = document.getElementById("print-cert-img");
    if (printImg && certBlobUrl) {
      printImg.src = certBlobUrl;
    } else if (!assetsInitialized) {
      await ensureReady();
    }
  }

  function downloadActive(activeTab) {
    const isQR = activeTab === "qr";
    if (isQR) {
      if (ornamentBlobUrl) {
        triggerDownload(ornamentBlobUrl, true);
      } else {
        pendingDownloadTab = "qr";
        ensureOrnamentReady();
        showToast("Preparando imagen PNG…");
      }
      return;
    }

    if (certBlobUrl) {
      triggerDownload(certBlobUrl, false);
    } else {
      pendingDownloadTab = "cert";
      ensureReady();
      showToast("Preparando imagen PNG…");
    }
  }

  function rebuildAll() {
    revokeUrl(certBlobUrl);
    revokeUrl(ornamentBlobUrl);
    certBlobUrl = "";
    ornamentBlobUrl = "";
    assetsInitialized = false;
    ornamentBuilt = false;
    ensureReady();
  }

  window.addEventListener("pagehide", () => {
    revokeUrl(certBlobUrl);
    revokeUrl(ornamentBlobUrl);
  });

  window.NorthPoleExport = {
    ensureReady,
    ensureOrnamentReady,
    updateOriginNotice,
    preparePrint,
    downloadActive,
    rebuildAll
  };
})();
