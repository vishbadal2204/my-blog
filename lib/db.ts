import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dbDirectory = path.join(process.cwd(), "db");
const dbPath = process.env.DATABASE_PATH || path.join(dbDirectory, "blog.db");
const schemaPath = path.join(dbDirectory, "schema.sql");

let dbInstance: InstanceType<typeof Database> | null = null;

export function initializeDatabase() {
  if (dbInstance) {
    return dbInstance;
  }

  fs.mkdirSync(dbDirectory, { recursive: true });

  dbInstance = new Database(dbPath);
  dbInstance.pragma("journal_mode = WAL");

  const schema = fs.readFileSync(schemaPath, "utf8");
  dbInstance.exec(schema);

  return dbInstance;
}

export function getDatabase() {
  return initializeDatabase();
}
