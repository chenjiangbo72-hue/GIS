import { test } from "node:test";
import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { build } from "esbuild";
import sharp from "sharp";
import qrcode from "qrcode-generator";
import { ownerOK } from "../lib/storage.ts";

test("Owner identity must be verified and configured", () => {
  assert.equal(ownerOK(null, "person@example.test"), false);
  assert.equal(
    ownerOK(
      { email: "visitor@example.test", userId: "guest" },
      "person@example.test",
    ),
    false,
  );
  assert.equal(
    ownerOK({ email: "person@example.test", userId: "id" }, undefined),
    false,
  );
  assert.equal(
    ownerOK(
      { email: "person@example.test", userId: "id" },
      "PERSON@example.test",
    ),
    true,
  );
});
async function testPNG(id) {
  const qr = qrcode(0, "M");
  qr.addData("https://example.invalid/" + id);
  qr.make();
  return sharp(Buffer.from(qr.createSvgTag(8, 32)))
    .png()
    .toBuffer();
}
test("Isolated Worker with local R2: publish, replace, reject stale updates, pause, resume, remove", async () => {
  const bundled = await build({
    stdin: {
      contents: `
    import {updateCard,serveImage,readProfile,publicProfile,reply} from './lib/storage.ts';
    export default {fetch(req,env){
      const path=new URL(req.url).pathname;
      if(path==='/image')return serveImage(env.BUCKET,false);
      if(path==='/preview')return serveImage(env.BUCKET,true);
      if(path==='/profile')return publicProfile(env.BUCKET).then(p=>reply(p));
      if(path==='/current')return readProfile(env.BUCKET).then(p=>reply(p));
      return updateCard(req,env.BUCKET,path==='/owner');
    }};
  `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: "browser",
    format: "esm",
    write: false,
  });
  const mf = new Miniflare({
    modules: true,
    script: bundled.outputFiles[0].text,
    r2Buckets: ["BUCKET"],
    compatibilityDate: "2026-05-15",
  });
  try {
    const origin = "https://site.example.test";
    const makeRequest = (path, options = {}) =>
      mf.dispatchFetch(origin + path, options);
    const put = async (
      version,
      bytes,
      {
        intent = "publish",
        from = origin,
        path = "/owner",
        title = "来聊聊",
      } = {},
    ) => {
      const body = new FormData();
      body.append("version", version);
      body.append("title", title);
      body.append("note", "微信扫码咨询 ✅");
      body.append("intent", intent);
      if (bytes)
        body.append(
          "file",
          new Blob([bytes], { type: "image/png" }),
          "test.png",
        );
      const request = new Request(origin + path, {
        method: "POST",
        headers: { origin: from, "x-card-action": "save" },
        body,
      });
      return makeRequest(path, {
        method: "POST",
        headers: Object.fromEntries(request.headers),
        body: await request.arrayBuffer(),
      });
    };
    const profile = async () => (await makeRequest("/profile")).json();
    const view = async (path = "/image") => {
      const resp = await makeRequest(path);
      assert.equal(resp.status, 200);
      assert.match(resp.headers.get("cache-control"), /no-store/);
      assert.equal(resp.headers.get("content-type"), "image/png");
      return Buffer.from(await resp.arrayBuffer());
    };
    const a = await testPNG("one"),
      b = await testPNG("two");
    assert.equal((await profile()).published, false);
    assert.equal((await makeRequest("/image")).status, 404);
    assert.equal((await put("none", a, { path: "/guest" })).status, 403);
    assert.equal(
      (await put("none", a, { from: "https://unrelated.example" })).status,
      403,
    );
    assert.equal((await put("none", Buffer.from("text"))).status, 400);
    assert.equal((await put("none", a, { title: " " })).status, 400);
    const add = await put("none", a);
    assert.equal(add.status, 200);
    const first = await add.json();
    assert.equal(first.published, true);
    assert.deepEqual(await view(), a);
    assert.equal((await profile()).note, "微信扫码咨询 ✅");
    const edit = await put(first.version, b);
    assert.equal(edit.status, 200);
    const second = await edit.json();
    assert.notEqual(second.version, first.version);
    assert.deepEqual(await view("/image?v=" + first.version), b);
    assert.equal((await put(first.version, a)).status, 409);
    assert.deepEqual(await view(), b);
    const simultaneous = await Promise.all([
      put(second.version, b, { title: "更新标题1" }),
      put(second.version, b, { title: "更新标题2" }),
    ]);
    assert.deepEqual(simultaneous.map((a) => a.status).sort(), [200, 409]);
    const revised = await simultaneous.find((x) => x.ok).json();
    assert.notEqual(revised.version, second.version);
    const paused = await (
      await put(revised.version, null, { intent: "pause" })
    ).json();
    assert.equal(paused.published, false);
    assert.equal((await profile()).hasImage, false);
    assert.equal((await makeRequest("/image")).status, 404);
    assert.deepEqual(await view("/preview"), b);
    const active = await (await put(paused.version, null)).json();
    assert.equal(active.published, true);
    assert.deepEqual(await view(), b);
    const removed = await (
      await put(active.version, null, { intent: "clear" })
    ).json();
    assert.equal(removed.hasImage, false);
    assert.equal((await makeRequest("/preview")).status, 404);
    assert.equal((await makeRequest("/image")).status, 404);
    assert.equal((await put(removed.version, b)).status, 200);
  } finally {
    await mf.dispose();
  }
});
