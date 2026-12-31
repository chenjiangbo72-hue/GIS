import { env } from "cloudflare:workers";
import { MessagesSquare } from "lucide-react";
import { publicProfile } from "@/lib/storage";
import { emptyProfile } from "@/lib/model";
import { Brand, Share } from "./share";
export const dynamic = "force-dynamic";
export default async function Home() {
  let p = emptyProfile;
  try {
    p = await publicProfile(env.BUCKET);
  } catch {
    /* The QR page has a retry control. */
  }
  return (
    <main className="stage">
      <div className="frame">
        <header className="bar">
          <Brand />
          <Share />
        </header>
        <a
          href="/qr"
          className="card entry"
          aria-label={"我要咨询，" + p.title}
        >
          <img
            src="/cover.png"
            alt="点击咨询"
            className="cover"
            width="1200"
            height="720"
            fetchPriority="high"
          />
          <div className="entryBody">
            <h1>{p.title}</h1>
            {p.note && <p>{p.note}</p>}
            <span className="action">
              <MessagesSquare size={25} strokeWidth={2.3} />
              我要咨询
            </span>
          </div>
        </a>
      </div>
    </main>
  );
}
