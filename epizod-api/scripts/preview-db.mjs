import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
// The local Worker and integration tests use an isolated ephemeral database.
export function previewDatabase() {
  const db = new DatabaseSync(":memory:");
  for (const migration of readdirSync("drizzle")
    .filter((x) => x.endsWith(".sql"))
    .sort())
    db.exec(readFileSync("drizzle/" + migration, "utf8"));
  return {
    prepare(sql) {
      const stmt = db.prepare(sql);
      function bind(...args) {
        return {
          bind,
          first: () => stmt.get(...args),
          all: () => ({ results: stmt.all(...args) }),
          run: () => ({ meta: stmt.run(...args) }),
        };
      }
      return bind();
    },
    async batch(statements) {
      db.exec("BEGIN");
      try {
        const results = statements.map((stmt) => stmt.run());
        db.exec("COMMIT");
        return results;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
