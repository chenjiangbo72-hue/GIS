import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { ownerOK, updateCard, reply, readProfile } from "@/lib/storage";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!ownerOK(await getChatGPTUser(), env.ADMIN_EMAIL))
    return reply({ error: "需要管理员权限。" }, 403);
  try {
    return reply(await readProfile(env.BUCKET));
  } catch {
    return reply({ error: "暂时无法读取，请稍后刷新。" }, 503);
  }
}
export async function POST(req: Request) {
  try {
    return await updateCard(
      req,
      env.BUCKET,
      ownerOK(await getChatGPTUser(), env.ADMIN_EMAIL),
    );
  } catch {
    return reply({ error: "保存状态未确认，请刷新查看后再试。" }, 503);
  }
}
