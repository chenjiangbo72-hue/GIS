import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { ownerOK, serveImage, reply } from "@/lib/storage";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const manage = new URL(req.url).searchParams.get("manage") === "1";
    if (manage && !ownerOK(await getChatGPTUser(), env.ADMIN_EMAIL))
      return reply({ error: "需要管理员权限。" }, 403);
    return await serveImage(env.BUCKET, manage);
  } catch {
    return reply({ error: "暂时无法加载图片。" }, 503);
  }
}
