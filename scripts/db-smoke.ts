// Смоук-тест подключения к БД: bun run scripts/db-smoke.ts
import { sql } from "drizzle-orm";
import { db, pool } from "../src/db/client";

const result = await db.execute(sql`select 1 as ok, current_database() as db, current_user as usr`);
console.log("DB OK:", result.rows ?? result);
await pool.end();
process.exit(0);
