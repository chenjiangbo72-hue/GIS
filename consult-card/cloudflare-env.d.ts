declare namespace Cloudflare {
  interface Env {
    BUCKET: R2Bucket;
    ADMIN_EMAIL?: string;
    DB?: D1Database;
  }
}
