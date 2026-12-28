import { Pool, type PoolClient } from "@neondatabase/serverless";
import type { Member } from "./session";

let pool: Pool | undefined;

export async function withMember<T>(actor: Member, work: (client: PoolClient) => Promise<T>) {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 5000,
    });
    pool.on("error", () => {});
  }
  const client = await pool.connect();
  let reusable = true;
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('lastro.actor', $1, true)", [actor.userId]);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      reusable = false;
    }
    throw error;
  } finally {
    client.release(!reusable);
  }
}

export function lockMember(client: PoolClient, actor: Member) {
  return client.query("SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))", [actor.workspaceId]);
}
