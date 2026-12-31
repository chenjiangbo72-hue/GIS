"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CircleCheck,
  CircleAlert,
  ImagePlus,
  LoaderCircle,
  Pause,
  Play,
  Save,
  Trash2,
  LogOut,
  X,
  RefreshCw,
  Settings2,
  QrCode,
} from "lucide-react";
import { OfflineFiles } from "./files";
import { Share, CustomerLink, LinkLabel } from "../share";
import { SITE, MAX_FILE, imageURL, type Profile } from "@/lib/model";

type Pending = { file: Blob; url: string; recognized: boolean };
type Choice = "clear" | "pause" | "publish";

async function prepareImage(input: File): Promise<Pending> {
  if (input.size > 20 * 1024 * 1024)
    throw Error("原图超过 20 MB，请先裁去二维码以外的部分。");
  if (
    !/^(image\/(png|jpe?g|webp|heic|heif|bmp|avif))$/i.test(input.type) &&
    !/\.(jpe?g|png|webp|heif|heic|avif|bmp)$/i.test(input.name)
  )
    throw Error("请选择 PNG、JPG 或 WebP 格式的图片。");
  const img = new Image();
  const local = URL.createObjectURL(input);
  try {
    img.src = local;
    try {
      await img.decode();
    } catch {
      throw Error("手机无法读取这张图，请截取完整二维码后重新选择。");
    }
    const w = img.naturalWidth,
      h = img.naturalHeight;
    if (Math.min(w, h) < 96 || w * h > 48000000)
      throw Error("图片尺寸不合适，请截取包含完整二维码的正方形区域。");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
      alpha: false,
    });
    if (!ctx) throw Error("请换用系统浏览器打开管理页。");
    function draw(side: number) {
      const f = Math.min(1, side / Math.max(w, h));
      canvas.width = Math.round(w * f);
      canvas.height = Math.round(h * f);
      ctx!.fillStyle = "#ffffff";
      ctx!.fillRect(0, 0, canvas.width, canvas.height);
      ctx!.imageSmoothingEnabled = true;
      ctx!.imageSmoothingQuality = "high";
      ctx!.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    let recognized = false;
    try {
      const scan = (await import("jsqr")).default;
      draw(1050);
      const m = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = scan(m.data, m.width, m.height)?.data;
      if (code === SITE + "/qr" || code === SITE + "/" || code === SITE)
        throw Error("请上传你的微信二维码原图，不能上传本站的分享海报。");
      recognized = Boolean(code);
    } catch (error) {
      if ((error as Error).message?.includes("分享海报")) throw error;
      // Some styled or platform-specific codes cannot be read by a generic decoder.
    }
    for (const side of [1920, 1360, 960]) {
      draw(side);
      if (Math.min(canvas.width, canvas.height) < 96) break;
      const file = await new Promise<Blob | null>((ok) =>
        canvas.toBlob(ok, "image/png"),
      );
      if (file && file.size <= MAX_FILE)
        return { file, url: URL.createObjectURL(file), recognized };
    }
    throw Error("请先把照片裁剪到二维码附近，再重新上传。");
  } finally {
    URL.revokeObjectURL(local);
  }
}
function stamp(ts: number) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(ts);
}

export default function Editor({
  initial,
  signout,
}: {
  initial: Profile;
  signout: string;
}) {
  const [data, setData] = useState(initial);
  const delivered = useRef<HTMLDialogElement>(null);
  const [publishedVersion, setPublishedVersion] = useState<string | null>(null);
  useEffect(() => {
    const box = delivered.current;
    if (box && !box.open && data.published && data.version === publishedVersion)
      box.showModal();
  }, [publishedVersion, data.version, data.published]);
  const [title, setTitle] = useState(initial.title),
    [note, setNote] = useState(initial.note);
  const [picked, setPicked] = useState<Pending | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [refresh, setRefresh] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null),
    confirm = useRef<HTMLDialogElement>(null);
  useEffect(
    () => () => {
      if (picked) URL.revokeObjectURL(picked.url);
    },
    [picked],
  );
  const dirty = !!picked || title !== data.title || note !== data.note;
  useEffect(() => {
    if (!dirty) return;
    const handle = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handle);
    return () => window.removeEventListener("beforeunload", handle);
  }, [dirty]);
  async function choose(file?: File) {
    if (!file || busy) return;
    setBusy("正在读取图片…");
    setMessage("");
    setError("");
    setChecked(false);
    setPicked(null);
    try {
      setPicked(await prepareImage(file));
    } catch (e) {
      setError((e as Error).message || "图片读取失败，请重试。");
    } finally {
      setBusy("");
    }
  }
  async function save(intent: Choice) {
    if (busy) return;
    setBusy("正在保存…");
    setError("");
    setMessage("");
    setRefresh(false);
    const fd = new FormData();
    fd.set("version", data.version);
    fd.set("intent", intent);
    fd.set("title", intent === "publish" ? title : data.title);
    fd.set("note", intent === "publish" ? note : data.note);
    if (picked && intent === "publish")
      fd.set("file", picked.file, "contact.png");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch("/api/manage", {
        method: "POST",
        body: fd,
        headers: { "X-Card-Action": "save" },
        signal: ctl.signal,
        cache: "no-store",
      });
      if ([401, 403, 409, 503].includes(r.status)) setRefresh(true);
      const json = (await r.json()) as Profile & { error?: string };
      if (!r.ok) {
        setError(json.error || "未能保存，请重试。");
        return;
      }
      setData(json);
      setPublishedVersion(
        intent === "publish" && json.published ? json.version : null,
      );
      setPicked(null);
      setChecked(false);
      setTitle(json.title);
      setNote(json.note);
      setMessage(
        intent === "publish"
          ? "已发布，客户可以通过原链接查看最新二维码。"
          : intent === "pause"
            ? "已暂停，客户暂时看不到二维码。"
            : "二维码已移除。",
      );
    } catch {
      setError("没有收到保存确认，请刷新检查。");
      setRefresh(true);
    } finally {
      clearTimeout(timer);
      setBusy("");
    }
  }
  const preview =
    picked?.url || (data.hasImage ? imageURL(data.version, true) : "");
  const invalid =
    !title.trim() ||
    (!picked && !data.hasImage) ||
    !!(picked && !picked.recognized && !checked);
  return (
    <main className="desk">
      <div className="workspace">
        <header className="bar adminBar">
          <h1>
            <img src="/favicon.svg" alt="" />
            开发者后台
          </h1>
          <a href={signout} target="_top" className="quiet">
            <LogOut size={16} />
            退出
          </a>
        </header>
        <div className="grid">
          <section className="panel editBox">
            <div className="bar">
              <h2>
                <QrCode size={22} />
                联系二维码
              </h2>
              <span className={"state " + (data.published ? "live" : "")}>
                {data.published
                  ? "展示中"
                  : data.hasImage
                    ? "已暂停"
                    : "待上传"}
              </span>
            </div>
            <p className="hint">
              {data.hasImage
                ? "最近保存于 " + stamp(data.updated) + "（北京时间）"
                : "上传微信二维码，保存并发布后即可复制客户链接。"}
            </p>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/heic,image/heif,image/avif,image/bmp"
              hidden
              aria-label="选择二维码文件"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void choose(f);
              }}
            />
            <button
              type="button"
              className={"upload " + (preview ? "filled" : "")}
              aria-label={preview ? "更换二维码" : "上传二维码"}
              onClick={() => fileInput.current?.click()}
              disabled={!!busy}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void choose(e.dataTransfer.files[0]);
              }}
            >
              {preview ? (
                <>
                  <img
                    src={preview}
                    alt={picked ? "待保存的二维码" : "当前二维码"}
                  />
                  <span>
                    <Camera size={18} />
                    更换图片
                  </span>
                </>
              ) : (
                <>
                  <span className="uploadIcon">
                    <ImagePlus size={33} />
                  </span>
                  <strong>上传二维码</strong>
                  <small>从相册选择，或拖入图片</small>
                </>
              )}
            </button>
            {picked && (
              <div className="pending">
                <span>
                  {picked.recognized ? (
                    <>
                      <CircleCheck size={17} />
                      识别到二维码，请核对后发布
                    </>
                  ) : (
                    <>
                      <CircleAlert size={17} />
                      未识别到标准二维码
                    </>
                  )}
                </span>
                <button
                  className="quiet"
                  onClick={() => {
                    setPicked(null);
                    setError("");
                  }}
                  disabled={!!busy}
                >
                  <X size={16} />
                  取消选择
                </button>
              </div>
            )}
            {picked && !picked.recognized && (
              <label className="confirm">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                我已自行扫码确认图片有效
              </label>
            )}
            <details>
              <summary>
                <Settings2 size={18} />
                修改卡片文案
              </summary>
              <label>
                卡片标题
                <input
                  value={title}
                  maxLength={24}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setMessage("");
                  }}
                  disabled={!!busy}
                />
              </label>
              <label>
                补充说明
                <input
                  value={note}
                  maxLength={40}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setMessage("");
                  }}
                  disabled={!!busy}
                />
              </label>
            </details>
            {error && (
              <p className="fail" role="alert">
                {error}
              </p>
            )}
            {refresh && (
              <a href="/admin" className="soft">
                <RefreshCw size={18} />
                刷新管理页
              </a>
            )}
            {!!message && !dirty && (
              <p className="success" role="status">
                <CircleCheck size={19} />
                {message}
              </p>
            )}
            <button
              type="button"
              className="action"
              onClick={() => void save("publish")}
              disabled={!!busy || invalid || (data.published && !dirty)}
            >
              {busy ? (
                <>
                  <LoaderCircle className="spin" size={20} />
                  {busy}
                </>
              ) : data.hasImage && !dirty && !data.published ? (
                <>
                  <Play size={19} />
                  恢复展示
                </>
              ) : (
                <>
                  <Save size={20} />
                  {data.published && !dirty ? "已保存并发布" : "保存并发布"}
                </>
              )}
            </button>
            <p className="privacy">
              发布后，持有客户链接的人都能查看并保存图片。请勿上传含有无关个人信息的截图。
            </p>
            {data.hasImage && (
              <div className="controls">
                {data.published && (
                  <button
                    className="quiet"
                    disabled={!!busy || dirty}
                    onClick={() => void save("pause")}
                  >
                    <Pause size={16} />
                    暂停展示
                  </button>
                )}
                <button
                  className="quiet danger"
                  disabled={!!busy}
                  onClick={() => confirm.current?.showModal()}
                >
                  <Trash2 size={16} />
                  移除二维码
                </button>
              </div>
            )}
          </section>
          <div className="side">
            <section className="panel">
              <LinkLabel>
                {data.published && !dirty ? "发给客户" : "客户页面预览"}
              </LinkLabel>
              <div className="sample">
                <img src="/cover.png" alt="点击咨询" />
                <div>
                  <b>{title || "卡片标题"}</b>
                  <p>{note}</p>
                </div>
              </div>
              {data.published && !dirty ? (
                <>
                  <p className="hint">
                    客户无需登录或输入密码。打开链接后，点击“我要咨询”即可查看二维码。
                  </p>
                  <CustomerLink developer />
                  <OfflineFiles key={data.version} profile={data} />
                  <Share poster />
                </>
              ) : (
                <p className="hint">
                  {data.published
                    ? "修改尚未发布，客户仍能看到上一次保存的内容。"
                    : data.hasImage && !dirty
                      ? "已暂停展示。恢复后可再次复制原客户链接。"
                      : "点击“保存并发布”后，客户链接会自动弹出。客户打开后点击“我要咨询”就能看到二维码，无需登录。"}
                </p>
              )}
            </section>
            <p className="asideNote">
              客户链接固定不变。更换二维码后，客户重新打开原链接就能看到新码。请将后台地址留给自己使用。
            </p>
          </div>
        </div>
        <dialog
          className="delivery"
          ref={delivered}
          aria-labelledby="deliveryTitle"
          onClose={() => setPublishedVersion(null)}
        >
          {publishedVersion && data.published && (
            <section className="dialogInner">
              <div className="bar">
                <h2 id="deliveryTitle">
                  <CircleCheck size={24} />
                  二维码已发布
                </h2>
                <button
                  className="icon"
                  aria-label="关闭"
                  type="button"
                  onClick={() => delivered.current?.close()}
                >
                  <X size={22} />
                </button>
              </div>
              <p className="hint">
                可以复制链接，也可以保存文件发给客户。客户无需登录或输入密码。
              </p>
              <CustomerLink developer />
              <OfflineFiles key={data.version} profile={data} />
            </section>
          )}
        </dialog>
        <dialog ref={confirm} aria-label="移除二维码">
          <section className="dialogInner">
            <h2>移除当前二维码？</h2>
            <p className="hint">
              卡片文案将恢复默认，需重新上传才能展示。临时停用可以选择暂停展示。
            </p>
            <div className="options">
              <button
                type="button"
                className="action"
                onClick={() => {
                  confirm.current?.close();
                  void save("clear");
                }}
              >
                确认移除
              </button>
              <button
                type="button"
                className="soft"
                onClick={() => confirm.current?.close()}
              >
                取消
              </button>
            </div>
          </section>
        </dialog>
      </div>
    </main>
  );
}
