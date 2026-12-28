import Nav from '@/components/Nav.js';
import NewPost from './NewPost.js';
import { requireAuth } from '@/lib/session.js';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireAuth();
  return (
    <>
      <Nav />
      <div className="wrap">
        <h1>Nueva publicación</h1>
        <NewPost blobEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} />
      </div>
    </>
  );
}
