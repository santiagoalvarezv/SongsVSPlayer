// ============================================================
//  Motor de la página: escribe la letra como si fuera código.
//  Dos modos:
//   - Spotify: si config.js tiene SPOTIFY_CLIENT_ID, sigue lo
//     que suena en tu Spotify y busca la letra en lrclib.net.
//   - Local: usa cancion.mp3 + la letra de letra.js.
// ============================================================
(() => {
  const SYN = 0.016;        // segundos por carácter de "sintaxis" (llaves, console.log...)
  const SPOTIFY_LAG = 0.25; // segundos que se adelanta la letra al sonido de Spotify; ajústalo si no cuadra
  const COLORS = ["kw", "fn", "var", "type", "ctrl", "num", "var", "fn"];

  const $ = id => document.getElementById(id);
  const camera = $("camera"), viewport = $("viewport"), stage = $("stage"), audio = $("audio");
  const startEl = $("start"), startCmd = $("startCmd"), startHint = $("startHint");

  const CLIENT_ID = (window.SPOTIFY_CLIENT_ID || "").trim();
  // index.html?local fuerza el modo local aunque haya Client ID
  const MODE = CLIENT_ID && !new URLSearchParams(location.search).has("local") ? "spotify" : "local";

  // ======================================================
  //  Letra: parseo LRC
  // ======================================================
  function parseLetra(raw, perLine = 3.5) {
    const out = [];
    let auto = 1;
    for (let line of (raw || "").split(/\r?\n/)) {
      line = line.trim();
      if (!line) continue;
      let time = null;
      const m = line.match(/^\[(\d+):(\d+(?:[.:]\d+)?)\]\s*(.*)$/);
      if (m) {
        time = parseInt(m[1], 10) * 60 + parseFloat(m[2].replace(":", "."));
        line = m[3].trim();
      } else if (/^\[[a-z]+:/i.test(line)) {
        continue; // etiquetas LRC tipo [ar:artista]
      }
      if (time === null) { time = auto; auto += perLine; } else { auto = time + perLine; }
      if (line === "@hack" || line === "@normal") { out.push({ time, cmd: line }); continue; }
      if (!line) continue;
      let glitch = false;
      if (line.startsWith("!")) { glitch = true; line = line.slice(1).trim(); }
      // LRC "mejorado": <mm:ss.xx> delante de cada palabra (si la letra lo trae)
      let wordTimes = null;
      if (/<\d+:\d+(?:\.\d+)?>/.test(line)) {
        const words = [], times = [];
        let cur = time;
        for (const part of line.split(/(<\d+:\d+(?:\.\d+)?>)/)) {
          const wm = part.match(/^<(\d+):(\d+(?:\.\d+)?)>$/);
          if (wm) { cur = parseInt(wm[1], 10) * 60 + parseFloat(wm[2]); continue; }
          part.split(/\s+/).filter(Boolean).forEach((w, k) => { words.push(w); times.push(cur + k * 0.05); });
        }
        if (!words.length) continue;
        line = words.join(" ");
        wordTimes = times;
      }
      out.push({ time, text: line, glitch, wordTimes });
    }
    out.sort((a, b) => a.time - b.time);
    return out;
  }

  // ======================================================
  //  Convertir la letra en "código"
  // ======================================================
  function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  const S = (text, cls = "plain") => ({ text, cls });   // trozo de sintaxis
  const L = cls => ({ lyric: true, cls });               // hueco para la letra
  const IND = "    ";
  const NAMES = ["line", "verse", "phrase", "heartbeat", "memory", "echo", "sigh", "voice"];

  // plantillas para cada línea de la letra (dentro de un bloque)
  const LINE_TEMPLATES = [
    n => [S(IND), S("const", "kw"), S(" "), S(n, "var"), S(" = "), S('"', "str"), L("str"), S('"', "str"), S(";")],
    () => [S(IND), S("console", "var"), S("."), S("log", "fn"), S("(", "pun2"), S('"', "str"), L("str"), S('"', "str"), S(")", "pun2"), S(";")],
    () => [S(IND), S("// ", "cmt"), L("cmt")],
    () => [S(IND), S("await", "ctrl"), S(" "), S("sing", "fn"), S("(", "pun2"), S('"', "str"), L("str"), S('"', "str"), S(")", "pun2"), S(";")],
    n => [S(IND), S("let", "kw"), S(" "), S(n, "var"), S(" = "), L("mix"), S(";")],
    () => [S(IND), S("lyrics", "var"), S("."), S("push", "fn"), S("(", "pun2"), S("`", "str"), L("str"), S("`", "str"), S(")", "pun2"), S(";")],
    () => [S(IND), S("yield", "ctrl"), S(" "), S('"', "str"), L("str"), S('"', "str"), S(";")],
    () => [S(IND), S("if", "ctrl"), S(" "), S("(", "pun2"), L("mix"), S(")", "pun2"), S(" "), S("{", "pun2"), S(" "), S("}", "pun2")],
    () => [S(IND), S("return", "ctrl"), S(" "), S('"', "str"), L("str"), S('"', "str"), S(";")],
  ];

  // cabeceras de cada bloque (estrofa)
  const BLOCK_HEADERS = [
    k => [S("function", "kw"), S(" "), S(`verse${k}`, "fn"), S("(", "pun2"), S(")", "pun2"), S(" "), S("{", "pun")],
    () => [S("async", "kw"), S(" "), S("function", "kw"), S(" "), S("chorus", "fn"), S("(", "pun2"), S(")", "pun2"), S(" "), S("{", "pun")],
    (k, n) => [S("for", "ctrl"), S(" "), S("(", "pun"), S("let", "kw"), S(" "), S("i", "var"), S(" = "), S("0", "num"), S("; "), S("i", "var"), S(" < "), S(String(n), "num"), S("; "), S("i", "var"), S("++"), S(")", "pun"), S(" "), S("{", "pun")],
    () => [S("while", "ctrl"), S(" "), S("(", "pun"), S("song", "var"), S("."), S("isPlaying", "fn"), S("(", "pun2"), S(")", "pun2"), S(")", "pun"), S(" "), S("{", "pun")],
    () => [S("if", "ctrl"), S(" "), S("(", "pun"), S("you", "var"), S("."), S("missMe", "fn"), S("(", "pun2"), S(")", "pun2"), S(")", "pun"), S(" "), S("{", "pun")],
    () => [S("try", "ctrl"), S(" "), S("{", "pun")],
    k => [S("const", "kw"), S(" "), S(`stanza${k}`, "fn"), S(" = "), S("(", "pun2"), S(")", "pun2"), S(" "), S("=>", "kw"), S(" "), S("{", "pun")],
  ];

  // sílabas aproximadas (para repartir el tiempo entre palabras)
  const syllables = w => Math.max(1, (w.toLowerCase().match(/[aeiouyáéíóúü]+/g) || []).length);

  // cuánto tarda en cantarse una línea, sabiendo cuándo empieza la siguiente
  function singLength(text, gap) {
    const syl = text.split(/\s+/).reduce((n, w) => n + syllables(w), 0);
    const natural = syl * 0.3;                      // ~0.3 s por sílaba
    return Math.min(gap * 0.92, Math.max(gap * 0.55, natural));
  }

  function composeCode(events, title) {
    const lyrics = events.filter(e => !e.cmd);
    const specs = [];
    const first = lyrics.length ? lyrics[0].time : 2;
    const head = [
      [S("// ", "cmt"), S(title, "cmt")],
      [S("import", "ctrl"), S(" "), S("{", "pun"), S(" heartbeat ", "var"), S("}", "pun"), S(" "), S("from", "ctrl"), S(" "), S('"./heart.js"', "str"), S(";")],
      [],
      [S("const", "kw"), S(" "), S("song", "var"), S(" = "), S("new", "kw"), S(" "), S("Song", "type"), S("(", "pun"), S(`"${title}"`, "str"), S(")", "pun"), S(";")],
      [],
    ];
    const span = Math.min(2.5, Math.max(0.3, first - 0.9));
    head.forEach((parts, i) => specs.push({ start: 0.1 + i * span / head.length, parts }));

    // agrupar en estrofas: corte si hay un silencio largo o el bloque ya es grande
    const blocks = [];
    lyrics.forEach((l, i) => {
      const prev = lyrics[i - 1];
      if (!prev || l.time - prev.time > 4.5 || blocks[blocks.length - 1].length >= 6) blocks.push([]);
      blocks[blocks.length - 1].push(l);
    });

    blocks.forEach((block, b) => {
      const firstT = block[0].time;
      const lastT = block[block.length - 1].time;
      const nextT = blocks[b + 1] ? blocks[b + 1][0].time : lastT + 6;
      const hdr = BLOCK_HEADERS[(b + hash(title)) % BLOCK_HEADERS.length](b + 1, block.length);
      specs.push({ start: firstT - 0.55, parts: hdr });
      let singEnd = firstT;
      block.forEach((l, j) => {
        const name = NAMES[hash(l.text) % NAMES.length];
        const tpl = LINE_TEMPLATES[hash(l.text + j) % LINE_TEMPLATES.length](name);
        const li = lyrics.indexOf(l);
        const gap = Math.max(0.3, (lyrics[li + 1] ? lyrics[li + 1].time : l.time + 5) - l.time);
        const sing = l.wordTimes ? Math.max(0.3, l.wordTimes[l.wordTimes.length - 1] - l.time + 0.4) : singLength(l.text, gap);
        singEnd = l.time + sing;
        specs.push({ start: l.time, parts: tpl, text: l.text, glitch: l.glitch, sing, wordTimes: l.wordTimes });
      });
      // la llave de cierre llega cuando se termina de cantar la última línea, nunca antes
      const close = Math.min(Math.max(singEnd + 0.15, lastT + 0.05), Math.max(singEnd, nextT - 0.7));
      specs.push({ start: close, parts: [S("}", "pun")] });
      specs.push({ start: close + 0.05, parts: [] });
    });

    const end = blocks.length ? specs[specs.length - 1].start + 0.4 : 3;
    specs.push({ start: end, parts: [S("song", "var"), S("."), S("play", "fn"), S("(", "pun"), S(")", "pun"), S(";")] });
    specs.push({ start: end + 0.5, parts: [S("export", "ctrl"), S(" "), S("default", "ctrl"), S(" "), S("song", "var"), S(";")] });

    // que nunca vayan hacia atrás en el tiempo
    for (let i = 1; i < specs.length; i++) {
      if (specs[i].start <= specs[i - 1].start) {
        if (specs[i].text && !specs[i - 1].text) specs[i - 1].start = specs[i].start - 0.02; // la estructura cede
        else specs[i].start = specs[i - 1].start + 0.02;
      }
    }
    for (let i = specs.length - 2; i >= 0; i--) {
      if (specs[i].start >= specs[i + 1].start) specs[i].start = specs[i + 1].start - 0.02;
    }
    return specs;
  }

  // ======================================================
  //  Palabras importantes ("sentimiento")
  // ======================================================
  // raíz -> categoría. "=" delante significa palabra exacta.
  const FEELINGS = {
    love: ["heart", "corazon", "love", "amor", "=amo", "=ama", "kiss", "beso", "=baby", "=bebe", "=mami", "querer", "quiero", "te-quiero", "cariño", "carino", "besar", "enamor", "darling", "=mine", "=mia"],
    fire: ["fire", "fuego", "burn", "quema", "llama", "money", "dinero", "plata", "=rock", "rocking", "=flow", "power", "poder", "=gang", "=drip", "lambo", "=cash", "=boom", "=bang", "=gun", "=war", "guerra", "=rey", "=king", "=queen", "reina", "=god", "gotenks", "super", "=top"],
    sad: ["=cry", "crying", "llor", "lagrim", "tears", "pain", "dolor", "duele", "alone", "=sola", "=solo", "soledad", "=die", "dying", "muer", "morir", "broke", "roto", "rota", "herid", "triste", "sad", "lonely", "=miss", "extrañ", "extran", "olvid", "forget", "=goodbye", "adios", "=lost", "perd"],
    night: ["night", "noche", "dark", "oscur", "sombra", "shadow", "=ghost", "fantasma", "demon", "demonio", "devil", "diablo", "hell", "infierno", "=black", "negro"],
    sky: ["heaven", "cielo", "=dios", "angel", "alma", "=soul", "=sky", "star", "estrell", "=luna", "=moon", "=sol", "=sun", "forever", "siempre", "=eterno", "eternal", "paraiso", "paradise", "=gloria", "=fly", "volar", "vuelo"],
  };
  const FEEL_COLOR = { love: "#ff3d7f", fire: "#ff8a1f", sad: "#4da8ff", night: "#b26bff", sky: "#ffd54a", hook: "#00e5ff", shout: "#ff3b3b" };
  const FEEL_FX = { love: "❤", fire: "✦", sad: "•", night: "✧", sky: "★", hook: "◆", shout: "!" };
  const STOP = new Set("that this with your just like what when then they them there have from para pero como cuando donde porque todo toda todos esta este esto estoy eres somos vamos sabes quiero cause gonna wanna yeah baby".split(" "));
  const norm = w => w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ]/g, "");
  let songHot = new Map(); // palabra normalizada -> categoría

  function feelingOf(word) {
    const n = norm(word);
    if (n.length < 3) return null;
    for (const [cat, roots] of Object.entries(FEELINGS)) {
      for (const r of roots) {
        if (r[0] === "=" ? n === norm(r.slice(1)) : n.startsWith(norm(r))) return cat;
      }
    }
    return null;
  }

  // decide qué palabras de ESTA canción son importantes
  function analyzeSong(lyrics) {
    const hot = new Map();
    const counts = new Map();
    for (const l of lyrics) {
      for (const w of l.text.split(/\s+/)) {
        const n = norm(w);
        if (!n) continue;
        const f = feelingOf(w);
        if (f) hot.set(n, f);
        else if (w.length >= 3 && w === w.toUpperCase() && /[A-Z]/.test(w)) hot.set(n, "shout");
        if (n.length >= 4 && !STOP.has(n)) counts.set(n, (counts.get(n) || 0) + 1);
      }
    }
    // palabras que se repiten mucho (el gancho del estribillo)
    [...counts.entries()].filter(([n, c]) => c >= 4 && !hot.has(n))
      .sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([n]) => hot.set(n, "hook"));
    return hot;
  }

  // ======================================================
  //  Construir el DOM
  // ======================================================
  let nodes = [], commands = [], activeIndex = -2, hacked = false, manualHack = false;
  const cursorEl = document.createElement("span");
  cursorEl.id = "cursor";

  function addRow(lineNo) {
    const row = document.createElement("div");
    row.className = "row future";
    const ln = document.createElement("span");
    ln.className = "ln"; ln.textContent = lineNo;
    const code = document.createElement("span");
    code.className = "code";
    row.append(ln, code);
    camera.appendChild(row);
    return { row, code };
  }

  function makeNode(spec, lineNo) {
    const { row, code } = addRow(lineNo);
    const tokens = [];
    const push = (text, cls, zoom) => {
      const el = document.createElement("span");
      el.className = "tok " + cls;
      code.appendChild(el);
      tokens.push({ el, text, zoom, typedCount: 0, off: 0, dur: SYN });
    };
    let synChars = 0, lyrChars = 0;
    for (const p of spec.parts) {
      if (p.lyric) {
        spec.text.split(/\s+/).forEach((w, j) => {
          if (j > 0) push(" ", p.cls === "mix" ? "plain" : p.cls, false);
          const feel = songHot.get(norm(w));
          const cls = feel ? "hot hot-" + feel : p.cls === "mix" ? COLORS[(hash(w) + j) % COLORS.length] : p.cls;
          push(w, cls, true);
          tokens[tokens.length - 1].lyric = true;
          tokens[tokens.length - 1].feel = feel || null;
          if (j > 0) tokens[tokens.length - 2].lyric = true;
        });
      } else {
        push(p.text, p.cls, false);
      }
    }
    let start = spec.start, off = 0;
    const firstLyr = tokens.findIndex(t => t.lyric);
    if (firstLyr < 0) {
      // línea de pura estructura: se teclea rápido
      for (const t of tokens) { t.off = off; t.dur = t.text.trim() === "" ? 0.002 : SYN; off += t.text.length * t.dur; }
      return { rowEl: row, codeEl: code, tokens, start, typeDur: off, glitch: !!spec.glitch, chorus: !!spec.chorus, lyric: false, state: null };
    }
    // 1) la sintaxis de delante (console.log(" ...) se teclea JUSTO ANTES de que empiece a cantarse
    const pre = tokens.slice(0, firstLyr);
    const preDur = pre.reduce((n, t) => n + t.text.length, 0) * SYN;
    start = spec.start - preDur;
    for (const t of pre) { t.off = off; t.dur = t.text.trim() === "" ? 0.002 : SYN; off += t.text.length * t.dur; }
    // 2) cada palabra sale cuando se canta (reparto por sílabas, o tiempos exactos si el LRC los trae)
    const words = tokens.filter(t => t.lyric && t.zoom);
    const totalSyl = words.reduce((n, t) => n + syllables(t.text), 0);
    let acc = 0, wi = 0, lastEnd = preDur;
    for (let i = firstLyr; i < tokens.length; i++) {
      const t = tokens[i];
      if (!t.lyric) break;
      if (!t.zoom) { t.off = lastEnd; t.dur = 0.002; continue; } // espacio entre palabras
      const at = spec.wordTimes ? spec.wordTimes[wi] - spec.start : spec.sing * acc / totalSyl;
      const next = spec.wordTimes && spec.wordTimes[wi + 1] != null ? spec.wordTimes[wi + 1] - spec.start : spec.sing * (acc + syllables(t.text)) / totalSyl;
      const slot = Math.max(0.05, next - at);
      t.off = preDur + Math.max(0, at);
      t.dur = Math.min(0.05, Math.max(0.008, slot * 0.6 / t.text.length)); // la palabra se teclea dentro de su hueco
      lastEnd = t.off + t.text.length * t.dur;
      // el espacio anterior aparece justo cuando empieza la palabra
      if (i > firstLyr && !tokens[i - 1].zoom) tokens[i - 1].off = t.off - 0.001;
      acc += syllables(t.text); wi++;
    }
    // 3) la sintaxis de cierre ("); ) al terminar la frase
    off = lastEnd;
    for (const t of tokens) {
      if (t.lyric || tokens.indexOf(t) < firstLyr) continue;
      t.off = off; t.dur = SYN; off += t.text.length * SYN;
    }
    return { rowEl: row, codeEl: code, tokens, start, typeDur: off, glitch: !!spec.glitch, chorus: !!spec.chorus, lyric: true, state: null };
  }

  function buildDocument(events, title, notes = []) {
    camera.innerHTML = "";
    commands = events.filter(e => e.cmd);
    let specs;
    if (notes.length) {
      specs = [[S("// ", "cmt"), S(title, "cmt")], ...notes.map(n => [S("// ", "cmt"), S(n, "cmt")])]
        .map((parts, i) => ({ start: -10 + i * 0.01, parts }));
    } else {
      const lyr = events.filter(e => !e.cmd);
      songHot = analyzeSong(lyr);
      const seen = new Map();
      lyr.forEach(l => { const k = norm(l.text.replace(/\s+/g, "")); seen.set(k, (seen.get(k) || 0) + 1); });
      specs = composeCode(events, title);
      for (const sp of specs) if (sp.text && seen.get(norm(sp.text.replace(/\s+/g, ""))) >= 2) sp.chorus = true;
    }
    nodes = specs.map((s, i) => makeNode(s, i + 1));
    // la sintaxis de delante adelanta un poco algunas líneas: mantener el orden
    for (let i = nodes.length - 1; i > 0; i--) {
      if (nodes[i - 1].start >= nodes[i].start) nodes[i - 1].start = nodes[i].start - 0.01;
    }
    activeIndex = -2;
    if (nodes[0]) nodes[0].codeEl.appendChild(cursorEl);
    document.title = title;
  }

  function setNode(node, e, animate) {
    const key = e === Infinity ? "full" : e < 0 ? "empty" : null;
    if (key && node.state === key) return;
    node.state = key;
    for (const tok of node.tokens) {
      const n = e < tok.off ? 0 : Math.min(tok.text.length, Math.floor((e - tok.off) / tok.dur) + 1);
      if (tok.typedCount === n) continue;
      const wasDone = tok.typedCount === tok.text.length;
      tok.el.textContent = tok.text.slice(0, n);
      tok.typedCount = n;
      const done = n === tok.text.length;
      if (done && !wasDone && animate && tok.zoom) {
        const anim = tok.feel ? "slam" : "word-zoom";
        tok.el.classList.remove("word-zoom", "slam"); void tok.el.offsetWidth; tok.el.classList.add(anim);
        if (tok.feel) hit(tok);
        else fx.boost = Math.max(fx.boost, node.chorus ? 0.012 : 0.006);
      } else if (!done) tok.el.classList.remove("word-zoom", "slam");
    }
  }

  function placeCursor(node) {
    let target = null;
    for (const tok of node.tokens) { if (tok.typedCount > 0) target = tok.el; }
    if (target) { if (target.nextSibling !== cursorEl) target.after(cursorEl); }
    else if (cursorEl.parentElement !== node.codeEl) node.codeEl.prepend(cursorEl);
  }

  // ======================================================
  //  Reloj
  // ======================================================
  const clock = {
    running: false, base: 0, at: 0,
    now() { return this.running ? this.base + (performance.now() - this.at) / 1000 : this.base; },
    set(t, running) { this.base = Math.max(0, t); this.at = performance.now(); this.running = running; },
  };
  let hasAudio = false, started = false;
  const now = () => (MODE === "local" && hasAudio ? audio.currentTime : clock.now());

  // ======================================================
  //  Cámara
  // ======================================================
  const cam = { x: 0, y: 0 };
  const fx = { boost: 0, shake: 0 };
  const fxLayer = $("fx"), flashEl = $("flash");

  function hit(tok) {
    const color = FEEL_COLOR[tok.feel];
    fx.boost = Math.max(fx.boost, 0.07);
    fx.shake = Math.max(fx.shake, 9);
    const r = tok.el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    flashEl.style.background = `radial-gradient(circle at ${cx}px ${cy}px, ${color}55 0, ${color}22 18%, transparent 55%)`;
    flashEl.classList.remove("on"); void flashEl.offsetWidth; flashEl.classList.add("on");
    for (let i = 0; i < 14; i++) {
      const p = document.createElement("span");
      p.className = "pt";
      p.textContent = FEEL_FX[tok.feel];
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 140;
      p.style.left = cx + "px"; p.style.top = cy + "px"; p.style.color = color;
      p.style.fontSize = (10 + Math.random() * 18) + "px";
      p.style.setProperty("--dx", Math.cos(a) * d + "px");
      p.style.setProperty("--dy", Math.sin(a) * d - 40 + "px");
      p.style.setProperty("--r", (Math.random() * 360 - 180) + "deg");
      fxLayer.appendChild(p);
      setTimeout(() => p.remove(), 1000);
    }
  }
  function offsetIn(el, root) {
    let x = 0, y = 0;
    while (el && el !== root) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
    return { x, y };
  }
  function updateCamera(t, dt) {
    const vh = viewport.clientHeight, vw = viewport.clientWidth;
    let tx = 0, ty = 0;
    if (cursorEl.isConnected) {
      const p = offsetIn(cursorEl, camera);
      ty = p.y - vh * 0.42;
      tx = Math.max(0, p.x - vw * 0.85); // solo se mueve a la derecha si la línea no cabe
    }
    const k = 1 - Math.pow(0.0025, dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    camera.style.transform = `translate(${-cam.x + vw * 0.06}px, ${-cam.y}px)`;
    // golpe de zoom y temblor que se apagan solos
    fx.boost *= Math.pow(0.004, dt);
    fx.shake *= Math.pow(0.002, dt);
    const sx = (Math.random() - 0.5) * fx.shake, sy = (Math.random() - 0.5) * fx.shake;
    const breathe = started ? Math.sin(t * 2.2) * 0.004 : 0; // respira suave
    stage.style.transform = `translate(${sx}px, ${sy}px) scale(${1 + fx.boost + breathe})`;
  }

  // ======================================================
  //  Bucle principal
  // ======================================================
  let last = performance.now(), lastT = 0;
  function frame(ts) {
    const rawDt = (ts - last) / 1000, dt = Math.min(0.1, rawDt); last = ts;
    const t = now();
    const step = t - lastT, smooth = step > -0.05 && step < rawDt + 0.3; // sin saltos (adelantar/atrasar): se permiten los efectos
    lastT = t;

    let wantHack = manualHack;
    for (const c of commands) { if (c.time <= t) wantHack = manualHack || c.cmd === "@hack"; }
    if (wantHack !== hacked) { hacked = wantHack; document.body.classList.toggle("hacked-mode", hacked); }

    let idx = -1;
    for (let i = 0; i < nodes.length; i++) { if (nodes[i].start <= t) idx = i; else break; }
    if (idx !== activeIndex) {
      nodes.forEach((n, i) => {
        if (i < idx) setNode(n, smooth ? t - n.start : Infinity, false);
        else if (i > idx) setNode(n, -1, false);
        n.rowEl.classList.toggle("future", i > idx);
        n.rowEl.classList.toggle("past", i < idx);
        n.rowEl.classList.toggle("active", i === idx);
        n.rowEl.classList.toggle("glitch", i === idx && n.glitch);
        n.rowEl.classList.toggle("chorus", n.chorus && i <= idx);
      });
      if (smooth && idx > activeIndex && nodes[idx]) {
        const n = nodes[idx];
        n.rowEl.classList.remove("enter"); void n.rowEl.offsetWidth; n.rowEl.classList.add("enter");
        if (n.lyric) fx.boost = Math.max(fx.boost, n.chorus ? 0.035 : 0.018);
        if (n.chorus) fx.shake = Math.max(fx.shake, 3);
      }
      activeIndex = idx;
    }
    // si una línea anterior aún se está cantando, sigue saliendo palabra a palabra
    for (let i = Math.max(0, idx - 3); i < idx; i++) {
      const n = nodes[i];
      if (n.state !== "full") {
        const e = t - n.start;
        setNode(n, smooth ? e : Infinity, smooth);
        if (e >= n.typeDur) n.state = "full";
      }
    }
    if (idx >= 0) {
      const node = nodes[idx];
      const e = t - node.start;
      setNode(node, e, smooth);
      placeCursor(node);
      cursorEl.classList.toggle("typing", e < node.typeDur);
    }

    updateCamera(t, dt);
    requestAnimationFrame(frame);
  }

  // ======================================================
  //  MODO LOCAL (cancion.mp3 + letra.js)
  // ======================================================
  function initLocal() {
    // index.html?local&demo=en usa la demo en inglés de demo-en.js
    const demoEn = new URLSearchParams(location.search).get("demo") === "en" && window.DEMO_EN;
    if (demoEn) buildDocument(parseLetra(demoEn.lyrics), demoEn.title);
    else buildDocument(parseLetra(window.LETRA, window.SEGUNDOS_POR_LINEA || 3.5), window.TITULO || "lirik musik");
    audio.src = window.CANCION || "cancion.mp3";
    audio.addEventListener("canplay", () => { hasAudio = true; }, { once: true });
    audio.addEventListener("error", () => { hasAudio = false; });
    startCmd.textContent = "node letra.js";
    startHint.textContent = "clic o Enter para ejecutar · Espacio pausa · R reinicia · ← → 5 s · F pantalla completa";

    const start = () => {
      if (started) return;
      started = true;
      startEl.classList.add("hide");
      clock.set(0, true);
      audio.play().then(() => { hasAudio = true; }).catch(() => { hasAudio = false; });
    };
    const seek = t => { t = Math.max(0, t); if (hasAudio) audio.currentTime = t; clock.set(t, clock.running); };
    startEl.addEventListener("click", start);
    // index.html?local&autostart&t=12 arranca solo en el segundo 12 (útil para capturas)
    const qs = new URLSearchParams(location.search);
    if (qs.has("autostart")) { start(); if (qs.get("t")) seek(parseFloat(qs.get("t"))); }
    window.addEventListener("keydown", e => {
      if (!started && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); start(); return; }
      if (!started) return;
      if (e.key === " ") {
        e.preventDefault();
        if (hasAudio) audio.paused ? audio.play() : audio.pause();
        else clock.set(clock.now(), !clock.running);
      }
      else if (e.key === "r" || e.key === "R") { seek(0); if (hasAudio) audio.play(); else clock.set(0, true); }
      else if (e.key === "ArrowRight") seek(now() + 5);
      else if (e.key === "ArrowLeft") seek(now() - 5);
    });
  }

  // ======================================================
  //  MODO SPOTIFY
  // ======================================================
  const REDIRECT_URI = location.origin + location.pathname.replace(/index\.html$/, "");
  const SCOPES = "user-read-currently-playing user-read-playback-state";
  const spotify = { trackId: null };

  function b64url(bytes) {
    return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  async function login() {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    localStorage.setItem("sp_verifier", verifier);
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    location.href = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
      client_id: CLIENT_ID, response_type: "code", redirect_uri: REDIRECT_URI,
      code_challenge_method: "S256", code_challenge: challenge, scope: SCOPES,
    });
  }

  async function tokenRequest(params) {
    const r = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: CLIENT_ID, ...params }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error_description || j.error || "token");
    localStorage.setItem("sp_access", j.access_token);
    if (j.refresh_token) localStorage.setItem("sp_refresh", j.refresh_token);
    localStorage.setItem("sp_expires", String(Date.now() + (j.expires_in - 60) * 1000));
    return j.access_token;
  }

  async function getToken() {
    const access = localStorage.getItem("sp_access");
    if (access && Date.now() < +localStorage.getItem("sp_expires")) return access;
    const refresh = localStorage.getItem("sp_refresh");
    if (!refresh) return null;
    try { return await tokenRequest({ grant_type: "refresh_token", refresh_token: refresh }); }
    catch { localStorage.removeItem("sp_refresh"); return null; }
  }

  function logout() {
    ["sp_access", "sp_refresh", "sp_expires", "sp_verifier"].forEach(k => localStorage.removeItem(k));
    location.href = REDIRECT_URI;
  }

  async function fetchLyrics(track) {
    const artist = track.artists.map(a => a.name)[0] || "";
    const q = new URLSearchParams({
      track_name: track.name, artist_name: artist,
      album_name: track.album ? track.album.name : "", duration: Math.round(track.duration_ms / 1000),
    });
    try {
      const r = await fetch("https://lrclib.net/api/get?" + q);
      if (r.ok) {
        const j = await r.json();
        if (j.syncedLyrics) return { synced: j.syncedLyrics };
        if (j.instrumental) return { instrumental: true };
      }
    } catch {}
    try {
      const r = await fetch("https://lrclib.net/api/search?" + new URLSearchParams({ track_name: track.name, artist_name: artist }));
      if (r.ok) {
        const list = await r.json();
        const synced = list.find(x => x.syncedLyrics);
        if (synced) return { synced: synced.syncedLyrics };
        const plain = list.find(x => x.plainLyrics);
        if (plain) return { plain: plain.plainLyrics };
      }
    } catch {}
    return null;
  }

  async function loadTrack(track) {
    spotify.trackId = track.id;
    const duration = track.duration_ms / 1000;
    const title = `${track.artists.map(a => a.name).join(", ")} - ${track.name}`;
    buildDocument([], title, ["loading lyrics..."]);
    const lyr = await fetchLyrics(track);
    if (spotify.trackId !== track.id) return; // cambió de canción mientras buscaba
    if (lyr && lyr.synced) buildDocument(parseLetra(lyr.synced), title);
    else if (lyr && lyr.plain) {
      const lines = lyr.plain.split(/\r?\n/).filter(x => x.trim());
      buildDocument(parseLetra(lines.join("\n"), duration * 0.85 / Math.max(1, lines.length)), title);
    } else if (lyr && lyr.instrumental) buildDocument([], title, ["instrumental"]);
    else buildDocument([], title, ["lyrics not found on lrclib.net"]);
  }

  function idle(msg) {
    if (spotify.trackId !== "idle:" + msg) {
      spotify.trackId = "idle:" + msg;
      clock.set(0, false);
      buildDocument([], "lirik musik", [msg]);
    }
  }

  let polling = false;
  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const token = await getToken();
      if (!token) { showSpotifyLogin(); return; }
      const sent = performance.now();
      const r = await fetch("https://api.spotify.com/v1/me/player/currently-playing", { headers: { Authorization: "Bearer " + token } });
      const latency = (performance.now() - sent) / 2000;
      if (r.status === 401) { localStorage.removeItem("sp_access"); return; }
      if (r.status === 429) return;
      if (r.status === 204 || !r.ok) { idle(r.ok ? "play a song on Spotify..." : `Spotify returned ${r.status}`); return; }
      const j = await r.json();
      if (!j.item || j.currently_playing_type !== "track") { idle("play a song on Spotify..."); return; }
      if (j.item.id !== spotify.trackId) loadTrack(j.item);
      const pos = j.progress_ms / 1000 + (j.is_playing ? latency + SPOTIFY_LAG : 0);
      if (Math.abs(pos - clock.now()) > 0.35 || clock.running !== j.is_playing) clock.set(pos, j.is_playing);
    } catch {
      idle("no connection to Spotify");
    } finally {
      polling = false;
    }
  }

  function showSpotifyLogin(err) {
    startEl.classList.remove("hide");
    startCmd.textContent = "npm run spotify";
    startHint.textContent = err ? "error: " + err + " · clic para reintentar" : "clic o Enter para conectar con tu Spotify";
  }

  async function initSpotify() {
    // Spotify solo acepta 127.0.0.1, no "localhost"
    if (location.hostname === "localhost") {
      location.replace(location.href.replace("//localhost", "//127.0.0.1"));
      return;
    }
    buildDocument([], "lirik musik", ["connecting to Spotify..."]);
    const params = new URLSearchParams(location.search);
    if (params.get("error")) { history.replaceState(null, "", REDIRECT_URI); showSpotifyLogin(params.get("error")); }
    else if (params.get("code")) {
      try {
        await tokenRequest({
          grant_type: "authorization_code", code: params.get("code"),
          redirect_uri: REDIRECT_URI, code_verifier: localStorage.getItem("sp_verifier") || "",
        });
      } catch (e) { showSpotifyLogin(e.message); }
      history.replaceState(null, "", REDIRECT_URI);
    }

    startEl.addEventListener("click", login);
    window.addEventListener("keydown", e => {
      if (!startEl.classList.contains("hide") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); login(); }
      else if (e.key === "l" || e.key === "L") logout();
    });

    if (await getToken()) {
      startEl.classList.add("hide");
      started = true;
      poll();
      setInterval(poll, 1000);
    } else if (!params.get("error")) showSpotifyLogin();
  }

  // ======================================================
  //  Teclas comunes y arranque
  // ======================================================
  window.addEventListener("keydown", e => {
    if (e.key === "f" || e.key === "F") {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    } else if (e.key === "h" || e.key === "H") {
      manualHack = !manualHack;
    }
  });

  if (MODE === "spotify" && location.protocol === "file:") {
    buildDocument([], "lirik musik", ["open this page with Live Server (right click index.html > Open with Live Server)"]);
    startEl.classList.add("hide");
  } else if (MODE === "spotify") {
    initSpotify();
  } else {
    initLocal();
  }
  requestAnimationFrame(frame);
})();
