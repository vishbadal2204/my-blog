import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { getUserBySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

type PostRecord = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  status: string;
  created_at: string;
  categories: string | null;
  tags: string | null;
};

type UserRecord = {
  id: number;
  name: string;
  email: string;
  role: string;
};

function parseList(value: string | null): string[] {
  return value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

async function getAuthenticatedUser() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return getUserBySessionToken(token) as Promise<UserRecord | undefined>;
}

function queryWithRelations(baseQuery: string, whereClause: string, params: unknown[]) {
  return `${baseQuery}
    ${whereClause}
    GROUP BY posts.id
    ORDER BY posts.created_at DESC`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug");
  const id = searchParams.get("id");
  const admin = searchParams.get("admin");
  const q = searchParams.get("q");
  const category = searchParams.get("category");
  const tag = searchParams.get("tag");
  const db = getDatabase();

  const baseQuery = `SELECT
      posts.id,
      posts.slug,
      posts.title,
      posts.excerpt,
      posts.content,
      posts.status,
      posts.created_at,
      group_concat(DISTINCT categories.name) AS categories,
      group_concat(DISTINCT tags.name) AS tags
    FROM posts
    LEFT JOIN post_categories ON post_categories.post_id = posts.id
    LEFT JOIN categories ON categories.id = post_categories.category_id
    LEFT JOIN post_tags ON post_tags.post_id = posts.id
    LEFT JOIN tags ON tags.id = post_tags.tag_id`;

  if (slug) {
    const post = db
      .prepare(
        `${baseQuery}
         WHERE posts.slug = ?`
      )
      .get(slug) as PostRecord | undefined;

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...post,
      categories: parseList(post.categories),
      tags: parseList(post.tags),
    });
  }

  if (id) {
    const post = db
      .prepare(
        `${baseQuery}
         WHERE posts.id = ?`
      )
      .get(Number(id)) as PostRecord | undefined;

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...post,
      categories: parseList(post.categories),
      tags: parseList(post.tags),
    });
  }

  const where: string[] = [];
  const params: unknown[] = [];

  if (admin === "1") {
    const user = await getAuthenticatedUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else {
    where.push(`posts.status = 'published'`);
  }

  if (q) {
    const searchTerm = `%${q}%`;
    where.push(`(
      posts.title LIKE ? OR
      posts.excerpt LIKE ? OR
      posts.content LIKE ? OR
      categories.name LIKE ? OR
      tags.name LIKE ?
    )`);
    params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
  }

  if (category) {
    where.push(`categories.name = ?`);
    params.push(category);
  }

  if (tag) {
    where.push(`tags.name = ?`);
    params.push(tag);
  }

  const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const rows = db
    .prepare(queryWithRelations(baseQuery, whereClause, params))
    .all(...params) as PostRecord[];

  return NextResponse.json(
    rows.map((row) => ({
      ...row,
      categories: parseList(row.categories),
      tags: parseList(row.tags),
    }))
  );
}

function normalizeNames(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => (typeof item === "string" ? item.split(",") : []))
      .map((name) => name.trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function getOrCreateItem(db: ReturnType<typeof getDatabase>, table: "categories" | "tags", name: string) {
  const row = db.prepare(`SELECT id FROM ${table} WHERE name = ?`).get(name) as { id: number } | undefined;
  if (row) return row.id;
  const result = db.prepare(`INSERT INTO ${table} (name) VALUES (?)`).run(name);
  return result.lastInsertRowid as number;
}

function setPostRelations(db: ReturnType<typeof getDatabase>, postId: number, categories: string[], tags: string[]) {
  db.prepare(`DELETE FROM post_categories WHERE post_id = ?`).run(postId);
  db.prepare(`DELETE FROM post_tags WHERE post_id = ?`).run(postId);

  for (const category of categories) {
    const categoryId = getOrCreateItem(db, "categories", category);
    db.prepare(`INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)`).run(postId, categoryId);
  }

  for (const tag of tags) {
    const tagId = getOrCreateItem(db, "tags", tag);
    db.prepare(`INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)`).run(postId, tagId);
  }
}

function requireAdmin() {
  return getAuthenticatedUser();
}

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const db = getDatabase();

  const statement = db.prepare(
    `INSERT INTO posts (slug, title, excerpt, content, status)
     VALUES (?, ?, ?, ?, ?)`
  );

  const result = statement.run(
    body.slug,
    body.title,
    body.excerpt ?? "",
    body.content ?? "",
    body.status ?? "draft"
  );

  const postId = result.lastInsertRowid as number;
  const categories = normalizeNames(body.categories);
  const tags = normalizeNames(body.tags);
  setPostRelations(db, postId, categories, tags);

  return NextResponse.json({ id: postId });
}

export async function PUT(request: Request) {
  const user = await requireAdmin();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const db = getDatabase();

  const categories = normalizeNames(body.categories);
  const tags = normalizeNames(body.tags);

  if (body.id) {
    const result = db
      .prepare(
        `UPDATE posts
         SET slug = ?, title = ?, excerpt = ?, content = ?, status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
      .run(body.slug, body.title, body.excerpt ?? "", body.content ?? "", body.status ?? "draft", Number(body.id));

    if (result.changes) {
      setPostRelations(db, Number(body.id), categories, tags);
    }

    return NextResponse.json({ updated: result.changes });
  }

  if (body.slug) {
    const result = db
      .prepare(
        `UPDATE posts
         SET slug = ?, title = ?, excerpt = ?, content = ?, status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE slug = ?`
      )
      .run(body.slug, body.title, body.excerpt ?? "", body.content ?? "", body.status ?? "draft", body.slug);

    if (result.changes) {
      const existingPost = db.prepare(`SELECT id FROM posts WHERE slug = ?`).get(body.slug) as { id: number } | undefined;
      if (existingPost) {
        setPostRelations(db, existingPost.id, categories, tags);
      }
    }

    return NextResponse.json({ updated: result.changes });
  }

  return NextResponse.json({ error: "Missing post identifier" }, { status: 400 });
}

export async function DELETE(request: Request) {
  const user = await requireAdmin();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const slug = searchParams.get("slug");
  const db = getDatabase();

  if (id) {
    const result = db.prepare(`DELETE FROM posts WHERE id = ?`).run(Number(id));
    return NextResponse.json({ deleted: result.changes });
  }

  if (slug) {
    const result = db.prepare(`DELETE FROM posts WHERE slug = ?`).run(slug);
    return NextResponse.json({ deleted: result.changes });
  }

  return NextResponse.json({ error: "Missing post identifier" }, { status: 400 });
}
