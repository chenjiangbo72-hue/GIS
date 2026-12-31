"use client";

import { useEffect, useState } from "react";
import {
  ChevronUp,
  Download,
  FileText,
  FileCode,
  Image as Photo,
  LoaderCircle,
  Share2,
} from "lucide-react";
import type { Format } from "@/lib/portable";
import { imageURL, type Profile } from "@/lib/model";

const formats = [
  {
    id: "pdf",
    label: "可点击 PDF",
    help: "点卡片或翻到第 2 页",
    icon: FileText,
  },
  { id: "html", label: "离线网页", help: "下载后用浏览器打开", icon: FileCode },
  {
    id: "poster",
    label: "二维码图片",
    help: "直接显示微信二维码",
    icon: Photo,
  },
] as const;
type Pack = { files: Record<Format, File>; verified: boolean };

function FileRow({
  item,
  file,
}: {
  item: (typeof formats)[number];
  file: File;
}) {
  const [href, setHref] = useState("");
  const [share, setShare] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setHref(u);
    try {
      setShare(
        typeof navigator.share === "function" &&
          navigator.canShare?.({ files: [file] }) === true,
      );
    } catch {
      setShare(false);
    }
    return () => URL.revokeObjectURL(u);
  }, [file]);
  async function send() {
    setError(false);
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError(true);
    }
  }
  const Icon = item.icon;
  return (
    <>
      <div className="fileRow">
        <a
          href={href || undefined}
          download={file.name}
          aria-label={"下载" + item.label}
        >
          <Icon size={21} />
          <span>
            <strong>{item.label}</strong>
            <small>{item.help}</small>
          </span>
          <Download size={18} />
        </a>
        {share && (
          <button
            type="button"
            className="icon"
            aria-label={"分享" + item.label}
            onClick={send}
          >
            <Share2 size={17} />
          </button>
        )}
      </div>
      {error && (
        <p role="status" className="hint">
          无法直接分享，请先下载文件再发送。
        </p>
      )}
      {item.id === "poster" && href && (
        <details className="filePreview">
          <summary>预览或长按保存图片</summary>
          <img src={href} className="poster" alt="本次导出的微信咨询图片" />
        </details>
      )}
    </>
  );
}

export function OfflineFiles({ profile }: { profile: Profile }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function prepare() {
    if (busy) return;
    if (pack) {
      setPack(null);
      setMessage("");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { imageFrom, makeExports, createCanvas, toFiles } = await import(
        "@/lib/portable"
      );
      const [hero, qr] = await Promise.all([
        imageFrom("/cover.png"),
        imageFrom(imageURL(profile.version, true)),
      ]);
      // If a second device published while the console stayed open, never combine a new image with stale text.
      const res = await fetch("/api/manage", { cache: "no-store" });
      if (
        !res.ok ||
        ((await res.json()) as Profile).version !== profile.version
      ) {
        setMessage("发布内容或登录状态已更改，请刷新后台后再导出。");
        return;
      }
      const data = makeExports(
        hero,
        qr,
        profile.title,
        profile.note,
        createCanvas,
      );
      setPack({ files: toFiles(data), verified: data.verified });
    } catch {
      setMessage("导出失败，请刷新后重试或改用系统浏览器。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="offlineFiles">
      <button
        type="button"
        className="soft filesToggle"
        onClick={prepare}
        disabled={busy}
        aria-expanded={!!pack}
      >
        {busy ? (
          <>
            <LoaderCircle className="spin" size={19} />
            正在生成文件…
          </>
        ) : pack ? (
          <>
            <ChevronUp size={20} />
            收起离线文件
          </>
        ) : (
          <>
            <Download size={19} />
            保存离线文件
          </>
        )}
      </button>
      {message && (
        <p className="fail" role="alert">
          {message}
        </p>
      )}
      {pack ? (
        <div className="fileList">
          <p className="hint" role="status">
            点击文件即可下载。客户打开后无需联网或登录。
          </p>
          {!pack.verified && (
            <p role="alert" className="fail">
              未能自动识别二维码，请自行扫码确认后再发送。
            </p>
          )}
          {formats.map((item) => (
            <FileRow key={item.id} item={item} file={pack.files[item.id]} />
          ))}
          <p className="hint">
            每份文件都含当前的二维码。换码后请重新导出并发送，已发出的文件仍会显示旧码。
          </p>
        </div>
      ) : (
        <p className="hint">
          对方打不开链接时，可发 PDF、网页文件或二维码图片。
        </p>
      )}
    </div>
  );
}
