// Run against the built Worker in isolated, non-persistent Miniflare. Never send test identities over the network.
import { Miniflare } from "miniflare";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import qrcode from "qrcode-generator";
import sharp from "sharp";
import { CUSTOMER_URL } from "../lib/model.ts";
const dir = resolve("dist/server");
const files = readdirSync(dir, { recursive: true })
  .filter((e) => e.endsWith(".js") && !e.startsWith("."))
  .sort((a, b) => Number(b === "index.js") - Number(a === "index.js"));
const worker = new Miniflare({
  modulesRoot: dir,
  modules: files.map((name) => ({
    type: "ESModule",
    path: resolve(dir, name),
    contents: readFileSync(resolve(dir, name), "utf8"),
  })),
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  r2Buckets: ["BUCKET"],
  bindings: { ADMIN_EMAIL: "owner@example.test" },
});
const origin = "https://card.test";
const get = (path, h = {}) =>
  worker.dispatchFetch(origin + path, { headers: h });
const owner = {
  "oai-authenticated-user-id": "test-user",
  "oai-authenticated-user-email": "owner@example.test",
};
const other = {
  "oai-authenticated-user-id": "other-user",
  "oai-authenticated-user-email": "other@example.test",
};
try {
  assert.match(await (await get("/")).text(), /我要咨询/);
  assert.match(await (await get("/admin")).text(), /使用 ChatGPT 登录/);
  assert.match(await (await get("/admin", other)).text(), /此账号没有管理权限/);
  const admin = await get("/admin", owner);
  assert.match(admin.headers.get("cache-control"), /no-store/);
  const emptyConsole = await admin.text();
  assert.match(emptyConsole, /上传二维码/);
  assert.ok(!emptyConsole.includes('href="' + CUSTOMER_URL + '"'));
  assert.equal((await get("/api/manage")).status, 403);
  assert.equal((await get("/api/manage", other)).status, 403);
  const current = await (await get("/api/manage", owner)).json();
  assert.equal(current.hasImage, false);
  const qr = qrcode(0, "Q");
  qr.addData("https://example.test/contact");
  qr.make();
  const png = await sharp(Buffer.from(qr.createSvgTag(10, 50)))
    .png()
    .toBuffer();
  const data = new FormData();
  Object.entries({
    title: "测试卡片",
    note: "欢迎咨询",
    intent: "publish",
    version: current.version,
  }).forEach(([k, v]) => data.append(k, v));
  data.append("file", new Blob([png], { type: "image/png" }), "contact.png");
  const req = new Request(origin + "/api/manage", {
    method: "POST",
    body: data,
    headers: {
      origin,
      "x-card-action": "save",
      "sec-fetch-site": "same-origin",
    },
  });
  const body = await req.arrayBuffer();
  const post = (identity) =>
    worker.dispatchFetch(req.url, {
      method: "POST",
      body: body.slice(0),
      headers: { ...Object.fromEntries(req.headers), ...identity },
    });
  assert.equal((await post({})).status, 403);
  assert.equal((await post(other)).status, 403);
  const result = await post(owner);
  assert.equal(result.status, 200, await result.clone().text());
  assert.equal((await result.json()).published, true);
  const publishedAdmin = await (await get("/admin", owner)).text();
  assert.match(publishedAdmin, /复制客户链接/);
  assert.match(publishedAdmin, /保存离线文件/);
  assert.doesNotMatch(emptyConsole, /保存离线文件/);
  assert.doesNotMatch(publishedAdmin, /复制二维码直达链接/);
  assert.ok(publishedAdmin.includes('href="' + CUSTOMER_URL + '"'));
  assert.equal(new URL(CUSTOMER_URL).pathname, "/");
  const landing = await get(new URL(CUSTOMER_URL).pathname);
  assert.equal(landing.status, 200);
  const html = await landing.text();
  assert.match(html, /测试卡片/);
  assert.match(html, /我要咨询/);
  assert.doesNotMatch(
    html,
    /\/signin-with-chatgpt|\/admin|复制客户链接|保存离线文件/,
  );
  const destination = html.match(/<a [^>]*href="(\/qr)"/)?.[1];
  assert.equal(destination, "/qr");
  const next = await get(destination);
  assert.equal(next.status, 200);
  const contact = await next.text();
  assert.match(contact, /保存二维码/);
  assert.doesNotMatch(
    contact,
    /\/signin-with-chatgpt|\/admin|复制客户链接|保存离线文件/,
  );
  const src = contact.match(/<img [^>]*src="(\/api\/code\?v=[^"]+)"/)?.[1];
  assert.ok(src);
  const customer = await get(src);
  assert.equal(customer.status, 200);
  assert.deepEqual(Buffer.from(await customer.arrayBuffer()), png);
  assert.equal((await get("/api/code?manage=1")).status, 403);
  assert.equal((await post(owner)).status, 409);
  console.log(
    "OK: built service renders both views, validates identities, persists a QR, serves correct PNG, blocks stale writes",
  );
} finally {
  await worker.dispose();
}
