"use client";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Share2,
  X,
  Send,
  Image as Photo,
  Link2,
} from "lucide-react";
import { SITE } from "@/lib/model";

export function CopyLink({
  path,
  children,
  styleName = "soft",
}: {
  path: string;
  children: React.ReactNode;
  styleName?: string;
}) {
  const [done, setDone] = useState(false);
  const [manual, setManual] = useState(false);
  const url = SITE + path;
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (manual) {
      field.current?.focus();
      field.current?.select();
    }
  }, [manual]);
  useEffect(() => {
    if (done) {
      const t = setTimeout(() => setDone(false), 2200);
      return () => clearTimeout(t);
    }
  }, [done]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
      setManual(false);
    } catch {
      const temp = document.createElement("textarea");
      temp.value = url;
      temp.readOnly = true;
      temp.style.position = "fixed";
      temp.style.left = "-5000px";
      (
        document.querySelector<HTMLDialogElement>("dialog[open]") ||
        document.body
      ).appendChild(temp);
      temp.select();
      temp.setSelectionRange(0, url.length);
      try {
        if (document.execCommand("copy")) {
          setDone(true);
          return;
        }
      } catch {
      } finally {
        temp.remove();
      }
      setManual(true);
    }
  }
  return (
    <>
      <button
        type="button"
        className={styleName}
        onClick={copy}
        aria-live="polite"
      >
        {done ? (
          <>
            <Check size={19} />
            已复制链接
          </>
        ) : (
          <>
            <Copy size={18} />
            {children}
          </>
        )}
      </button>
      {manual && (
        <label className="manual">
          请长按复制链接
          <input
            aria-label="复制链接"
            ref={field}
            readOnly
            value={url}
            onClick={(e) => e.currentTarget.select()}
          />
        </label>
      )}
    </>
  );
}

export function Share({
  direct = false,
  poster = false,
}: {
  direct?: boolean;
  poster?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [native, setNative] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showPic, setShowPic] = useState(poster);
  const path = direct ? "/qr" : "/";
  const open = () => {
    setNative(!!navigator.share);
    setShowPic(poster);
    setFailed(false);
    dialog.current?.showModal();
  };
  async function send() {
    try {
      await navigator.share({ title: "点击咨询", url: SITE + path });
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setNative(false);
        setFailed(true);
      }
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={open}
        className={poster ? "soft" : "share"}
        aria-label={poster ? "保存分享海报" : "分享"}
      >
        {poster ? (
          <>
            <Photo size={19} />
            保存分享海报
          </>
        ) : (
          <>
            <Share2 size={18} />
            分享
          </>
        )}
      </button>
      <dialog
        ref={dialog}
        aria-label="分享咨询卡片"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <section className="dialogInner">
          <div className="bar">
            <h2>
              {showPic ? "分享海报" : direct ? "分享二维码页" : "分享咨询卡片"}
            </h2>
            <button
              type="button"
              className="icon"
              aria-label="关闭"
              onClick={() => dialog.current?.close()}
            >
              <X size={22} />
            </button>
          </div>
          {showPic ? (
            <>
              <img
                src="/poster.png"
                className="poster"
                alt="长按保存扫码咨询海报"
              />
              <p className="hint">长按图片保存，扫码可查看最新的联系二维码。</p>
              <a className="action" href="/poster.png" download="扫码咨询.png">
                <Download size={20} />
                保存海报
              </a>
              {!poster && (
                <button
                  type="button"
                  className="textlink"
                  onClick={() => setShowPic(false)}
                >
                  返回分享链接
                </button>
              )}
            </>
          ) : (
            <>
              <div className="minicard">
                <img src="/cover.png" alt="" />
                <div>
                  <b>{direct ? "扫码添加微信" : "点击咨询"}</b>
                  <p>
                    {direct
                      ? "打开链接直接查看二维码"
                      : "点击卡片查看微信二维码"}
                  </p>
                </div>
              </div>
              {failed && (
                <p role="status" className="hint">
                  当前浏览器不支持直接分享，请复制链接。
                </p>
              )}
              <div className="options">
                {native && (
                  <button className="action" type="button" onClick={send}>
                    <Send size={19} />
                    发送给朋友
                  </button>
                )}
                <CopyLink path={path} styleName={native ? "soft" : "action"}>
                  复制链接
                </CopyLink>
                <button
                  className="soft"
                  type="button"
                  onClick={() => setShowPic(true)}
                >
                  <Photo size={19} />
                  保存分享海报
                </button>
              </div>
            </>
          )}
        </section>
      </dialog>
    </>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <img alt="" src="/favicon.svg" />
      在线咨询
    </span>
  );
}
export function LinkLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2>
      <Link2 size={21} />
      {children}
    </h2>
  );
}
