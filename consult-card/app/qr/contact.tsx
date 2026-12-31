"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshCw,
  MessageCircleMore,
  Download,
  Clock3,
  WifiOff,
  ScanLine,
} from "lucide-react";
import { imageURL, type Profile } from "@/lib/model";
export default function Contact({ initial }: { initial: Profile | null }) {
  const [profile, setProfile] = useState(initial);
  const [failed, setFailed] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const [retried, setRetried] = useState(0);
  const [checked, setChecked] = useState(false);
  const active = useRef(false);
  const refresh = useCallback(async (manual = false) => {
    if (active.current) return;
    active.current = true;
    if (manual) setBusy(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch("/api/profile", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error();
      const next: Profile = await res.json();
      setProfile(next);
      setFailed(false);
      if (manual) {
        setRetried((v) => v + 1);
        setChecked(true);
      }
    } catch {
      setFailed(true);
    } finally {
      clearTimeout(timeout);
      active.current = false;
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) check();
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", back);
    const timer = setInterval(check, 30000);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", back);
    };
  }, [refresh]);
  const valid = profile?.published && !failed;
  const url = profile
    ? imageURL(profile.version) + (retried ? "&retry=" + retried : "")
    : "";
  return (
    <section className={"card qrCard " + (valid ? "" : "empty")}>
      <div className="sparkstrip" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      {valid ? (
        <>
          <h1>
            <MessageCircleMore strokeWidth={2.5} size={29} />
            扫码添加微信
          </h1>
          <p>长按识别二维码，或保存到相册</p>
          <div className="codeBox">
            <img
              src={url}
              onError={() => setFailed(true)}
              alt="微信联系二维码"
              className="code"
              fetchPriority="high"
            />
          </div>
          <a className="action" href={url} download="联系二维码.png">
            <Download size={21} />
            保存二维码
          </a>
          <p className="how">
            <ScanLine size={18} />
            打开微信扫一扫，从相册选择图片
          </p>
        </>
      ) : (
        <>
          <div className="clock">
            {failed ? <WifiOff size={41} /> : <Clock3 size={43} />}
          </div>
          <h1>{failed ? "二维码加载失败" : "暂未开放咨询"}</h1>
          <p role="status">
            {failed
              ? "请检查网络后重新加载。"
              : checked
                ? "刚刚检查过，二维码暂未发布。"
                : "暂时没有可用的二维码，请稍后再来。"}
          </p>
          <button
            type="button"
            className="action"
            disabled={busy}
            onClick={() => void refresh(true)}
          >
            <RefreshCw size={20} />
            {busy ? "正在刷新…" : "重新加载"}
          </button>
        </>
      )}
    </section>
  );
}
