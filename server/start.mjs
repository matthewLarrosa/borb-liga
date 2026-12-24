import { Pool } from "pg";
import { readFile } from "node:fs/promises";
import { createApp } from "./app.mjs";
const env = process.env;
if (!env.DATABASE_URL) throw Error("Set DATABASE_URL");
const pool = new Pool({ connectionString: env.DATABASE_URL, max: 4 });
if (process.argv.includes("--migrate")) {
  await pool.query(
    await readFile(new URL("../db/001.sql", import.meta.url), "utf8"),
  );
  await pool.end();
  console.log("Schema ready");
} else {
  for (const key of [
    "OWNER_EMAIL",
    "ORIGIN",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
  ])
    if (!env[key]) throw Error("Set " + key);
  if (
    !/^https:\/\//.test(env.ORIGIN) &&
    !/^http:\/\/localhost:\d+$/.test(env.ORIGIN)
  )
    throw Error("HTTPS required");
  createApp(pool, env).listen(Number(env.PORT || 3000));
}
