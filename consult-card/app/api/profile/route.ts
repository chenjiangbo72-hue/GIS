import { env } from "cloudflare:workers";
import { publicProfile, reply } from "@/lib/storage";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return reply(await publicProfile(env.BUCKET));
  } catch {
    return reply({ error: "暂时无法读取。" }, 503);
  }
}
