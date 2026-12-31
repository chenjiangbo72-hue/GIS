import { emptyProfile, MAX_FILE, SITE, type Profile } from "./model.ts";

const KEY = "contact/current";
const MAGIC = new TextEncoder().encode("card:");
const PREFIX = MAGIC.length + 36;
const noCache = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, noarchive, nosnippet",
};
export function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: noCache });
}
export function ownerOK(
  actor: { email: string; userId: string } | null,
  allowed?: string,
) {
  const expected = allowed?.trim().toLowerCase();
  return Boolean(
    actor?.userId && expected && actor.email.trim().toLowerCase() === expected,
  );
}
export function allowedWrite(req: Request) {
  const origin = req.headers.get("origin");
  const source = req.headers.get("sec-fetch-site");
  const requestOrigin = new URL(req.url).origin;
  return Boolean(
    origin &&
      (origin === SITE || origin === requestOrigin) &&
      (!source || source === "same-origin") &&
      req.headers.get("x-card-action") === "save",
  );
}
export function summarize(obj: R2Object | null): Profile {
  if (!obj) return emptyProfile;
  const m = obj.customMetadata || {};
  return {
    version: obj.etag,
    title: decodeURIComponent(m.title || "") || emptyProfile.title,
    note: decodeURIComponent(m.note || ""),
    published: m.published === "1" && obj.size > PREFIX,
    hasImage: obj.size > PREFIX,
    updated: obj.uploaded.getTime(),
  };
}
export async function readProfile(bucket: R2Bucket) {
  return summarize(await bucket.head(KEY));
}
export async function publicProfile(bucket: R2Bucket) {
  const p = await readProfile(bucket);
  return p.published ? p : emptyProfile;
}
export async function serveImage(bucket: R2Bucket, admin: boolean) {
  const obj = await bucket.get(KEY);
  if (
    !obj ||
    obj.size <= PREFIX ||
    (!admin && obj.customMetadata?.published !== "1")
  ) {
    if (obj) await obj.body.cancel();
    return reply({ error: "暂未开放咨询" }, 404);
  }
  const body = (await obj.arrayBuffer()).slice(PREFIX);
  return new Response(body, {
    headers: {
      ...noCache,
      "Content-Type": "image/png",
      "Content-Disposition": 'inline; filename="wechat.png"',
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
function isPNG(bytes: Uint8Array) {
  if (bytes.length < 60 || bytes.length > MAX_FILE) return false;
  if (
    ![137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82].every(
      (b, i) => bytes[i] === b,
    )
  )
    return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16),
    height = view.getUint32(20);
  if (Math.min(width, height) < 96 || Math.max(width, height) > 2400)
    return false;
  let pixelData = false;
  for (let i = 8; i + 12 <= bytes.length; ) {
    const n = view.getUint32(i);
    if (n > bytes.length - i - 12) return false;
    const type = String.fromCharCode(...bytes.slice(i + 4, i + 8));
    if (type === "IDAT" && n > 0) pixelData = true;
    if (type === "IEND") return pixelData && n === 0 && i + 12 === bytes.length;
    i += n + 12;
  }
  return false;
}
function field(data: FormData, key: string) {
  const s = data.get(key);
  return typeof s === "string"
    ? s.trim().replace(/[\u0000-\u001f\u007f]/g, "")
    : "";
}
export async function updateCard(
  req: Request,
  bucket: R2Bucket,
  authorized: boolean,
) {
  if (!authorized || !allowedWrite(req))
    return reply({ error: "没有操作权限，请用站点所有者账号登录。" }, 403);
  if (!req.headers.get("content-type")?.startsWith("multipart/form-data;"))
    return reply({ error: "提交格式不正确。" }, 415);
  const limit = MAX_FILE + 16384;
  if (Number(req.headers.get("content-length")) > limit)
    return reply({ error: "图片过大，请换一张更小的图片。" }, 413);
  const reader = req.body?.getReader();
  if (!reader) return reply({ error: "提交内容为空。" }, 400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      return reply({ error: "图片过大，请换一张更小的图片。" }, 413);
    }
    chunks.push(value);
  }
  const raw = new Uint8Array(length);
  let pos = 0;
  for (const part of chunks) {
    raw.set(part, pos);
    pos += part.length;
  }
  let data: FormData;
  try {
    data = await new Response(raw, {
      headers: { "Content-Type": req.headers.get("content-type")! },
    }).formData();
  } catch {
    return reply({ error: "上传内容不完整，请重新选择图片。" }, 400);
  }
  const title = field(data, "title"),
    note = field(data, "note"),
    intent = field(data, "intent");
  if (
    !title ||
    title.length > 24 ||
    note.length > 40 ||
    !["publish", "pause", "clear"].includes(intent)
  ) {
    return reply(
      { error: "请填写标题（最多 24 个字），说明不超过 40 个字。" },
      400,
    );
  }
  const current = await readProfile(bucket);
  const conflict = () =>
    reply({ error: "其他设备刚更新了卡片，请刷新后再试。" }, 409);
  if (field(data, "version") !== current.version) return conflict();
  const file = data.get("file");
  let bytes: Uint8Array = new Uint8Array();
  if (intent !== "clear") {
    if (file && typeof file !== "string") {
      if (file.type !== "image/png" || file.size > MAX_FILE)
        return reply({ error: "请使用清晰的二维码图片。" }, 415);
      bytes = new Uint8Array(await file.arrayBuffer());
    } else if (current.hasImage) {
      const prev = await bucket.get(KEY);
      if (!prev || prev.etag !== current.version) return conflict();
      bytes = new Uint8Array((await prev.arrayBuffer()).slice(PREFIX));
    }
    if (!isPNG(bytes))
      return reply({ error: "请选择一张清晰、完整的二维码图片。" }, 400);
  }
  // Keep metadata and image in one atomic object. The revision makes even metadata-only saves change the ETag.
  const record = new Uint8Array(PREFIX + bytes.length);
  record.set(MAGIC);
  record.set(new TextEncoder().encode(crypto.randomUUID()), MAGIC.length);
  record.set(bytes, PREFIX);
  const result = await bucket.put(KEY, record, {
    onlyIf:
      current.version === "none"
        ? { etagDoesNotMatch: "*" }
        : { etagMatches: current.version },
    customMetadata: {
      title: encodeURIComponent(
        intent === "clear" ? emptyProfile.title : title,
      ),
      note: encodeURIComponent(intent === "clear" ? emptyProfile.note : note),
      published: intent === "publish" ? "1" : "0",
    },
    httpMetadata: {
      contentType: "application/octet-stream",
      cacheControl: "no-store",
    },
  });
  return result ? reply(summarize(result)) : conflict();
}
