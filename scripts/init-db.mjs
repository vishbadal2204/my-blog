import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import bcrypt from "bcrypt";

const dbDirectory = path.join(process.cwd(), "db");
const dbPath = path.join(dbDirectory, "blog.db");
const schemaPath = path.join(dbDirectory, "schema.sql");

fs.mkdirSync(dbDirectory, { recursive: true });

const schema = fs.readFileSync(schemaPath, "utf8");
const db = new Database(dbPath);

db.exec(schema);

const adminEmail = "admin@example.com";
const adminPassword = "password";
const adminName = "Admin";
const adminRole = "admin";

const existingAdmin = db.prepare(`SELECT id FROM users WHERE email = ?`).get(adminEmail.toLowerCase());

if (!existingAdmin) {
  const passwordHash = bcrypt.hashSync(adminPassword, 10);
  db.prepare(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES (?, ?, ?, ?)`
  ).run(adminName, adminEmail.toLowerCase(), passwordHash, adminRole);

  console.log(`Created default admin user: ${adminEmail} / ${adminPassword}`);
}

db.close();
console.log(`Database initialized at ${dbPath}`);
