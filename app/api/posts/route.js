import { guard } from '@/lib/guard.js';
import { listPosts, savePost, createPostObject } from '@/lib/store.js';

export async function GET(request) {
  const d = guard(request);
  if (d) return d;
  return Response.json({ posts: await listPosts() });
}

export async function POST(request) {
  const d = guard(request);
  if (d) return d;
  const body = await request.json().catch(() => ({}));
  const media = Array.isArray(body.media)
    ? body.media
        .filter((m) => m && typeof m.url === 'string' && (m.type === 'image' || m.type === 'video'))
        .map((m) => ({ url: m.url, type: m.type, name: String(m.name || '').slice(0, 120) }))
    : [];
  if (!media.length) return Response.json({ error: 'Subí al menos una foto o un video.' }, { status: 400 });
  const post = createPostObject({ brief: String(body.brief || '').slice(0, 2000), media });
  await savePost(post);
  return Response.json({ post });
}
