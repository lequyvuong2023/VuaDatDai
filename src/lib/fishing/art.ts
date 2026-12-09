import { FISH_CATALOG, FISHING_RODS } from "./catalog";
import { FISH } from "../fishing";
import { itemPattern, itemShape, itemVariant } from "../fashion-procedural";
import type { Look, WearKind } from "../fashion";
export type ArtColors = Record<string, string>;
export function artColors(): ArtColors {
  const css = getComputedStyle(document.documentElement),
    out: ArtColors = {};
  for (const token of [
    "piece-black",
    "playing-card",
    "gold",
    "fish-orange",
    "fish-aqua",
    "fish-silver",
    "fish-blue",
    "fish-violet",
    "fish-pink",
    "fish-green",
    "fishing-skin",
    "fishing-hair",
    "fishing-deep",
    "sky",
    "teal",
    "table-wood",
    "table-wood-dark",
    "terrain-forest",
    "terrain-plain",
    "style-cute",
    "style-street",
    "style-royal",
    "style-edgy",
  ])
    out[token] = css.getPropertyValue(`--${token}`).trim();
  return out;
}
const ellipse = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};
const path = (g: CanvasRenderingContext2D, d: string, stroke = false) => {
  const p = new Path2D(d);
  if (stroke) g.stroke(p);
  else g.fill(p);
};
function gloss(g: CanvasRenderingContext2D, c: ArtColors, token: string, y = -35, h = 65) {
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, c["playing-card"] ?? "");
  grad.addColorStop(0.17, c[token] ?? c["fish-aqua"] ?? "");
  grad.addColorStop(0.8, c[token] ?? c["fish-aqua"] ?? "");
  grad.addColorStop(1, c["fishing-deep"] ?? "");
  return grad;
}
export function species(id: string) {
  return FISH_CATALOG.find((f) => f.id === id);
}
export function fishName(id: string) {
  return species(id)?.name ?? FISH.find((f) => f.id === id)?.name ?? "Cá";
}
export function fishRarity(id: string) {
  return (
    species(id)?.rarity ??
    (["Common", "Common", "Rare", "Epic", "Legendary"] as const)[
      FISH.find((f) => f.id === id)?.rarity ?? 1
    ] ??
    "Common"
  );
}
/** Draw at origin facing left; all species silhouettes and markings are procedural. */
export function drawFish(
  g: CanvasRenderingContext2D,
  id: string,
  c: ArtColors,
  t = 0,
  hidden = false,
) {
  const f = species(id),
    shape = f?.shape ?? (FISH.find((f) => f.id === id)?.shape === "eel" ? "dragon" : "koi");
  const primary = f?.colorPalette[0] ?? "fish-green",
    secondary = f?.colorPalette[1] ?? "playing-card";
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";
  g.lineWidth = 2;
  g.strokeStyle = c["fishing-deep"] ?? "";
  g.fillStyle = c["piece-black"] ?? "";
  g.globalAlpha = 0.12;
  ellipse(g, 0, 42, 48, 6);
  g.globalAlpha = 1;
  if (hidden) {
    g.fillStyle = c["piece-black"] ?? "";
    ellipse(g, 0, 0, 45, 20);
    path(g, "M35 0L66 -23L61 23Z");
    g.restore();
    return;
  }
  if (f?.rarity === "Legendary" || f?.rarity === "Epic") {
    g.save();
    g.globalAlpha = 0.13;
    g.fillStyle = c[f.rarity === "Legendary" ? "gold" : "fish-violet"] ?? "";
    ellipse(g, 0, 0, 72, 39);
    g.restore();
  }
  g.fillStyle = gloss(g, c, primary);
  if (shape === "boot") {
    path(g, "M-20 -31L16 -28L10 3Q14 13 40 15L44 33L-36 33L-36 11L-22 9Z");
    g.fillStyle = c["piece-black"] ?? "";
    path(g, "M-37 28L44 28L46 37L-39 37Z");
    g.strokeStyle = c["playing-card"] ?? "";
    path(g, "M-18 -12L8 -10M-21 -4L6 -2M-16 15L4 18", true);
  } else if (shape === "can") {
    path(g, "M-24 -29Q-1 -40 23 -28L18 -10L26 24Q-1 37 -24 25L-18 7Z");
    g.fillStyle = c["fish-orange"] ?? "";
    path(g, "M-23 -12L19 -10L23 16L-22 15Z");
    g.fillStyle = c["piece-black"] ?? "";
    ellipse(g, 0, -28, 17, 5);
    g.strokeStyle = c["playing-card"] ?? "";
    path(g, "M-14 -20L-15 19M-8 -2L12 0", true);
  } else if (shape === "turtle") {
    for (const [x, y] of [
      [-30, -22],
      [27, -22],
      [-30, 22],
      [27, 22],
    ]) {
      g.fillStyle = c["fish-aqua"] ?? "";
      ellipse(g, x ?? 0, y ?? 0, 18, 8);
    }
    ellipse(g, -48, 0, 18, 13);
    g.fillStyle = gloss(g, c, "fish-green");
    ellipse(g, 0, 0, 41, 30);
    g.strokeStyle = c["playing-card"] ?? "";
    path(
      g,
      "M-16 -16L9 -19L23 0L10 20L-16 18L-25 0ZM-16 -16L-25 -25M9 -19L21 -27M23 0L39 0M10 20L23 26M-16 18L-26 25M-25 0L-40 0",
      true,
    );
  } else if (shape === "prawn") {
    g.lineWidth = 17;
    g.strokeStyle = gloss(g, c, primary);
    path(g, "M33 24Q-40 28 -39 -7Q-37 -36 8 -26", true);
    g.lineWidth = 2;
    g.strokeStyle = c[secondary] ?? "";
    for (let i = 0; i < 6; i++) {
      const a = i * 0.42;
      path(g, `M${-27 + Math.sin(a) * 32} ${20 - Math.cos(a) * 30}l8 9`, true);
    }
    g.strokeStyle = c["fish-orange"] ?? "";
    path(g, "M5 -25Q52 -43 60 -19M4 -22Q46 -12 64 -34M-17 5L-4 31M-30 -4L-44 16", true);
    g.fillStyle = c[secondary] ?? "";
    path(g, "M33 24L54 13L52 35Z");
  } else if (shape === "squid") {
    path(g, "M-39 -30L38 -11L57 0L38 14L-39 30L-28 0Z");
    g.fillStyle = gloss(g, c, primary);
    path(g, "M-30 -15Q9 -31 53 0Q11 30 -30 15Z");
    g.strokeStyle = c[primary] ?? "";
    g.lineWidth = 6;
    for (let i = 0; i < 7; i++)
      path(
        g,
        `M-29 ${-13 + i * 4}Q-53 ${-30 + i * 10} -65 ${-18 + i * 6 + Math.sin(t * 3 + i) * 4}`,
        true,
      );
  } else if (shape === "ray") {
    path(g, "M-39 0Q-27 -14 6 -38L49 -7Q30 0 8 37Q-13 17 -39 0Z");
    g.strokeStyle = c[primary] ?? "";
    g.lineWidth = 5;
    path(g, "M40 0Q75 9 70 33", true);
    g.fillStyle = c["playing-card"] ?? "";
    g.globalAlpha = 0.4;
    path(g, "M-30 3L8 30L42 1Q4 18 -30 3");
    g.globalAlpha = 1;
  } else if (["dolphin", "whale", "sunfish", "megalodon", "axolotl", "eel"].includes(shape)) {
    // Catalog thumbnails use the same species-specific proportions as the 3D art.
    const h = shape === "sunfish" ? 39 : shape === "eel" ? 8 : shape === "whale" ? 24 : 18;
    const length = shape === "sunfish" ? 27 : shape === "eel" ? 53 : 45;
    ellipse(g, 0, 0, length, h);
    g.fillStyle = c[secondary] ?? "";
    if (shape !== "eel") ellipse(g, 0, h * 0.5, length * 0.85, h * 0.4);
    g.fillStyle = c[primary] ?? "";
    if (shape === "sunfish") {
      path(g, "M-7 -29L3 -62L13 -29ZM-7 29L3 62L13 29Z");
      ellipse(g, 24, 0, 7, 27);
    } else if (shape === "eel" || shape === "axolotl") {
      path(g, `M${length-8} -7Q76 -22 68 2Q75 22 ${length-8} 8Z`);
    } else {
      path(g, "M32 0L68 -25L52 0L68 25Z");
      path(g, shape === "whale" ? "M8 -18L23 -31L26 -17Z" : "M-2 -14L11 -40L22 -14Z");
      if (shape === "dolphin") { ellipse(g, -49, 4, 16, 6); }
      if (shape === "whale") {
        g.strokeStyle = c[secondary] ?? "";
        for (let i=0;i<4;i++) path(g, `M-35 ${5+i*4}Q-5 ${13+i*3} 13 ${9+i*3}`, true);
      }
      if (shape === "megalodon") {
        g.fillStyle = c["piece-black"] ?? ""; ellipse(g,-32,8,13,8);
        g.fillStyle = c["playing-card"] ?? "";
        for(let i=0;i<5;i++) path(g,`M${-43+i*5} 4l3 8l3 -8Z`);
      }
    }
    if (shape === "axolotl") {
      g.fillStyle = c[primary] ?? ""; ellipse(g,-28,0,21,17);
      g.strokeStyle = c[secondary] ?? ""; g.lineWidth=4;
      for(let i=0;i<3;i++) for(const side of [-1,1]) {
        const x=-36+i*11; path(g,`M${x} ${side*11}l-7 ${side*(16+Math.sin(t*4+i)*3)}`,true);
      }
      g.strokeStyle = c[primary] ?? ""; g.lineWidth=7;
      path(g,"M-9 8l-7 21M16 8l7 21",true);
    }
    g.fillStyle = c["playing-card"] ?? ""; ellipse(g,-length*0.65,-h*0.22,6,6);
    g.fillStyle = c["piece-black"] ?? ""; ellipse(g,-length*0.7,-h*0.22,3,4);
    if(shape === "eel") {
      g.strokeStyle=c[secondary] ?? ""; g.lineWidth=2;
      path(g,"M-10 -17L-1 -24L-4 -13L5 -18M20 16L29 9L26 21L35 15",true);
    }
  } else {
    const slender = ["slender", "stripe", "dragon", "sea-dragon", "sword"].includes(shape);
    const predator = ["shark", "hammer", "orca", "sword"].includes(shape);
    const height = shape === "clown" ? 31 : shape === "koi" ? 29 : slender ? 16 : 24;
    const body = new Path2D(`M-49 1Q-42 ${-height} -14 ${-height}Q18 ${-height-3} 40 -5L43 0L37 7Q12 ${height+7} -22 ${height}Q-43 ${height-2} -49 1Z`);
    // Separate translucent caudal fan with moving rays and a thick sunlit edge.
    g.save();
    g.translate(34, 0); g.rotate(Math.sin(t * 5) * 0.16);
    g.fillStyle = gloss(g, c, secondary, -35, 70);
    const tail = shape === "fan" ? "M0 0Q14 -41 39 -31Q32 0 40 31Q13 37 0 0Z" : predator || shape === "tuna" ? "M0 0Q20 -10 34 -35L23 -4L35 30Q17 10 0 0Z" : "M0 0Q13 -19 30 -24Q24 0 32 24Q14 20 0 0Z";
    path(g, tail);
    g.strokeStyle = c[primary] ?? ""; g.globalAlpha = 0.65; g.lineWidth = 1;
    for (let i = -4; i <= 4; i++) path(g, `M2 0Q14 ${i*3} 29 ${i*5}`, true);
    g.globalAlpha = 1; g.restore();
    // Dorsal and anal fins are independent of the body, with fine ribbing.
    g.save(); g.translate(2, -height + 3); g.rotate(Math.sin(t*4) * 0.045);
    g.fillStyle = gloss(g, c, primary, -28, 32);
    path(g, predator ? "M-9 1L9 -30Q16 -18 22 4Z" : "M-20 3Q-17 -17 -7 -20L-2 -14L4 -21L10 -14L16 -17L25 5Z");
    g.strokeStyle = c[secondary] ?? ""; g.lineWidth = 0.8;
    for (let i=0;i<7;i++) path(g, `M${-14+i*5} 1L${-11+i*4} ${-12-Math.sin(i)*5}`, true);
    g.restore();
    g.fillStyle = gloss(g, c, secondary, 8, 32);
    path(g, `M4 ${height-4}Q15 ${height+18} 28 ${height+7}L26 ${height-8}Z`);
    g.fillStyle = gloss(g, c, primary, -height, height*2);
    g.fill(body);
    // Curved belly, rounded cheek and soft top-to-bottom volume.
    g.save(); g.clip(body);
    const volume = g.createRadialGradient(-17,-14,2,0,4,63);
    volume.addColorStop(0,c["playing-card"] ?? ""); volume.addColorStop(0.4,c[primary] ?? ""); volume.addColorStop(1,c["fishing-deep"] ?? "");
    g.globalAlpha=0.38; g.fillStyle=volume; g.fill(body); g.globalAlpha=1;
    g.fillStyle=c[secondary] ?? ""; g.globalAlpha=0.65;
    path(g, `M-47 9Q-13 ${height+5} 40 5Q18 ${height+14} -20 ${height+5}Z`); g.globalAlpha=1;
    if (!["shark","hammer","orca","sword"].includes(shape)) {
      g.strokeStyle=c[secondary] ?? ""; g.lineWidth=0.7;
      for(let row=0;row<7;row++) for(let col=0;col<12;col++) {
        const x=-21+col*5.2+(row%2)*2.6, y=-height+5+row*(height*2-8)/7;
        g.globalAlpha=0.18+0.16*(1-row/7); g.beginPath(); g.arc(x,y,3.8,-1.15,1.15); g.stroke();
      }
      g.globalAlpha=1;
    }
    if(shape==="clown") {
      g.strokeStyle=c["piece-black"] ?? ""; g.lineWidth=12;
      for(const x of [-29,-3,24]) path(g,`M${x} -35Q${x+10} 0 ${x} 34`,true);
      g.strokeStyle=c["playing-card"] ?? ""; g.lineWidth=8;
      for(const x of [-29,-3,24]) path(g,`M${x} -35Q${x+10} 0 ${x} 34`,true);
    }
    if(shape==="koi") {
      g.fillStyle=c["fish-orange"] ?? ""; path(g,"M-34 -21Q-12 -30 -7 -10Q-12 2 -29 -2ZM11 -5Q31 -19 35 4Q29 21 13 16Z");
      g.fillStyle=c["piece-black"] ?? ""; ellipse(g,4,-18,7,4); ellipse(g,22,15,5,3);
    }
    if(shape==="stripe" || shape==="slender") {
      g.strokeStyle=c["fish-blue"] ?? ""; g.lineWidth=2.5;
      for(let i=0;i<8;i++) path(g,`M${-23+i*7} -25q-8 11 1 18`,true);
    }
    if(shape==="orca") {g.fillStyle=c["playing-card"] ?? ""; ellipse(g,-25,-12,12,6);}
    if(shape==="fan") {
      for(let i=0;i<13;i++) {g.fillStyle=c[i%2 ? "fish-aqua" : "fish-blue"] ?? ""; ellipse(g,-14+(i%5)*11,-15+Math.floor(i/5)*12,3,3);}
    }
    g.restore();
    // Thin rim catches the sun along the spine; gill arch gives the head depth.
    g.strokeStyle=c["playing-card"] ?? ""; g.globalAlpha=0.65; g.lineWidth=1.6;
    path(g,`M-45 -6Q-34 ${-height} -10 ${-height+1}Q16 ${-height} 33 -9`,true); g.globalAlpha=1;
    g.strokeStyle=c["fishing-deep"] ?? ""; g.globalAlpha=0.6; g.lineWidth=1.4;
    path(g,`M-23 ${-height+8}Q-14 0 -25 ${height-5}`,true); g.globalAlpha=1;
    // Pectoral fin flexes about its attachment, not with the entire fish.
    g.save(); g.translate(-18,7); g.rotate(Math.sin(t*6)*0.15);
    g.fillStyle=gloss(g,c,secondary,0,28); path(g,"M0 0Q19 -4 24 15Q12 21 0 0Z");
    g.strokeStyle=c[primary] ?? ""; g.lineWidth=0.8;
    for(let i=0;i<5;i++) path(g,`M1 1L${13+i*2} ${6+i*2}`,true);
    g.restore();
    g.fillStyle=gloss(g,c,secondary,4,25); path(g,"M-4 16Q-7 34 5 30L12 19Z");
    g.strokeStyle=c["fishing-deep"] ?? ""; g.lineWidth=1.5; path(g,"M-48 5Q-43 9 -38 6",true);
    if(shape==="hammer") {g.fillStyle=gloss(g,c,primary,-30,60); path(g,"M-36 -5L-49 -29Q-60 -30 -59 -17L-51 0L-58 19Q-58 30 -47 27L-34 7Z");}
    if(shape==="sword") {g.fillStyle=gloss(g,c,"fish-silver",-8,16); path(g,"M-45 -4L-83 -6L-47 3Z");}
    if(shape==="shark") {
      g.fillStyle=c["playing-card"] ?? "";
      for(let i=0;i<5;i++) path(g,`M${-43+i*3} 7l1.5 3l1.5 -3Z`);
      g.strokeStyle=c["fish-blue"] ?? "";
      for(let i=0;i<3;i++) path(g,`M${-19+i*5} -8l-3 11`,true);
    }
    if(["dragon","sea-dragon"].includes(shape)||["tre","tra","lang","chep"].includes(id)) {
      g.strokeStyle=c[secondary] ?? ""; g.lineWidth=1.7;
      path(g,`M-47 4Q-59 ${-9+Math.sin(t*3)*3} -68 -4M-46 8Q-58 24 -69 ${17+Math.sin(t*3)*3}`,true);
    }
    if(shape==="sea-dragon") {g.fillStyle=gloss(g,c,"gold",-50,40); for(let i=0;i<5;i++) path(g,`M${-13+i*10} -15l4 -22l7 22Z`);}
    if(shape==="tuna") {g.fillStyle=c["gold"] ?? ""; for(let i=0;i<4;i++) path(g,`M${17+i*5} -13l3 -6l2 7Z`);}
  }
  if (shape !== "boot" && shape !== "can") {
    const ex =
      shape === "squid"
        ? -20
        : shape === "prawn"
          ? 4
          : shape === "ray"
            ? -23
            : shape === "turtle"
              ? -53
              : -34;
    g.fillStyle = c["fishing-deep"] ?? "";
    ellipse(g, ex, -6, 7.1, 7.6);
    g.fillStyle = gloss(g, c, "gold", -13, 14);
    ellipse(g, ex, -6, 6, 6.4);
    g.fillStyle = c["piece-black"] ?? "";
    ellipse(g, ex - 0.7, -6, 4.5, 5.2);
    g.fillStyle = c["playing-card"] ?? "";
    ellipse(g, ex - 2, -9, 2, 2.3);
    ellipse(g, ex + 1.5, -4, 0.8, 0.9);
    if (shape === "hammer") {
      g.fillStyle = c["piece-black"] ?? "";
      ellipse(g, -45, 20, 3, 3);
      ellipse(g, -45, -20, 3, 3);
    }
  }
  g.restore();
}
export function drawRod(g: CanvasRenderingContext2D, id: string, c: ArtColors, bend = 0) {
  const rod = FISHING_RODS.find((r) => r.id === id) ?? FISHING_RODS[0];
  g.save();
  g.lineCap = "round";
  g.strokeStyle = c[rod.token] ?? "";
  g.lineWidth = 5;
  path(g, `M0 0Q40 ${-55 - bend} 59 -112`, true);
  g.strokeStyle = c["table-wood-dark"] ?? "";
  g.lineWidth = 8;
  path(g, "M-2 3L10 -20", true);
  g.strokeStyle = c[id === "bamboo" ? "table-wood-dark" : "gold"] ?? "";
  g.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) path(g, `M${13 + i * 9} ${-24 - i * 18}l5 2`, true);
  g.fillStyle = gloss(g, c, id === "yellow-duck" ? "gold" : "fish-silver", -20, 20);
  ellipse(g, 6, -13, 10, 9);
  g.strokeStyle = c["piece-black"] ?? "";
  path(g, "M10 -13l10 7", true);
  if (id === "yellow-duck") {
    g.fillStyle = c["gold"] ?? "";
    ellipse(g, 9, -24, 11, 10);
    g.fillStyle = c["fish-orange"] ?? "";
    path(g, "M17 -24l11 4l-10 4Z");
    g.fillStyle = c["piece-black"] ?? "";
    ellipse(g, 12, -27, 2, 2);
  }
  if (id === "royal-gold") {
    g.fillStyle = c["gold"] ?? "";
    path(g, "M-2 -24L-5 -35L3 -29L7 -40L12 -29L20 -35L17 -24Z");
  }
  g.restore();
}
export function garmentToken(id: string | null, kind: WearKind) {
  const variant = itemVariant(id);
  if (!id || id.startsWith("default-"))
    return kind === "outfit" ? "fish-orange" : kind === "pants" ? "fish-blue" : "playing-card";
  return (
    ["fish-aqua", "fish-pink", "fish-blue", "gold", "fish-violet", "fish-green"][variant] ??
    "fish-aqua"
  );
}
export function drawGarment(
  g: CanvasRenderingContext2D,
  id: string | null,
  kind: WearKind,
  c: ArtColors,
) {
  if (!id) return;
  const token = garmentToken(id, kind),
    v = itemVariant(id),
    shape = itemShape(id, kind);
  g.save();
  g.fillStyle = gloss(g, c, token, -35, 75);
  g.strokeStyle = c["playing-card"] ?? "";
  g.lineWidth = 2;
  if (kind === "outfit") {
    path(
      g,
      shape === "coat"
        ? "M-18 -23L-35 -10L-27 7L-20 2L-26 38L26 38L20 2L27 7L35 -10L18 -23Z"
        : "M-18 -23L-35 -10L-27 7L-20 2L-20 30L20 30L20 2L27 7L35 -10L18 -23Z",
    );
    const p = itemPattern(id);
    g.save();
    g.clip(new Path2D("M-20 -23L20 -23L20 30L-20 30Z"));
    g.globalAlpha = 0.5;
    if (p === "stripe" || p === "plaid")
      for (let i = -18; i < 30; i += 10) {
        g.fillStyle = c["playing-card"] ?? "";
        g.fillRect(-20, i, 40, 4);
        if (p === "plaid") g.fillRect(i, -25, 3, 58);
      }
    if (p === "star") {
      g.font = "14px sans-serif";
      g.fillStyle = c["gold"] ?? "";
      g.fillText("★", -8, 10);
    }
    g.restore();
    if (shape === "jacket") {
      path(g, "M-13 -22L0 -8L13 -22M0 -8L0 27", true);
      for (let y = 0; y < 25; y += 8) ellipse(g, 4, y, 1.5, 1.5);
    }
  } else if (kind === "pants") {
    path(
      g,
      shape === "skirt"
        ? "M-18 -28L18 -28L34 30Q0 44 -34 30Z"
        : "M-25 -28L25 -28L23 35L5 35L0 -3L-5 35L-23 35Z",
    );
    path(g, "M-23 -21L23 -21", true);
  } else if (kind === "shoes") {
    for (const x of [-18, 18]) {
      g.beginPath();
      g.roundRect(x - 13, -13, 26, 35, 9);
      g.fill();
      g.fillStyle = c["playing-card"] ?? "";
      g.fillRect(x - 13, 17, 26, 5);
      g.fillStyle = gloss(g, c, token);
      path(g, `M${x - 8} -4h16M${x - 8} 3h16`, true);
    }
  } else if (kind === "hat") {
    if (shape === "ears") {
      for (const x of [-18, 18]) {
        g.beginPath();
        g.ellipse(x, -15, 9, 25, 0.2, 0, 7);
        g.fill();
      }
    } else if (shape === "crown") path(g, "M-30 18L-36 -24L-14 -8L0 -33L14 -8L36 -24L30 18Z");
    else if (shape === "hair")
      path(g, `M-34 22Q-45 -37 0 -40Q43 -32 34 22L20 -5L8 4L-8 -10L-21 3Z`);
    else {
      g.beginPath();
      g.ellipse(0, -3, 30, 25, 0, Math.PI, Math.PI * 2);
      g.fill();
      ellipse(g, 0, 0, 43, 7);
    }
  } else if (kind === "glasses") {
    g.strokeStyle = c[token] ?? "";
    g.lineWidth = 5;
    for (const x of [-20, 20]) {
      g.beginPath();
      g.ellipse(x, 0, 16, 14, 0, 0, 7);
      g.stroke();
    }
    path(g, "M-4 0L4 0", true);
  } else if (kind === "wings") {
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      path(g, `M0 0Q${40 + v * 3} -50 46 -6Q50 24 12 25Z`);
      g.restore();
    }
  } else if (kind === "backpack") {
    g.beginPath();
    g.roundRect(-24, -28, 48, 57, 14);
    g.fill();
    path(g, "M-15 -5L15 -5L15 22L-15 22Z", true);
  } else if (kind === "jewelry") {
    g.strokeStyle = c["gold"] ?? "";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, -5, 24, 0, Math.PI);
    g.stroke();
    g.fillStyle = c[token] ?? "";
    path(g, "M0 12L9 22L0 34L-9 22Z");
  } else {
    ellipse(g, 0, 10, 25, 19);
    ellipse(g, -15, -8, 18, 19);
    path(g, "M-29 -19L-26 -36L-12 -23Z");
    path(g, "M-9 -22L5 -36L3 -16Z");
    g.fillStyle = c["piece-black"] ?? "";
    ellipse(g, -22, -8, 2, 3);
    ellipse(g, -11, -8, 2, 3);
  }
  g.restore();
}
export function drawCharacter(
  g: CanvasRenderingContext2D,
  look: Look,
  c: ArtColors,
  t: number,
  pose: "rod" | "hold" | "pull" = "rod",
) {
  g.save();
  g.translate(0, Math.sin(t * 2) * 1.5);
  g.fillStyle = c["piece-black"] ?? "";
  g.globalAlpha = 0.18;
  ellipse(g, 0, 7, 31, 7);
  g.globalAlpha = 1;
  for (const k of ["wings", "backpack"] as const)
    if (look[k]) {
      g.save();
      g.translate(0, -46);
      g.scale(0.8, 0.8);
      drawGarment(g, look[k], k, c);
      g.restore();
    }
  g.save();
  g.translate(0, -15);
  g.scale(0.62, 0.62);
  drawGarment(g, look.pants ?? "default-pants", "pants", c);
  g.restore();
  g.save();
  g.translate(0, 2);
  g.scale(0.65, 0.35);
  drawGarment(g, look.shoes ?? "default-shoes", "shoes", c);
  g.restore();
  g.save();
  g.translate(0, -42);
  g.scale(0.7, 0.65);
  drawGarment(g, look.outfit ?? "default-shirt", "outfit", c);
  g.restore();
  g.fillStyle = gloss(g, c, "fishing-skin", -95, 54);
  ellipse(g, 0, -77, 27, 29);
  g.fillStyle = c["fishing-hair"] ?? "";
  path(g, "M-28 -77Q-35 -115 0 -111Q37 -110 28 -78L17 -94L4 -87L-10 -97L-22 -88Z");
  for (const x of [-10, 10]) {
    g.fillStyle = c["piece-black"] ?? "";
    ellipse(g, x, -76, 5, 7);
    g.fillStyle = c["playing-card"] ?? "";
    ellipse(g, x - 1, -79, 2, 2);
    g.fillStyle = c["fish-pink"] ?? "";
    g.globalAlpha = 0.5;
    ellipse(g, x * 1.8, -65, 5, 3);
    g.globalAlpha = 1;
  }
  g.strokeStyle = c["fishing-hair"] ?? "";
  g.lineWidth = 2;
  path(g, "M-4 -63Q0 -58 5 -63", true);
  if (look.hat) {
    g.save();
    g.translate(0, -99);
    g.scale(0.8, 0.5);
    drawGarment(g, look.hat, "hat", c);
    g.restore();
  }
  if (look.glasses) {
    g.save();
    g.translate(0, -77);
    g.scale(0.52, 0.5);
    drawGarment(g, look.glasses, "glasses", c);
    g.restore();
  }
  if (look.jewelry) {
    g.save();
    g.translate(0, -44);
    g.scale(0.4, 0.4);
    drawGarment(g, look.jewelry, "jewelry", c);
    g.restore();
  }
  g.strokeStyle = c["fishing-skin"] ?? "";
  g.lineWidth = 10;
  g.lineCap = "round";
  path(
    g,
    pose === "hold"
      ? "M-20 -45L-32 -111M20 -45L32 -111"
      : pose === "pull"
        ? "M20 -45L29 -73"
        : "M20 -45L35 -39",
    true,
  );
  if (look.pet) {
    g.save();
    g.translate(-55, 0);
    g.scale(0.5, 0.5);
    drawGarment(g, look.pet, "pet", c);
    g.restore();
  }
  g.restore();
}
