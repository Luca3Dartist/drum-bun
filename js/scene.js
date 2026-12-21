const Scene = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const INK = "#1b1640";
  const CREAM = "#fffdf7";
  const FONT = "Nunito, 'Arial Rounded MT Bold', Arial, sans-serif";
  const PX = 1.6;
  const CAR_SCALE = 1.3;
  const CAR_Y = 247;
  const VIEW_H = 375;
  const CAR_FRONT = 166 * CAR_SCALE;
  const ROAD_TOP = 296;
  const TRACK_METERS = 7000;
  const TRACK_PX = TRACK_METERS * PX;
  const FLAG_STYLE = {
    start: { fill: CREAM, text: INK, top: 178 },
    pass: { fill: "#35c46a", text: INK, top: 120 },
    avg: { fill: "#3a86ff", text: CREAM, top: 178 },
    best: { fill: "#ffc233", text: INK, top: 236 },
    finish: { fill: "#ff5d73", text: INK, top: 140 }
  };
  const CONFETTI = ["#ff5d73", "#ffc233", "#35c46a", "#3a86ff", "#fffdf7", "#b388ff"];

  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const layers = {};
  let CAR_X = 210;
  let viewW = 1200;
  let svgEl = null;
  let sunParts = [];
  let wheels = [];
  let carBody = null;
  let hazard = null;
  let meters = 0;
  let drive = null;
  let checkpoints = [];
  let particles = [];
  let last = 0;
  let clock = 0;
  let shakeLeft = 0;
  let puffTimer = 0;
  let onMeters = () => {};

  const rng = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const tree = (x, s, fill) =>
    `<g transform="translate(${x} 294) scale(${s})"><rect x="-7" y="-48" width="14" height="50" rx="4" fill="#9a6a4f" stroke="${INK}" stroke-width="5"/>` +
    `<circle cx="0" cy="-82" r="40" fill="${fill}" stroke="${INK}" stroke-width="5"/><circle cx="-13" cy="-94" r="9" fill="#ffffff" opacity=".22"/></g>`;

  const pine = (x, s) =>
    `<g transform="translate(${x} 294) scale(${s})"><rect x="-6" y="-26" width="12" height="28" rx="3" fill="#9a6a4f" stroke="${INK}" stroke-width="5"/>` +
    `<path d="M0 -136 L40 -22 H-40 Z" fill="#1f9d73" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-6 -104 L0 -122 L6 -104" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".3"/></g>`;

  const bush = (x, y, s, fill) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-44 0 H44 a20 20 0 0 0 -6 -34 a24 24 0 0 0 -44 -8 a22 22 0 0 0 -38 42 Z" fill="${fill}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>`;

  const house = (x, wall, roof) =>
    `<g transform="translate(${x} 294)"><rect x="-44" y="-62" width="88" height="64" rx="5" fill="${wall}" stroke="${INK}" stroke-width="5"/>` +
    `<path d="M-56 -60 L0 -108 L56 -60 Z" fill="${roof}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
    `<rect x="-10" y="-34" width="22" height="36" rx="4" fill="#9a6a4f" stroke="${INK}" stroke-width="4"/>` +
    `<rect x="-34" y="-44" width="18" height="18" rx="3" fill="#bfe9ff" stroke="${INK}" stroke-width="4"/><rect x="20" y="-44" width="18" height="18" rx="3" fill="#bfe9ff" stroke="${INK}" stroke-width="4"/></g>`;

  const cloud = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-40 0 H40 a18 18 0 0 0 0 -36 a26 26 0 0 0 -48 -10 a20 20 0 0 0 -32 46 Z" fill="${CREAM}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>`;

  const buildBackdrop = () => {
    const r = rng(7);
    let clouds = "";
    for (let x = 60; x < 4800; x += 190 + r() * 160) clouds += cloud(x, 46 + r() * 92, 0.8 + r() * 0.7);
    let mountains = "";
    for (let x = -160; x < 5600; x += 170 + r() * 120) {
      const w = 280 + r() * 160;
      const h = 120 + r() * 100;
      const fill = r() > 0.5 ? "#7b6fde" : "#6a5fd0";
      const cx = x + w / 2;
      const top = 270 - h;
      mountains +=
        `<path d="M${x} 270 L${cx} ${top} L${x + w} 270 Z" fill="${fill}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
        `<path d="M${cx - w * 0.11} ${top + h * 0.22} L${cx} ${top} L${cx + w * 0.11} ${top + h * 0.22} L${cx + w * 0.04} ${top + h * 0.16} L${cx - w * 0.03} ${top + h * 0.25} Z" fill="#ecebff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    }
    let hills = "";
    for (let x = -260; x < 7600; x += 200 + r() * 170) {
      const fill = r() > 0.5 ? "#3fb489" : "#57c796";
      hills += `<ellipse cx="${x}" cy="304" rx="${230 + r() * 130}" ry="${78 + r() * 56}" fill="${fill}" stroke="${INK}" stroke-width="5"/>`;
    }
    return { clouds, mountains, hills };
  };

  const buildRoadside = () => {
    const r = rng(21);
    let back = "";
    for (let x = -420; x < TRACK_PX + 4000; x += 120 + r() * 190) {
      const pick = r();
      if (pick < 0.4) back += tree(x, 0.75 + r() * 0.5, ["#2fbf71", "#49d17d", "#1faa80", "#ffb347"][Math.floor(r() * 4)]);
      else if (pick < 0.68) back += pine(x, 0.7 + r() * 0.5);
      else if (pick < 0.9) back += bush(x, 296, 0.6 + r() * 0.5, r() > 0.5 ? "#35c486" : "#ff8fab");
      else back += house(x, ["#fff1c9", "#ffd6e0", "#d9f2ff"][Math.floor(r() * 3)], ["#ff5d73", "#7b6fde", "#ff9f1c"][Math.floor(r() * 3)]);
    }
    return { back };
  };

  const kmStones = () => {
    let out = "";
    for (let km = 1; km <= 6; km++) {
      const x = CAR_X + CAR_FRONT + km * 1000 * PX;
      out +=
        `<g transform="translate(${x} 294) scale(1.3)"><path d="M-21 2 V-22 a10 10 0 0 1 10 -10 h22 a10 10 0 0 1 10 10 V2 Z" fill="${CREAM}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
        `<rect x="-21" y="-32" width="42" height="11" rx="5" fill="#ff5d73" stroke="${INK}" stroke-width="4"/>` +
        `<text x="0" y="-5" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="12" fill="${INK}">${km} km</text></g>`;
    }
    return out;
  };

  const carMarkup = () =>
    `<ellipse cx="86" cy="91" rx="82" ry="7" fill="${INK}" opacity=".28"/>` +
    `<g id="car-body">` +
    `<path d="M166 70 V52 Q166 40 152 38 L130 34 Q116 8 88 8 H62 Q40 8 28 34 L16 38 Q8 42 8 54 V70 Q8 75 14 75 H160 Q166 75 166 70 Z" fill="#ff5d73" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="M14 58 H160" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".28"/>` +
    `<path d="M88 17 Q108 17 118 36 H88 Z" fill="#bfe9ff" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>` +
    `<path d="M79 17 H64 Q48 18 38 36 H79 Z" fill="#bfe9ff" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>` +
    `<path d="M83.5 38 V70" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
    `<rect x="64" y="44" width="13" height="5" rx="2.5" fill="${INK}"/>` +
    `<rect x="118" y="29" width="11" height="8" rx="3" fill="#ff5d73" stroke="${INK}" stroke-width="3.5"/>` +
    `<rect x="154" y="42" width="12" height="12" rx="4.5" fill="#fff3b0" stroke="${INK}" stroke-width="3.5"/>` +
    `<path d="M150 63 H166" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` +
    `<rect id="car-hazard" x="8" y="46" width="8" height="12" rx="3" fill="#ff9f1c" stroke="${INK}" stroke-width="3.5"/>` +
    `</g>` +
    [44, 130].map((x) =>
      `<g class="wheel" data-x="${x}" transform="translate(${x} 72)"><circle r="17" fill="#2b2650" stroke="${INK}" stroke-width="5"/>` +
      `<circle r="8" fill="#e9ecf8" stroke="${INK}" stroke-width="3"/><path d="M-8 0 H8 M0 -8 V8" stroke="${INK}" stroke-width="2.5"/></g>`
    ).join("");

  const measure = () => {
    const box = svgEl.getBoundingClientRect();
    if (!box.width || !box.height) return { total: VIEW_H, width: 1200 };
    const total = Math.min(620, Math.max(VIEW_H, (900 * box.height) / box.width));
    return { total, width: (total * box.width) / box.height };
  };

  const fit = () => {
    const size = measure();
    viewW = size.width;
    svgEl.setAttribute("viewBox", `0 ${VIEW_H - size.total} ${size.width} ${size.total}`);
    const sunX = Math.max(viewW - 250, 300);
    sunParts.forEach((part) => part.setAttribute("cx", sunX));
  };

  const init = (svg) => {
    svgEl = svg;
    const width = measure().width;
    CAR_X = width < 1000 ? 40 : width < 1300 ? 120 : 210;
    const backdrop = buildBackdrop();
    const roadside = buildRoadside();
    svg.setAttribute("preserveAspectRatio", "xMinYMax meet");
    svg.innerHTML =
      `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3fc4"/><stop offset=".6" stop-color="#5f8bff"/><stop offset="1" stop-color="#a6ecff"/></linearGradient></defs>` +
      `<rect x="-10" y="-300" width="9000" height="${VIEW_H + 300}" fill="url(#sky)"/>` +
      `<circle class="sun" cx="1010" cy="108" r="74" fill="#fff3b0" opacity=".35"/><circle class="sun" cx="1010" cy="108" r="46" fill="#ffd23f" stroke="${INK}" stroke-width="5"/>` +
      `<g id="l-clouds">${backdrop.clouds}</g><g id="l-mountains">${backdrop.mountains}</g><g id="l-hills">${backdrop.hills}</g>` +
      `<rect x="-10" y="268" width="9000" height="140" fill="#6fd08c" stroke="${INK}" stroke-width="5"/>` +
      `<g id="l-world">${roadside.back}` +
      `<rect x="-800" y="${ROAD_TOP}" width="${TRACK_PX + 5600}" height="76" fill="#45426b" stroke="${INK}" stroke-width="5"/>` +
      `<line x1="-800" x2="${TRACK_PX + 4700}" y1="334" y2="334" stroke="${CREAM}" stroke-width="5" stroke-dasharray="46 40" opacity=".9"/>` +
      `${kmStones()}<g id="l-flags"></g></g>` +
      `<g id="l-fx-back"></g>` +
      `<g id="car" transform="translate(${CAR_X} ${CAR_Y}) scale(${CAR_SCALE})">${carMarkup()}</g>` +
      `<g id="l-fx"></g>`;
    ["clouds", "mountains", "hills", "world", "flags", "fx", "fx-back"].forEach((k) => {
      layers[k] = svg.querySelector(`#l-${k}`);
    });
    wheels = Array.from(svg.querySelectorAll(".wheel"));
    carBody = svg.querySelector("#car");
    hazard = svg.querySelector("#car-hazard");
    sunParts = Array.from(svg.querySelectorAll(".sun"));
    fit();
    window.addEventListener("resize", fit);
    apply(0);
    requestAnimationFrame((t) => {
      last = t;
      requestAnimationFrame(frame);
    });
  };

  const apply = (m) => {
    meters = m;
    const cam = m * PX;
    layers.world.setAttribute("transform", `translate(${-cam} 0)`);
    layers.hills.setAttribute("transform", `translate(${-cam * 0.32} 0)`);
    layers.mountains.setAttribute("transform", `translate(${-cam * 0.14} 0)`);
    layers.clouds.setAttribute("transform", `translate(${-cam * 0.06} 0)`);
    const angle = ((cam / (17 * CAR_SCALE)) * 180) / Math.PI;
    wheels.forEach((w) => w.setAttribute("transform", `translate(${w.dataset.x} 72) rotate(${angle % 360})`));
    onMeters(m);
  };

  const setCheckpoints = (list) => {
    checkpoints = list.map((cp) => ({ ...cp, passed: false }));
    layers.flags.innerHTML = checkpoints.map((cp, i) => {
      const style = FLAG_STYLE[cp.kind];
      const x = CAR_X + CAR_FRONT + cp.m * PX;
      const width = Math.max(cp.label.length * 13, cp.sub.length * 9.5) + 30;
      const stripe = cp.kind === "finish" || cp.kind === "start"
        ? `<rect x="-6" y="${ROAD_TOP + 2}" width="12" height="72" fill="${CREAM}" stroke="${INK}" stroke-width="3"/><path d="M-6 ${ROAD_TOP + 14} h12 M-6 ${ROAD_TOP + 26} h12 M-6 ${ROAD_TOP + 38} h12 M-6 ${ROAD_TOP + 50} h12 M-6 ${ROAD_TOP + 62} h12" stroke="${INK}" stroke-width="3"/>`
        : `<rect x="-6" y="${ROAD_TOP + 2}" width="12" height="72" fill="${style.fill}" stroke="${INK}" stroke-width="3"/>`;
      return (
        `<g class="flag" data-i="${i}" transform="translate(${x} 0)">${stripe}` +
        `<rect x="-4" y="${style.top - 6}" width="8" height="${ROAD_TOP - style.top + 6}" rx="3" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>` +
        `<circle cx="0" cy="${style.top - 8}" r="7" fill="#ffc233" stroke="${INK}" stroke-width="4"/>` +
        `<g class="banner"><rect x="4" y="${style.top}" width="${width}" height="52" rx="11" fill="${style.fill}" stroke="${INK}" stroke-width="4"/>` +
        `<text x="${4 + width / 2}" y="${style.top + 23}" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="19" fill="${style.text}">${cp.label}</text>` +
        `<text x="${4 + width / 2}" y="${style.top + 42}" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="14" fill="${style.text}" opacity=".85">${cp.sub}</text></g></g>`
      );
    }).join("");
  };

  const spawn = (layer, markup, props) => {
    const el = document.createElementNS(NS, "g");
    el.innerHTML = markup;
    layers[layer].appendChild(el);
    particles.push({ el, age: 0, rot: 0, vr: 0, g: 0, grow: 0, scale: 1, ...props });
  };

  const confetti = (count, x = CAR_X + 112, y = 236) => {
    if (reduced) return;
    for (let i = 0; i < count; i++) {
      const color = CONFETTI[i % CONFETTI.length];
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 190 + Math.random() * 260;
      spawn("fx", `<rect x="-6" y="-4" width="12" height="8" rx="2" fill="${color}" stroke="${INK}" stroke-width="2.5"/>`, {
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620, life: 1.2 + Math.random() * 0.7, vr: (Math.random() - 0.5) * 900
      });
    }
  };

  const floatText = (text, color) => {
    spawn("fx", `<text text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="40" fill="${color}" stroke="${INK}" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${text}</text>`, {
      x: CAR_X + 112, y: 232, vx: 0, vy: -52, life: 1.5
    });
  };

  const smoke = () => {
    if (reduced) return;
    for (let i = 0; i < 7; i++) {
      spawn("fx", `<circle r="13" fill="#8d8aa8" stroke="${INK}" stroke-width="4"/>`, {
        x: CAR_X + 190 + Math.random() * 18, y: CAR_Y + 44, vx: 10 + Math.random() * 30, vy: -60 - Math.random() * 50, life: 1 + Math.random() * 0.5, grow: 0.9, scale: 0.5
      });
    }
  };

  const stall = () => {
    shakeLeft = 0.55;
    smoke();
  };

  const driveTo = (target, opts = {}) => {
    const from = meters;
    const dist = Math.abs(target - from);
    const dur = reduced ? 0.25 : Math.min(2.3, 1.1 + dist / 900);
    drive = { from, to: target, t: 0, dur, onPass: opts.onPass, onDone: opts.onDone };
  };

  const jump = (m) => {
    drive = null;
    apply(m);
  };

  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    clock += dt;
    let speed = 0;
    if (drive) {
      drive.t += dt;
      const k = Math.min(1, drive.t / drive.dur);
      const next = drive.from + (drive.to - drive.from) * ease(k);
      speed = (next - meters) / Math.max(dt, 0.001);
      apply(next);
      checkpoints.forEach((cp, i) => {
        if (!cp.passed && cp.m > drive.from && next >= cp.m) {
          cp.passed = true;
          const flag = layers.flags.querySelector(`[data-i="${i}"]`);
          if (flag) flag.classList.add("passed");
          confetti(14, CAR_X + CAR_FRONT + 10, FLAG_STYLE[cp.kind].top + 20);
          if (drive.onPass) drive.onPass(cp);
        }
      });
      if (k >= 1) {
        const done = drive.onDone;
        drive = null;
        if (done) done();
      }
    }
    let dx = 0;
    let dy = Math.sin(clock * 5) * 0.7;
    let tilt = 0;
    if (speed > 40) {
      dy = Math.sin(clock * 26) * 1.6;
      tilt = -Math.min(2.4, speed / 700);
      puffTimer -= dt;
      if (puffTimer <= 0 && !reduced) {
        puffTimer = 0.07;
        spawn("fx-back", `<circle r="9" fill="${CREAM}" stroke="${INK}" stroke-width="3.5"/>`, {
          x: CAR_X + 4, y: CAR_Y + 86, vx: -150 - Math.random() * 90, vy: -22 - Math.random() * 30, life: 0.6, grow: 1.3, scale: 0.6
        });
        if (Math.random() < 0.5) {
          const y = 60 + Math.random() * 300;
          spawn("fx-back", `<rect width="${60 + Math.random() * 90}" height="5" rx="2.5" fill="${CREAM}" opacity=".75"/>`, {
            x: viewW + 40, y, vx: -1500 - Math.random() * 700, vy: 0, life: 1
          });
        }
      }
    }
    if (shakeLeft > 0) {
      shakeLeft -= dt;
      dx = Math.sin(clock * 70) * 5 * (shakeLeft / 0.55);
      hazard.setAttribute("fill", Math.floor(clock * 9) % 2 ? "#ffe45e" : "#ff9f1c");
    }
    carBody.setAttribute("transform", `translate(${CAR_X + dx} ${CAR_Y + dy}) rotate(${tilt} 112 94) scale(${CAR_SCALE})`);
    particles = particles.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) {
        p.el.remove();
        return false;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.scale += p.grow * dt;
      const fade = Math.min(1, (p.life - p.age) / (p.life * 0.4));
      p.el.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.scale})`);
      p.el.setAttribute("opacity", fade);
      return true;
    });
    requestAnimationFrame(frame);
  };

  return {
    init,
    setCheckpoints,
    driveTo,
    jump,
    stall,
    confetti,
    floatText,
    get meters() {
      return meters;
    },
    set onMeters(fn) {
      onMeters = fn;
    },
    TRACK_METERS
  };
})();
