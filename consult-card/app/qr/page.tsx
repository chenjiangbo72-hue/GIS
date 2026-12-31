import { env } from "cloudflare:workers";
import { ChevronLeft } from "lucide-react";
import { publicProfile } from "@/lib/storage";
import { Share } from "../share";
import Contact from "./contact";
export const dynamic = "force-dynamic";
export const metadata = { title: "扫码添加微信" };
export default async function QR() {
  let p = null;
  try {
    p = await publicProfile(env.BUCKET);
  } catch {}
  return (
    <main className="stage peach">
      <div className="frame qrFrame">
        <header className="bar">
          <a className="back" href="/">
            <ChevronLeft size={21} />
            返回
          </a>
          <Share direct />
        </header>
        <Contact initial={p} />
      </div>
    </main>
  );
}
