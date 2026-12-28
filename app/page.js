import Link from 'next/link';
import Nav from '@/components/Nav.js';
import { requireAuth } from '@/lib/session.js';
import { listPosts } from '@/lib/store.js';

export const dynamic = 'force-dynamic';

const LABEL = { draft: 'Borrador', scheduled: 'Programada', publishing: 'Publicando', done: 'Publicada', failed: 'Con error' };

export default async function Home() {
  await requireAuth();
  const posts = await listPosts();
  return (
    <>
      <Nav />
      <div className="wrap">
        <div className="row">
          <h1>Publicaciones</h1>
          <span className="sp" />
          <Link href="/new" className="btn">+ Nueva</Link>
        </div>
        {posts.length === 0 && <p className="mut">Todavía no hay publicaciones. Creá la primera con “Nueva”.</p>}
        {posts.map((p) => {
          const first = p.media[0];
          return (
            <Link key={p.id} href={`/post/${p.id}`} className="item">
              <div className="mini">
                {first?.type === 'video' ? <video src={first.url} muted preload="metadata" /> : first ? <img src={first.url} alt="" /> : null}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.brief || '(sin descripción)'}</div>
                <div className="mut">
                  {p.media.length} archivo(s) · {new Date(p.createdAt).toLocaleDateString('es-AR')}
                  {p.scheduledAt && p.status === 'scheduled' ? ` · sale ${new Date(p.scheduledAt).toLocaleString('es-AR')}` : ''}
                </div>
              </div>
              <span className="sp" />
              <span className={`pill ${p.status}`}>{LABEL[p.status] || p.status}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
