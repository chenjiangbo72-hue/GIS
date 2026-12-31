import { env } from "cloudflare:workers";
import {
  chatGPTSignInPath,
  chatGPTSignOutPath,
  getChatGPTUser,
} from "../chatgpt-auth";
import { ownerOK, readProfile } from "@/lib/storage";
import { ShieldCheck, LockKeyhole, RefreshCw } from "lucide-react";
import Editor from "./editor";
export const dynamic = "force-dynamic";
export const metadata = { title: "开发者后台" };
export default async function Admin() {
  const user = await getChatGPTUser();
  const exit = chatGPTSignOutPath("/admin");
  if (!ownerOK(user, env.ADMIN_EMAIL)) {
    return (
      <main className="stage">
        <section className="gate card">
          <span className="lockIcon">
            <LockKeyhole size={29} />
          </span>
          <h1>开发者后台</h1>
          <p>
            {user
              ? "此账号没有管理权限，请切换到创建本站的账号。"
              : "请用创建本站的 ChatGPT 账号登录管理二维码。客户打开咨询链接无需登录。"}
          </p>
          <a
            className="action"
            target="_top"
            href={user ? exit : chatGPTSignInPath("/admin")}
          >
            <ShieldCheck size={22} />
            {user ? "切换登录账号" : "使用 ChatGPT 登录"}
          </a>
          <a className="textlink" href="/">
            预览客户页面
          </a>
        </section>
      </main>
    );
  }
  let current;
  try {
    current = await readProfile(env.BUCKET);
  } catch {
    return (
      <main className="stage">
        <section className="gate card">
          <h1>暂时无法读取卡片</h1>
          <p>请检查网络后再试。</p>
          <a href="/admin" className="action">
            <RefreshCw size={20} />
            刷新
          </a>
        </section>
      </main>
    );
  }
  return <Editor initial={current} signout={exit} />;
}
