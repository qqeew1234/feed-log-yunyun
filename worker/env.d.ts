export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA: R2Bucket;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  MEDIA_PUBLIC_ORIGIN?: string;
  SITE_ORIGIN?: string;
}
