"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  Image as Photo,
  Link2,
  Send,
  Share2,
  X,
} from "lucide-react";
import { CUSTOMER_URL } from "@/lib/model";

// There is one public entry point. Never copy the current location, which may be the developer console.
export function CustomerLink({ developer = false }: { developer?: boolean }) {
  const [done, setDone] = useState(false);
  const [manual, setManual] = useState(false);
  const [native, setNative] = useState(false);
  const [failed, setFailed] = useState(false);
  const address = useRef<HTMLAnchorElement>(null);
  useEffect(() => setNative(typeof navigator.share === "function"), []);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 2400);
    return () => clearTimeout(timer);
  }, [done]);
  async function copy() {
    setManual(false);
    setFailed(false);
    try {
      await navigator.clipboard.writeText(CUSTOMER_URL);
      setDone(true);
      return;
    } catch {
      const el = address.current;
      if (el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const selected = window.getSelection();
        selected?.removeAllRanges();
        selected?.addRange(range);
        try {
          if (
            selected &&
            selected.toString() === CUSTOMER_URL &&
            document.execCommand("copy")
          ) {
            selected.removeAllRanges();
            setDone(true);
            return;
          }
        } catch {}
      }
      setManual(true);
    }
  }
  async function send() {
    setFailed(false);
    try {
      await navigator.share({ title: "点击咨询", url: CUSTOMER_URL });
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setNative(false);
        setFailed(true);
      }
    }
  }
  return (
    <div className="customerLink">
      <a
        ref={address}
        className="address"
        target="_blank"
        href={CUSTOMER_URL}
        rel="noopener noreferrer"
      >
        {CUSTOMER_URL}
      </a>
      {manual && (
        <p className="hint" role="status">
          请长按上方网址，选择复制链接。
        </p>
      )}
      {failed && (
        <p className="hint" role="status">
          浏览器暂不支持直接分享，请复制链接。
        </p>
      )}
      <div className="options">
        <button
          type="button"
          className="action"
          onClick={copy}
          aria-live="polite"
        >
          {done ? (
            <>
              <Check size={20} />
              已复制链接
            </>
          ) : (
            <>
              <Copy size={19} />
              {developer ? "复制客户链接" : "复制咨询链接"}
            </>
          )}
        </button>
        {native && (
          <button type="button" className="soft" onClick={send}>
            <Send size={18} />
            {developer ? "发送给客户" : "发送给朋友"}
          </button>
        )}
      </div>
      {developer && (
        <a
          className="textlink review"
          target="_blank"
          rel="noopener noreferrer"
          href={CUSTOMER_URL}
        >
          <Eye size={17} />
          预览客户页面
        </a>
      )}
    </div>
  );
}

export function Share({ poster = false }: { poster?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [showPic, setShowPic] = useState(poster);
  const open = () => {
    setShowPic(poster);
    dialog.current?.showModal();
  };
  return (
    <>
      <button
        type="button"
        onClick={open}
        className={poster ? "soft" : "share"}
        aria-label={poster ? "保存在线链接海报" : "分享"}
      >
        {poster ? (
          <>
            <Photo size={19} />
            保存在线链接海报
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
            <h2>{showPic ? "分享海报" : "分享咨询卡片"}</h2>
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
                src="/poster.png?entry=card"
                className="poster"
                alt="长按保存扫码咨询海报"
              />
              <p className="hint">
                长按保存海报。扫码打开咨询卡片，再点“我要咨询”查看二维码。
              </p>
              <a
                className="action"
                href="/poster.png?entry=card"
                download="扫码咨询.png"
              >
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
                  <b>点击咨询</b>
                  <p>打开卡片，点击查看二维码</p>
                </div>
              </div>
              <CustomerLink />
              <button
                className="soft posterButton"
                type="button"
                onClick={() => setShowPic(true)}
              >
                <Photo size={19} />
                保存分享海报
              </button>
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
