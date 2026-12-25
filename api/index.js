import { Pool } from "pg";
import { createApp } from "../server/app.mjs";
let app;
export default function handler(req, res) {
  const env = process.env;
  res.setHeader("Cache-Control", "private, no-store");
  if (!app) {
    if (
      env.VERCEL_ENV === "preview" ||
      ![
        "OWNER_EMAIL",
        "GOOGLE_CLIENT_ID",
        "GOOGLE_CLIENT_SECRET",
        "DATABASE_URL",
        "ORIGIN",
      ].every((k) => env[k]) ||
      !/^https:\/\/[^/]+$/.test(env.ORIGIN)
    ) {
      res.statusCode = 503;
      res.setHeader("Content-Type", "text/plain");
      res.end(
        "Private league is not configured. The public demo is available at /demo.",
      );
      return;
    }
    app = createApp(
      new Pool({
        connectionString: env.DATABASE_URL,
        max: 3,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 15000,
      }),
      env,
    );
  }
  return app(req, res);
}
