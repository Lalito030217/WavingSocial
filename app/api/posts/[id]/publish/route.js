import { guard } from '@/lib/guard.js';
import { publishPost } from '@/lib/publish.js';

export const maxDuration = 300;

export async function POST(request, { params }) {
  const d = guard(request);
  if (d) return d;
  const { id } = await params;
  try {
    const post = await publishPost(id);
    return Response.json({ post });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
