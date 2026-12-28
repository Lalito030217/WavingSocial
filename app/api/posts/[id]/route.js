import { guard } from '@/lib/guard.js';
import { getPost, savePost, deletePost } from '@/lib/store.js';

export async function GET(request, { params }) {
  const d = guard(request);
  if (d) return d;
  const { id } = await params;
  const post = await getPost(id);
  return post ? Response.json({ post }) : Response.json({ error: 'No existe' }, { status: 404 });
}

export async function PATCH(request, { params }) {
  const d = guard(request);
  if (d) return d;
  const { id } = await params;
  const post = await getPost(id);
  if (!post) return Response.json({ error: 'No existe' }, { status: 404 });
  if (post.status === 'publishing') return Response.json({ error: 'Se está publicando, esperá.' }, { status: 409 });
  const b = await request.json().catch(() => ({}));

  if (typeof b.brief === 'string') post.brief = b.brief.slice(0, 2000);
  if (b.texts && typeof b.texts === 'object') {
    for (const k of ['instagram', 'tiktok']) {
      if (typeof b.texts[k] === 'string') post.texts[k] = b.texts[k].slice(0, 2200);
    }
  }
  if (b.targets && typeof b.targets === 'object') {
    for (const k of ['instagram', 'tiktok']) {
      if (typeof b.targets[k] === 'boolean') post.targets[k] = b.targets[k];
    }
  }
  if ('scheduledAt' in b && post.status !== 'done') {
    if (b.scheduledAt === null) {
      post.scheduledAt = null;
      post.status = 'draft';
    } else if (Number.isFinite(b.scheduledAt)) {
      post.scheduledAt = b.scheduledAt;
      post.status = 'scheduled';
    }
  }
  await savePost(post);
  return Response.json({ post });
}

export async function DELETE(request, { params }) {
  const d = guard(request);
  if (d) return d;
  const { id } = await params;
  await deletePost(id);
  return Response.json({ ok: true });
}
