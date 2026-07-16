import Link from "next/link";
import { getDatabase } from "@/lib/db";

type PostSummary = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  categories: string[];
  tags: string[];
};

type RawPostSummary = PostSummary & { categories: string | null; tags: string | null };

type FilterOption = {
  name: string;
};

function normalizeSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseList(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default async function Home({ searchParams }: { searchParams?: Promise<{ q?: string | string[]; category?: string | string[]; tag?: string | string[] }> }) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const query = normalizeSearchParam(resolvedSearchParams.q);
  const category = normalizeSearchParam(resolvedSearchParams.category);
  const tag = normalizeSearchParam(resolvedSearchParams.tag);

  const db = getDatabase();
  const categories = db.prepare(`SELECT name FROM categories ORDER BY name`).all() as FilterOption[];
  const tags = db.prepare(`SELECT name FROM tags ORDER BY name`).all() as FilterOption[];

  const whereClauses = ["posts.status = 'published'"];
  const params: Array<string> = [];

  if (query) {
    const searchTerm = `%${query}%`;
    whereClauses.push(
      `(posts.title LIKE ? OR posts.excerpt LIKE ? OR posts.content LIKE ? OR categories.name LIKE ? OR tags.name LIKE ?)`
    );
    params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
  }

  if (category) {
    whereClauses.push(`categories.name = ?`);
    params.push(category);
  }

  if (tag) {
    whereClauses.push(`tags.name = ?`);
    params.push(tag);
  }

  const rawPosts = db
    .prepare(
      `SELECT
         posts.id,
         posts.slug,
         posts.title,
         posts.excerpt,
         group_concat(DISTINCT categories.name) AS categories,
         group_concat(DISTINCT tags.name) AS tags
       FROM posts
       LEFT JOIN post_categories ON post_categories.post_id = posts.id
       LEFT JOIN categories ON categories.id = post_categories.category_id
       LEFT JOIN post_tags ON post_tags.post_id = posts.id
       LEFT JOIN tags ON tags.id = post_tags.tag_id
       WHERE ${whereClauses.join(" AND ")}
       GROUP BY posts.id
       ORDER BY posts.created_at DESC`
    )
    .all(...params) as RawPostSummary[];

  const posts: PostSummary[] = rawPosts.map((post) => ({
    ...post,
    categories: parseList(post.categories),
    tags: parseList(post.tags),
  }));

  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-16 text-zinc-900 dark:bg-black dark:text-zinc-50">
      <div className="mx-auto flex max-w-5xl flex-col gap-8">
        <header className="space-y-3">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-zinc-500">
            Simple blog starter
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Build your Next.js blog with categories, tags, and search.
          </h1>
          <p className="max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
            Search posts by title, content, category, and tag across the frontend and backend.
          </p>
        </header>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <form className="mb-6 grid gap-4 md:grid-cols-[1.5fr_1fr_1fr]" action="/" method="get">
            <input
              name="q"
              defaultValue={query ?? ""}
              placeholder="Search posts"
              className="w-full rounded-lg border border-zinc-300 px-4 py-3"
            />
            <select name="category" defaultValue={category ?? ""} className="w-full rounded-lg border border-zinc-300 px-4 py-3">
              <option value="">All categories</option>
              {categories.map((option) => (
                <option key={option.name} value={option.name}>
                  {option.name}
                </option>
              ))}
            </select>
            <select name="tag" defaultValue={tag ?? ""} className="w-full rounded-lg border border-zinc-300 px-4 py-3">
              <option value="">All tags</option>
              {tags.map((option) => (
                <option key={option.name} value={option.name}>
                  {option.name}
                </option>
              ))}
            </select>
            <div className="md:col-span-3 flex flex-wrap items-center gap-3">
              <button type="submit" className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900">
                Search
              </button>
              <Link href="/admin" className="text-sm font-medium text-blue-600 hover:underline">
                Manage posts
              </Link>
            </div>
          </form>

          {posts.length === 0 ? (
            <p className="text-zinc-600 dark:text-zinc-400">No posts match your search. Try a different keyword, category, or tag.</p>
          ) : (
            <ul className="space-y-4">
              {posts.map((post) => (
                <li key={post.id} className="rounded-2xl border border-zinc-200 p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
                  <Link href={`/posts/${post.slug}`} className="block">
                    <h2 className="text-2xl font-semibold">{post.title}</h2>
                    <p className="mt-2 text-zinc-600 dark:text-zinc-400">{post.excerpt}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {post.categories.length > 0 &&
                        post.categories.map((category) => (
                          <span key={category} className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {category}
                          </span>
                        ))}
                      {post.tags.length > 0 &&
                        post.tags.map((tag) => (
                          <span key={tag} className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-700 dark:bg-blue-900 dark:text-blue-200">
                            {tag}
                          </span>
                        ))}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
