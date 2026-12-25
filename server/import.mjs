import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { Client } from "pg";
import { result, stats } from "../engine.ts";
export function extract(path) {
  return JSON.parse(
    execFileSync(
      "python3",
      [fileURLToPath(new URL("read_workbook.py", import.meta.url)), path],
      { encoding: "utf8", maxBuffer: 16000000 },
    ),
  );
}
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function num(v) {
  check(
    /^\d+$/.test(v) && Number.isSafeInteger(+v),
    "Expected whole number, got " + v,
  );
  return +v;
}
export function reconcile(tables, year, decision = "") {
  check(/^\d{4}$/.test(year), "Provide a four-digit season");
  year = String(year);
  check(
    ["", "data", "log"].includes(decision),
    "Use --goals=data or --goals=log",
  );
  const data = tables["Game Data"],
    log = tables["Game Log"],
    summary = tables["League Summary"];
  check(
    data?.[0].A === "Game" && log && summary,
    "Expected Game Data, Game Log, League Summary",
  );
  const names = [],
    groups = new Map(),
    ledger = new Map(),
    issues = [],
    notes = [];
  let current;
  for (const r of log) {
    if (/^\d+$/.test(r.A)) {
      current = {
        score: r.J,
        award: r.K,
        g: new Map(),
        a: new Map(),
        s: new Map(),
      };
      check(!ledger.has(+r.A), "Duplicate log game");
      ledger.set(+r.A, current);
    }
    if (!current || r.A === "Game") continue;
    for (const [k, x, y] of [
      ["g", "D", "E"],
      ["a", "F", "G"],
      ["s", "H", "I"],
    ])
      if (r[x] && r[y]) current[k].set(r[x], num(r[y]));
  }
  for (const row of data.slice(1)) {
    const n = num(row.A),
      name = row.B;
    check(
      /^[\p{L}\p{N} ._-]{1,30}$/u.test(name) &&
        name &&
        ["Left", "Right"].includes(row.C) &&
        ["0", "1"].includes(row.H),
      "Invalid player row " + n,
    );
    if (!names.includes(name)) names.push(name);
    if (!groups.has(n)) groups.set(n, []);
    groups.get(n).push(row);
  }
  check(groups.size > 0 && groups.size === ledger.size, "Game counts disagree");
  check(
    new Set(names.map((n) => n.toLowerCase())).size === names.length,
    "Resolve duplicate player names",
  );
  const games = [];
  for (const [n, rows] of groups) {
    const ref = ledger.get(n);
    check(ref, "Missing log " + n);
    const lines = rows.map((r) => {
      const v = {
        id: names.indexOf(r.B),
        side: +(r.C === "Right"),
        g: num(r.E),
        a: num(r.F),
        s: num(r.G),
        historicalAward: r.H === "1",
      };
      for (const k of ["g", "a", "s"]) {
        const logValue = ref[k].get(r.B) ?? 0;
        if (v[k] !== logValue) {
          const note = `Game ${n} ${r.B} ${k}: data ${v[k]}, log ${logValue}`;
          if (k === "g" && decision) {
            notes.push(note);
            if (decision === "log") v.g = logValue;
          } else issues.push(note);
        }
      }
      return v;
    });
    const g = { sourceNumber: n, date: year, lines, other: [0, 0] },
      r = result(g);
    check(
      r.score.join("-") === ref.score &&
        rows.every(
          (l, i) =>
            l.I === ref.score &&
            l.D === { W: "Win", D: "Tie", L: "Lose" }[r.players[i].outcome],
        ),
      "Result mismatch " + n,
    );
    check(
      lines.filter((l) => l.historicalAward).length === 1 &&
        rows.find((l) => l.H === "1").B === ref.award,
      "Award mismatch " + n,
    );
    games.push(g);
  }
  for (const [id, name] of names.entries()) {
    const row = summary.find((r) => r.A === name);
    check(row, "Missing summary " + name);
    const p = stats(games, id);
    for (const [key, col] of Object.entries({
      w: "B",
      l: "C",
      n: "D",
      d: "F",
      g: "H",
      a: "J",
      s: "L",
      m: "N",
    }))
      if (p[key] !== num(row[col])) {
        const note = `${name} ${key}: computed ${p[key]}, summary ${row[col]}`;
        if (
          key === "g" &&
          decision === "data" &&
          notes.some((x) => x.includes(` ${name} g:`))
        )
          notes.push(note);
        else issues.push(note);
      }
  }
  return { names, games, issues, notes };
}
export async function apply(db, plan) {
  check(!plan.issues.length, "Resolve mismatches before writing");
  const q = async (sql, args = []) => (await db.query(sql, args)).rows;
  await q("begin");
  try {
    const owner = (
      await q("select email from members where role='owner' and not revoked")
    )[0];
    check(owner, "Sign in as owner before import");
    const ids = [];
    for (const name of plan.names) {
      await q("insert into players(name) values($1) on conflict do nothing", [
        name,
      ]);
      const [row] = await q("select id from players where name=$1", [name]);
      check(row, "Review name spelling: " + name);
      ids.push(row.id);
    }
    let added = 0;
    for (const g of plan.games) {
      const body = {
          ...g,
          lines: g.lines.map((l) => ({ ...l, id: ids[l.id] })),
        },
        key = `xlsx:${g.date}:${g.sourceNumber}`,
        args = [key, JSON.stringify(body), owner.email];
      const rows = await q(
        "insert into games(id,played,source_key,body,author) values(gen_random_uuid(),null,$1,$2,$3) on conflict(source_key) do nothing returning id",
        args,
      );
      added += rows.length;
      check(
        (
          await q(
            "select id from games where source_key=$1 and body=$2::jsonb",
            args.slice(0, 2),
          )
        ).length === 1,
        "Conflicting previous import " + key,
      );
    }
    await q("commit");
    return added;
  } catch (e) {
    await q("rollback");
    throw e;
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [file, year, ...flags] = process.argv.slice(2);
  const plan = reconcile(
    extract(file),
    year,
    flags.find((f) => f.startsWith("--goals="))?.split("=")[1],
  );
  const lines = plan.games.flatMap((g) => g.lines);
  console.log({
    players: plan.names.length,
    games: plan.games.length,
    appearances: lines.length,
    goals: lines.reduce((n, l) => n + l.g, 0),
    assists: lines.reduce((n, l) => n + l.a, 0),
    saves: lines.reduce((n, l) => n + l.s, 0),
    awards: lines.filter((l) => l.historicalAward).length,
    issues: plan.issues,
    notes: plan.notes,
  });
  if (plan.issues.length) {
    console.log("Blocked. No changes.");
    process.exitCode = 2;
  } else if (flags.includes("--apply")) {
    check(process.env.DATABASE_URL, "Missing DATABASE_URL");
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      console.log("Inserted", await apply(db, plan));
    } finally {
      await db.end();
    }
  } else console.log("Dry run only.");
}
