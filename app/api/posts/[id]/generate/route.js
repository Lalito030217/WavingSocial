import { guard } from '@/lib/guard.js';
import { getPost, savePost } from '@/lib/store.js';
import { generateCopy } from '@/lib/ai.js';

export const maxDuration = 60;

export async function POST(request, { params }) {
  const d = guard(request);
  if (d) return d;
  const { id } = await params;
  const post = await getPost(id);
  if (!post) return Response.json({ error: 'No existe' }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  if (typeof body.brief === 'string') post.brief = body.brief.slice(0, 2000);
  try {
    const out = await generateCopy({ brief: post.brief, media: post.media });
    post.texts = { instagram: out.instagram, tiktok: out.tiktok };
    post.notes = out.notes;
    await savePost(post);
    return Response.json({ post });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
