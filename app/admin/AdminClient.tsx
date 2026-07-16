"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Post = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  status: string;
  categories: string[];
  tags: string[];
};

type AdminClientProps = {
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
};

const emptyForm = {
  slug: "",
  title: "",
  excerpt: "",
  content: "",
  status: "draft",
  categories: "",
  tags: "",
};

export default function AdminClient({ user }: AdminClientProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState("Create or update posts.");

  async function loadPosts() {
    const response = await fetch("/api/posts?admin=1");
    const data = (await response.json()) as Post[];
    setPosts(data);
  }

  useEffect(() => {
    void loadPosts();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payload = {
      ...form,
      categories: form.categories,
      tags: form.tags,
      id: editingId ?? undefined,
    };

    const response = await fetch("/api/posts", {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      setMessage(editingId ? "Post updated successfully." : "Post created successfully.");
      setForm(emptyForm);
      setEditingId(null);
      await loadPosts();
    } else {
      setMessage("Something went wrong while saving the post.");
    }
  }

  async function handleDelete(id: number) {
    const response = await fetch(`/api/posts?id=${id}`, {
      method: "DELETE",
    });

    if (response.ok) {
      setMessage("Post deleted.");
      await loadPosts();
    } else {
      setMessage("Failed to delete post.");
    }
  }

  function startEdit(post: Post) {
    setEditingId(post.id);
    setForm({
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      status: post.status,
      categories: post.categories.join(", "),
      tags: post.tags.join(", "),
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-16 text-zinc-900 dark:bg-black dark:text-zinc-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row">
        <section className="flex-1 rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold">Admin</h1>
              <p className="mt-2 text-zinc-600 dark:text-zinc-400">Signed in as {user.email}</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-zinc-300 bg-zinc-100 px-4 py-2 text-sm text-zinc-900"
              >
                Logout
              </button>
              <Link href="/" className="text-sm font-medium text-blue-600 hover:underline">
                Home
              </Link>
            </div>
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <input
              value={form.slug}
              onChange={(event) => setForm({ ...form, slug: event.target.value })}
              placeholder="slug"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2"
              required
            />
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder="title"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2"
              required
            />
            <input
              value={form.excerpt}
              onChange={(event) => setForm({ ...form, excerpt: event.target.value })}
              placeholder="excerpt"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2"
            />
            <textarea
              value={form.content}
              onChange={(event) => setForm({ ...form, content: event.target.value })}
              placeholder="content"
              rows={8}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2"
              required
            />
            <input
              value={form.categories}
              onChange={(event) => setForm({ ...form, categories: event.target.value })}
              placeholder="categories (comma separated)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2"
            />
            <input
              value={form.tags}
              onChange={(event) => setForm({ ...form, tags: event.target.value })}
              placeholder="tags (comma separated)"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2"
            />
            <select
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value })}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
            <div className="flex gap-3 flex-wrap">
              <button type="submit" className="rounded-lg bg-zinc-900 px-4 py-2 text-white dark:bg-white dark:text-zinc-900">
                {editingId ? "Update post" : "Create post"}
              </button>
              {editingId ? (
                <button type="button" onClick={resetForm} className="rounded-lg border border-zinc-300 px-4 py-2">
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
        </section>

        <aside className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <h2 className="text-xl font-semibold">Existing posts</h2>
          {posts.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">No posts yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {posts.map((post) => (
                <li key={post.id} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{post.title}</h3>
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">/{post.slug}</p>
                    </div>
                    <span className="rounded-full bg-zinc-100 px-2 py-1 text-xs uppercase tracking-[0.2em] text-zinc-500 dark:bg-zinc-800">
                      {post.status}
                    </span>
                  </div>
                  {post.categories.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {post.categories.map((category) => (
                        <span key={category} className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {category}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {post.tags.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {post.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-700 dark:bg-blue-900 dark:text-blue-200">
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => startEdit(post)} className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white">
                      Edit
                    </button>
                    <button type="button" onClick={() => void handleDelete(post.id)} className="rounded bg-red-600 px-3 py-1.5 text-sm text-white">
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </main>
  );
}
