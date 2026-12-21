const SignArt = (() => {
  const INK = "#1b1640";
  const WHITE = "#fffdf7";
  const FONT = "Nunito, 'Arial Rounded MT Bold', Arial, sans-serif";

  const BASE = "https://commons.wikimedia.org/wiki/Special:FilePath/";

  const url = (code, width = 330) => `${BASE}${encodeURIComponent(`RO road sign ${code}.svg`)}?width=${width}`;
  const img = (code) => `<img src="${url(code)}" alt="" decoding="async" referrerpolicy="no-referrer">`;
  const preload = (codes) => {
    codes.forEach((code) => {
      const image = new Image();
      image.referrerPolicy = "no-referrer";
      image.src = url(code);
    });
  };

  const CAR_COLORS = { red: "#ff5d73", blue: "#3a86ff", yellow: "#ffd23f", tram: "#ff9f1c" };
  const ARMS = {
    S: { x: 170, y: 236, r: 0 },
    N: { x: 130, y: 64, r: 180 },
    E: { x: 236, y: 130, r: 270 },
    W: { x: 64, y: 170, r: 90 }
  };
  const SIGN_SPOTS = { S: [198, 198], N: [68, 68], E: [198, 68], W: [68, 198] };
  const PATHS = {
    straight: { d: "M0 -28 L0 -150", head: "0,-166 -9,-148 9,-148" },
    right: { d: "M0 -28 L0 -41 Q0 -66 25 -66 L82 -66", head: "98,-66 80,-75 80,-57" },
    left: { d: "M0 -28 L0 -76 Q0 -106 -30 -106 L-122 -106", head: "-138,-106 -120,-115 -120,-97" }
  };

  const vehicle = (car) => {
    const arm = ARMS[car.arm];
    const color = CAR_COLORS[car.color];
    const path = PATHS[car.turn];
    const tram = car.color === "tram";
    const body = tram
      ? `<rect x="-13" y="-38" width="26" height="76" rx="7" fill="${color}" stroke="${INK}" stroke-width="4"/>` +
        `<rect x="-8" y="-31" width="16" height="9" rx="2" fill="#d7efff" stroke="${INK}" stroke-width="2"/>` +
        `<rect x="-8" y="-14" width="16" height="42" rx="3" fill="#fff4d6" stroke="${INK}" stroke-width="2"/>` +
        `<path d="M0 -8 V22" stroke="${INK}" stroke-width="2"/>`
      : `<rect x="-12" y="-22" width="24" height="44" rx="8" fill="${color}" stroke="${INK}" stroke-width="4"/>` +
        `<rect x="-8" y="-11" width="16" height="9" rx="2.5" fill="#d7efff" stroke="${INK}" stroke-width="2"/>` +
        `<rect x="-7" y="8" width="14" height="6" rx="2" fill="#d7efff" stroke="${INK}" stroke-width="2"/>` +
        `<circle cx="-7" cy="-19" r="2" fill="#fff3b0"/><circle cx="7" cy="-19" r="2" fill="#fff3b0"/>`;
    const offset = tram ? "translate(0 10)" : "";
    return {
      trail:
        `<g transform="translate(${arm.x} ${arm.y}) rotate(${arm.r})">` +
        `<path d="${path.d}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>` +
        `<polygon points="${path.head}" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
        `<path d="${path.d}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>` +
        `<polygon points="${path.head}" fill="${color}"/></g>`,
      body: `<g transform="translate(${arm.x} ${arm.y}) rotate(${arm.r})"><g transform="${offset}">${body}</g></g>`
    };
  };

  const scene = (def) => {
    const road = "#45426b";
    const grass = "#8fd694";
    let out = `<rect width="300" height="300" fill="${road}"/>`;
    [[-14, -14], [190, -14], [-14, 190], [190, 190]].forEach(([x, y]) => {
      out += `<rect x="${x}" y="${y}" width="124" height="124" rx="18" fill="${grass}" stroke="${INK}" stroke-width="5"/>`;
    });
    out += `<path d="M150 0 V104 M150 196 V300 M0 150 H104 M196 150 H300" stroke="${WHITE}" stroke-width="3.5" stroke-dasharray="13 11" fill="none"/>`;
    const parts = def.cars.map(vehicle);
    out += parts.map((p) => p.trail).join("") + parts.map((p) => p.body).join("");
    Object.entries(def.signs || {}).forEach(([arm, id]) => {
      const [x, y] = SIGN_SPOTS[arm];
      out += `<image href="${url(id, 120)}" x="${x}" y="${y}" width="34" height="34"/>`;
    });
    if (def.cars.some((c) => c.me)) {
      out += `<rect x="197" y="252" width="38" height="24" rx="9" fill="${WHITE}" stroke="${INK}" stroke-width="3.5"/>` +
        `<text x="216" y="270" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="15" fill="${INK}">TU</text>`;
    }
    return `<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><clipPath id="sceneClip"><rect width="300" height="300" rx="22"/></clipPath></defs><g clip-path="url(#sceneClip)">${out}</g><rect x="2.5" y="2.5" width="295" height="295" rx="22" fill="none" stroke="${INK}" stroke-width="5"/></svg>`;
  };

  return { url, img, preload, scene };
})();
