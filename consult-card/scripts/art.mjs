// Produce the two public, non-personal share assets and verify the fixed entry QR after rendering.
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import qrcode from "qrcode-generator";
import jsQR from "jsqr";
const model = await readFile(
  new URL("../lib/model.ts", import.meta.url),
  "utf8",
);
const origin = model.match(/const SITE = "(https:[^"]+)"/)?.[1];
if (!origin) throw Error("SITE is missing");
const target = new URL("/qr", origin).href;
const qr = qrcode(0, "Q");
qr.addData(target);
qr.make();
const n = qr.getModuleCount(),
  cell = Math.floor(730 / (n + 8)),
  start = (1080 - n * cell) / 2,
  top = 635 + Math.floor((730 - n * cell) / 2);
let path = "";
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++)
    if (qr.isDark(y, x)) {
      path +=
        "M" +
        (start + x * cell) +
        " " +
        (top + y * cell) +
        "h" +
        cell +
        "v" +
        cell +
        "h-" +
        cell +
        "Z";
    }
const cover = await sharp("public/cover.svg", { density: 160 })
  .resize(1200, 720)
  .png({ palette: true, quality: 98 })
  .toBuffer();
await sharp(cover).toFile("public/cover.png");
const banner = await sharp(cover)
  .resize(960, 576)
  .composite([
    {
      input: Buffer.from(
        '<svg width="960" height="576"><rect width="960" height="576" rx="42"/></svg>',
      ),
      blend: "dest-in",
    },
  ])
  .png()
  .toBuffer();
const template =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1536">' +
  '<rect width="1080" height="1536" fill="#ffb59d"/>' +
  '<rect x="60" y="69" width="986" height="1428" rx="58" fill="#152a22"/><rect x="47" y="50" width="986" height="1428" rx="58" fill="#fffdf6" stroke="#152a22" stroke-width="9"/>' +
  '<path shape-rendering="crispEdges" fill="#101f1a" d="' +
  path +
  '"/>' +
  '<g stroke="#192b25" stroke-width="7" stroke-linejoin="round" fill="#ffdb4c">' +
  '<path d="M153 746Q158 795 194 804Q161 813 153 862Q145 813 112 804Q147 797 153 746Z"/>' +
  '<path d="M923 1114Q930 1169 963 1177Q932 1188 923 1240Q914 1188 881 1177Q914 1168 923 1114Z"/></g>' +
  '<text x="540" y="1400" text-anchor="middle" font-size="51" font-weight="bold" font-family="Noto Sans CJK SC,sans-serif" fill="#152a22">长按识别或扫码，查看联系方式</text></svg>';
const png = await sharp(Buffer.from(template))
  .composite([{ input: banner, top: 64, left: 60 }])
  .png({ palette: true, quality: 98 })
  .toBuffer();
for (const w of [1080, 540, 360]) {
  const { data, info } = await sharp(png)
    .resize(w)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (
    jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data !== target
  )
    throw Error("poster failed to decode: " + w);
  console.log("OK: " + w + "px -> " + target);
}
await sharp(png).toFile("public/poster.png");
