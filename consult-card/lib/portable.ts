import jsQR from "jsqr";

// All inputs to this renderer are local image pixels. The resulting files have no remote references.
type Picture = HTMLImageElement | HTMLCanvasElement;
type CanvasFactory = (w: number, h: number) => HTMLCanvasElement;
const ink = "#172b24",
  paper = "#fffef9",
  peach = "#ffb79f",
  red = "#ed4437";
const asBytes = (s: string) =>
  Uint8Array.from(atob(s.substring(s.indexOf(",") + 1)), (c) =>
    c.charCodeAt(0),
  );
const escapeText = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const font =
  '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC","Heiti SC",sans-serif';

function frontHTML(
  cover: string,
  contact: string,
  title: string,
  note: string,
) {
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>点击咨询</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#172b24;background:#faf8ec;font:16px/1.55 -apple-system,${font};text-align:center}h1,p{margin:0}a{color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}img{display:block;max-width:100%;height:auto}
.stage{min-height:100vh;min-height:100svh;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:26px 20px 36px;background-image:radial-gradient(#273c2414 1.3px,transparent 1.5px);background-size:18px 18px}
.panel{width:100%;max-width:454px;display:block;overflow:hidden;border:3px solid #172b24;border-radius:25px;background:#fffef9;box-shadow:5px 6px #172b24}
.cover{width:100%;border-bottom:3px solid #172b24}
.body{padding:26px 22px 29px}h1{font-size:clamp(21px,5.5vw,26px);font-weight:850;line-height:1.45;overflow-wrap:anywhere}
p{margin-top:8px;color:#506456;font-size:clamp(14px,3.8vw,16px);overflow-wrap:anywhere}
.cta{display:flex;justify-content:center;align-items:center;gap:9px;background:#ed4437;color:white;border-radius:36px;padding:12px 10px;border:3px solid #172b24;box-shadow:0 4px #172b24;font-weight:800;font-size:19px;letter-spacing:.03em;margin-top:23px}
.cta:active{transform:translateY(2px)}.brand{font-size:19px;text-align:left;font-weight:800;margin:0 auto 16px;width:100%;max-width:454px;display:flex;align-items:center;gap:9px}
.bubble{position:relative;display:inline-flex;align-items:center;justify-content:center;width:30px;height:25px;line-height:0;background:#82ed94;border:2.5px solid #172b24;border-radius:50%;letter-spacing:1px;font-size:13px;padding-bottom:3px}
#contact{display:none;background-color:#ffb79f;overflow:auto;position:fixed;inset:0;padding:24px 20px 32px;z-index:2}
#contact:target{display:flex;justify-content:flex-start}
body:has(#contact:target) #home{display:none}
#contact .panel{max-width:420px;padding:24px 20px 22px;overflow:visible;position:relative;margin:auto;flex:none}
.star{position:absolute;width:42px;height:54px;clip-path:polygon(50% 0,70% 34%,100% 50%,70% 66%,50% 100%,30% 66%,0 50%,30% 34%);background:#172b24;left:-21px;top:18%}
.star:after{content:"";position:absolute;inset:7px;clip-path:inherit;background:#ffdf53}
.star.b{left:auto;right:-21px;top:auto;bottom:19%;transform:scale(.85)}
.qr{display:block;margin:17px auto 0;padding:9px;border:2px solid #172b24;border-radius:16px;background:white;max-width:332px}
.qr img{max-height:55vh;object-fit:contain;width:100%;-webkit-touch-callout:default}
#contact .cta{font-size:17px;margin-top:20px}
a:focus-visible{outline:3px solid #176bcd;outline-offset:4px}
@media(max-width:350px){.body,#contact .panel{padding:20px 14px 24px}.stage{padding-left:17px;padding-right:17px}.star{transform:scale(.74)}}
@media print{.stage,#contact{display:flex!important;position:relative;min-height:94vh}#home{break-after:page}#contact .cta{display:none}}
</style></head><body>
<main class="stage" id="home"><div class="brand"><span class="bubble" aria-hidden="true">•••</span>在线咨询</div>
<a class="panel" href="#contact" aria-label="我要咨询"><img class="cover" width="1200" height="720" src="${cover}" alt="点击咨询">
<div class="body"><h1>${escapeText(title)}</h1>${note ? "<p>" + escapeText(note) + "</p>" : ""}
<span class="cta">我要咨询</span></div></a></main>
<section class="stage" id="contact" tabindex="-1" aria-label="微信二维码"><div class="panel">
<i class="star"></i><i class="star b"></i>
<h1>扫码添加微信</h1><p>长按图片保存，或截图后用微信扫一扫识别</p>
<div class="qr"><img alt="微信联系二维码" src="${contact}"></div>
<a href="#home" class="cta">返回咨询卡片</a></div></section></body></html>`;
}

// A two-page PDF with named page objects, local GoTo destinations and no scripts, attachments or URI actions.
function linkedPDF(first: Uint8Array, second: Uint8Array) {
  const encode = (s: string) => new TextEncoder().encode(s);
  const bytes: Uint8Array[] = [];
  const offsets = [0];
  let length = 0;
  function put(part: string | Uint8Array) {
    const b = typeof part === "string" ? encode(part) : part;
    bytes.push(b);
    length += b.length;
  }
  function obj(n: number, desc: string, stream?: Uint8Array) {
    offsets[n] = length;
    put(
      n +
        " 0 obj\n<< " +
        desc +
        (stream ? " /Length " + stream.length : "") +
        " >>\n",
    );
    if (stream) {
      put("stream\n");
      put(stream);
      put("\nendstream\n");
    }
    put("endobj\n");
  }
  put("%PDF-1.5\n%\u00e2\u00e3\u00cf\u00d3\n");
  obj(
    1,
    "/Type /Catalog /Pages 2 0 R /OpenAction [3 0 R /Fit] /PageLayout /SinglePage",
  );
  obj(2, "/Type /Pages /Kids [3 0 R 4 0 R] /Count 2");
  for (let i = 0; i < 2; i++)
    obj(
      i + 3,
      "/Type /Page /Parent 2 0 R /MediaBox [0 0 400 560] /Resources << /XObject << /Art " +
        (i + 5) +
        " 0 R >> >> /Contents 7 0 R /Annots [" +
        (8 + i) +
        " 0 R]",
    );
  const image =
    "/Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /Width 1200 /Height 1680 /BitsPerComponent 8 /Filter /DCTDecode";
  obj(5, image, first);
  obj(6, image, second);
  obj(7, "", encode("q 400 0 0 560 0 0 cm /Art Do Q\n"));
  obj(
    8,
    "/Type /Annot /Subtype /Link /Rect [18 48 382 514] /Border [0 0 0] /H /N /Dest [4 0 R /Fit]",
  );
  obj(
    9,
    "/Type /Annot /Subtype /Link /Rect [75 12 325 75] /Border [0 0 0] /H /N /Dest [3 0 R /Fit]",
  );
  const start = length;
  put("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const offset of offsets.slice(1))
    put(offset.toString().padStart(10, "0") + " 00000 n \n");
  put(
    "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
  const out = new Uint8Array(length);
  let p = 0;
  for (const b of bytes) {
    out.set(b, p);
    p += b.length;
  }
  return out;
}
function pixels(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) throw Error("请用系统浏览器打开。");
  return c;
}
function imageSize(img: Picture) {
  return "naturalWidth" in img
    ? [img.naturalWidth, img.naturalHeight]
    : [img.width, img.height];
}
function findCode(c: HTMLCanvasElement) {
  const frame = pixels(c).getImageData(0, 0, c.width, c.height);
  return jsQR(frame.data, c.width, c.height, {
    inversionAttempts: "attemptBoth",
  });
}
export function extractCode(original: Picture, mk: CanvasFactory) {
  const [w, h] = imageSize(original);
  if (w < 60 || h < 60 || w * h > 48000000)
    throw Error("图片尺寸不合适，请选择清晰的二维码原图。");
  const s = Math.min(1, 1350 / Math.max(w, h));
  const test = mk(Math.round(w * s), Math.round(h * s));
  const tc = pixels(test);
  tc.fillStyle = "white";
  tc.fillRect(0, 0, test.width, test.height);
  tc.drawImage(original, 0, 0, test.width, test.height);
  const code = findCode(test);
  if (code) {
    const l = code.location;
    const pts = [
      l.topLeftCorner,
      l.topRightCorner,
      l.bottomLeftCorner,
      l.bottomRightCorner,
    ];
    const xx = pts.map((a) => (a.x / test.width) * w),
      yy = pts.map((a) => (a.y / test.height) * h);
    const left = Math.min(...xx),
      top = Math.min(...yy),
      cw = Math.max(...xx) - left,
      ch = Math.max(...yy) - top;
    const margin = Math.max(3, Math.round(Math.max(cw, ch) * 0.022));
    const x = Math.max(0, Math.floor(left - margin)),
      y = Math.max(0, Math.floor(top - margin));
    const width = Math.min(w - x, Math.ceil(cw + margin * 2)),
      height = Math.min(h - y, Math.ceil(ch + margin * 2));
    // Reuse original pixels, including any logo. Only trim surrounding poster art if the same code still decodes.
    if (width > 60 && height > 60 && Math.abs(width / height - 1) < 0.12) {
      const card = mk(880, 880),
        ctx = pixels(card);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 880, 880);
      ctx.imageSmoothingEnabled = true;
      const k = 744 / Math.max(width, height);
      const tw = Math.round(width * k),
        th = Math.round(height * k);
      ctx.drawImage(
        original,
        x,
        y,
        width,
        height,
        Math.round((880 - tw) / 2),
        Math.round((880 - th) / 2),
        tw,
        th,
      );
      const next = findCode(card);
      if (
        next &&
        next.data === code.data &&
        next.binaryData.length === code.binaryData.length &&
        next.binaryData.every((v, i) => v === code.binaryData[i])
      )
        return { qr: card, verified: true };
    }
  }
  return { qr: test, verified: !!code };
}
function panel(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  stroke = 0,
) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.strokeStyle = ink;
    c.lineWidth = stroke;
    c.stroke();
  }
}
function label(
  c: CanvasRenderingContext2D,
  text: string,
  y: number,
  size: number,
  weight = 700,
  color = ink,
  maxWidth = 932,
  x = 600,
) {
  c.fillStyle = color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = weight + " " + size + "px " + font;
  if (c.measureText(text).width > maxWidth)
    c.font =
      weight +
      " " +
      Math.floor((size * maxWidth) / c.measureText(text).width) +
      "px " +
      font;
  c.fillText(text, x, y, maxWidth);
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.beginPath();
  c.moveTo(0, -1);
  c.quadraticCurveTo(0.2, -0.21, 0.8, 0);
  c.quadraticCurveTo(0.2, 0.21, 0, 1);
  c.quadraticCurveTo(-0.2, 0.21, -0.8, 0);
  c.quadraticCurveTo(-0.2, -0.21, 0, -1);
  c.closePath();
  c.fillStyle = "#ffdf4d";
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 0.12;
  c.lineJoin = "round";
  c.stroke();
  c.restore();
}
function sheet(mk: CanvasFactory, back: boolean) {
  const canvas = mk(1200, 1680);
  const c = pixels(canvas);
  c.fillStyle = back ? peach : "#faf8ec";
  c.fillRect(0, 0, 1200, 1680);
  c.fillStyle = back ? "#eaa48a" : "#dce1cd";
  for (let y = 12; y < 1680; y += 50)
    for (let x = 24; x < 1200; x += 50) {
      c.beginPath();
      c.arc(x, y, 3.5, 0, Math.PI * 2);
      c.fill();
    }
  return { canvas, c };
}
function frontPage(
  cover: Picture,
  title: string,
  note: string,
  mk: CanvasFactory,
) {
  const { canvas, c } = sheet(mk, false);
  panel(c, 92, 162, 1052, 1332, 73, ink);
  panel(c, 73, 141, 1052, 1332, 73, paper, 9);
  c.save();
  panel(c, 78, 146, 1042, 940, 67, paper);
  c.clip();
  c.drawImage(cover, 78, 146, 1042, 625);
  c.restore();
  c.fillStyle = ink;
  c.fillRect(76, 769, 1047, 9);
  const longTitle = Array.from(title).length > 16;
  if (longTitle) {
    const chars = Array.from(title),
      q = Math.ceil(chars.length / 2);
    label(c, chars.slice(0, q).join(""), 870, 64);
    label(c, chars.slice(q).join(""), 957, 64);
  } else label(c, title, note ? 915 : 969, 75);
  if (note) {
    const chars = Array.from(note);
    if (chars.length > 21) {
      const q = Math.ceil(chars.length / 2);
      label(c, chars.slice(0, q).join(""), 1050, 44, 500, "#4c6259");
      label(c, chars.slice(q).join(""), 1117, 44, 500, "#4c6259");
    } else label(c, note, 1070, 48, 500, "#4c6259");
  }
  panel(c, 147, 1212, 906, 165, 83, ink);
  panel(c, 147, 1199, 906, 165, 83, red, 9);
  label(c, "我要咨询", 1280, 67, 800, "#fff");
  label(
    c,
    "点击卡片或翻到第 2 页，查看微信二维码",
    1576,
    44,
    500,
    "#42564a",
    1050,
  );
  return canvas;
}
function codePage(qr: Picture, mk: CanvasFactory, forPDF: boolean) {
  const { canvas, c } = sheet(mk, true);
  const offset = forPDF ? 0 : 62;
  panel(c, 91, 117 + offset, 1056, 1328, 70, ink);
  panel(c, 72, 98 + offset, 1056, 1328, 70, paper, 9);
  label(c, "扫码添加微信", 245 + offset, 78, 800);
  label(
    c,
    forPDF ? "截图后，打开微信扫一扫，从相册选择" : "长按识别，或用微信扫一扫",
    362 + offset,
    46,
    500,
    "#50645b",
    927,
  );
  panel(c, 154, 447 + offset, 892, 892, 48, "#fff", 6);
  const [w, h] = imageSize(qr),
    s = 840 / Math.max(w, h);
  c.imageSmoothingEnabled = false;
  c.drawImage(
    qr,
    Math.round(600 - (w * s) / 2),
    Math.round(893 + offset - (h * s) / 2),
    Math.round(w * s),
    Math.round(h * s),
  );
  star(c, 86, 420 + offset, 75);
  star(c, 1106, 1201 + offset, 78);
  star(c, 1083, 258 + offset, 40);
  star(c, 104, 1288 + offset, 40);
  if (forPDF) {
    panel(c, 355, 1508, 490, 110, 54, paper, 6);
    label(c, "返回咨询卡片", 1562, 46, 700);
  }
  return canvas;
}

export function makeExports(
  cover: Picture,
  original: Picture,
  title: string,
  note: string,
  mk: CanvasFactory,
) {
  const t = title.trim().slice(0, 24) || "点击咨询",
    n = note.trim().slice(0, 40);
  const { qr, verified } = extractCode(original, mk);
  const poster = codePage(qr, mk, false);
  const first = frontPage(cover, t, n, mk),
    second = codePage(qr, mk, true);
  const pdf = linkedPDF(
    asBytes(first.toDataURL("image/jpeg", 0.96)),
    asBytes(second.toDataURL("image/jpeg", 0.99)),
  );
  const hero = mk(1200, 720);
  pixels(hero).drawImage(cover, 0, 0, 1200, 720);
  const html = frontHTML(
    hero.toDataURL("image/png"),
    qr.toDataURL("image/png"),
    t,
    n,
  );
  return {
    html,
    pdf,
    poster: asBytes(poster.toDataURL("image/png")),
    verified,
  };
}

export function createCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
export async function imageFrom(source: string) {
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () =>
      reject(new Error("图片读取失败，请使用 PNG 或 JPG 原图。"));
    image.src = source;
  });
  return image;
}
export type Format = "pdf" | "html" | "poster";
export function toFiles(pack: ReturnType<typeof makeExports>) {
  return {
    pdf: new File([pack.pdf], "点击咨询.pdf", { type: "application/pdf" }),
    html: new File([pack.html], "点击咨询.html", {
      type: "text/html;charset=utf-8",
    }),
    poster: new File([new Uint8Array(pack.poster)], "微信咨询.png", {
      type: "image/png",
    }),
  };
}
