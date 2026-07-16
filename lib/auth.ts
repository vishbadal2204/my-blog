import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { getDatabase } from "@/lib/db";

export type UserRecord = {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  created_at: string;
};

export const SESSION_COOKIE_NAME = "blog_session";
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function findUserByEmail(email: string): Promise<UserRecord | undefined> {
  const db = getDatabase();
  const result = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email.toLowerCase());
  return result as UserRecord | undefined;
}

export async function findUserById(id: number): Promise<UserRecord | undefined> {
  const db = getDatabase();
  const result = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id);
  return result as UserRecord | undefined;
}

export async function createUser(name: string, email: string, password: string, role = "user") {
  const db = getDatabase();
  const passwordHash = await hashPassword(password);
  const result = db
    .prepare(`INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`)
    .run(name, email.toLowerCase(), passwordHash, role);

  return result.lastInsertRowid as number;
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const db = getDatabase();

  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();

  db.prepare(
    `INSERT OR REPLACE INTO sessions (token, user_id, expires_at)
     VALUES (?, ?, ?)`
  ).run(token, userId, expiresAt);

  return token;
}

export async function getUserBySessionToken(token: string): Promise<UserRecord | undefined> {
  const db = getDatabase();
  const result = db
    .prepare(
      `SELECT users.* FROM users
       JOIN sessions ON sessions.user_id = users.id
       WHERE sessions.token = ?
         AND sessions.expires_at > CURRENT_TIMESTAMP`
    )
    .get(token);

  return result as UserRecord | undefined;
}

export async function deleteSession(token: string) {
  const db = getDatabase();
  db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
}
