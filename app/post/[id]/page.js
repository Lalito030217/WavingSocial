import { notFound } from 'next/navigation';
import Nav from '@/components/Nav.js';
import PostEditor from './PostEditor.js';
import { requireAuth } from '@/lib/session.js';
import { getPost } from '@/lib/store.js';

export const dynamic = 'force-dynamic';

export default async function Page({ params }) {
  await requireAuth();
  const { id } = await params;
  const post = await getPost(id);
  if (!post) notFound();
  return (
    <>
      <Nav />
      <div className="wrap">
        <PostEditor initial={post} />
      </div>
    </>
  );
}
