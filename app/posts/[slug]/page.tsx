import Link from "next/link";
import { notFound } from "next/navigation";
import { getDatabase } from "@/lib/db";

type PostDetails = {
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

function parseList(value: string | null) {
  return value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = getDatabase();
  const post = db
    .prepare(
      `SELECT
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
       LEFT JOIN tags ON tags.id = post_tags.tag_id
       WHERE posts.slug = ?
       GROUP BY posts.id`
    )
    .get(slug) as PostDetails | undefined;

  if (!post || post.status !== "published") {
    notFound();
  }

  const categories = parseList(post.categories);
  const tags = parseList(post.tags);

  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-16 text-zinc-900 dark:bg-black dark:text-zinc-50">
      <div className="mx-auto max-w-3xl rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <Link href="/" className="text-sm font-medium text-blue-600 hover:underline">
          ← Back to home
        </Link>
        <h1 className="mt-6 text-4xl font-semibold tracking-tight">{post.title}</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((category) => (
            <span key={category} className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {category}
            </span>
          ))}
          {tags.map((tag) => (
            <span key={tag} className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-700 dark:bg-blue-900 dark:text-blue-200">
              {tag}
            </span>
          ))}
        </div>
        <p className="mt-6 text-lg text-zinc-600 dark:text-zinc-400">{post.excerpt}</p>
        <p className="mt-4 whitespace-pre-line text-zinc-700 dark:text-zinc-300">{post.content}</p>
      </div>
    </main>
  );
}
