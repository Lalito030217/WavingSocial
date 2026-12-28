import Nav from '@/components/Nav.js';
import { requireAuth } from '@/lib/session.js';
import { storageMode, getKV } from '@/lib/store.js';
import { tiktokConfigured } from '@/lib/tiktok.js';

export const dynamic = 'force-dynamic';

function Row({ ok, name, hint }) {
  return (
    <div className="row" style={{ padding: '6px 0' }}>
      <span className={ok ? 'ok' : 'err'}>{ok ? '✔' : '✘'}</span>
      <strong>{name}</strong>
      {!ok && <span className="mut">{hint}</span>}
    </div>
  );
}

export default async function Settings({ searchParams }) {
  await requireAuth();
  const sp = await searchParams;
  const ttToken = await getKV('tiktok:token');
  const env = process.env;
  return (
    <>
      <Nav />
      <div className="wrap">
        <h1>Ajustes y conexiones</h1>
        {sp?.tiktok === 'ok' && <p className="ok">TikTok conectado.</p>}
        {sp?.tiktok === 'error' && <p className="err">No se pudo conectar TikTok. Reintentá.</p>}

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Estado</h2>
          <Row ok={Boolean(env.ANTHROPIC_API_KEY)} name="Claude (texto)" hint="Falta ANTHROPIC_API_KEY" />
          <Row ok={Boolean(env.BLOB_READ_WRITE_TOKEN)} name="Archivos (Vercel Blob)" hint="Falta BLOB_READ_WRITE_TOKEN" />
          <Row ok={storageMode() === 'redis'} name="Cola de publicaciones (Redis)" hint="Faltan KV_REST_API_URL / KV_REST_API_TOKEN" />
          <Row ok={Boolean(env.IG_USER_ID && env.IG_ACCESS_TOKEN)} name="Instagram" hint="Faltan IG_USER_ID / IG_ACCESS_TOKEN" />
          <Row ok={Boolean(ttToken)} name="TikTok" hint={tiktokConfigured() ? 'Todavía no conectaste la cuenta' : 'Faltan TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET'} />
          <Row ok={Boolean(env.CRON_SECRET)} name="Programador (CRON_SECRET)" hint="Falta CRON_SECRET" />
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>TikTok</h2>
          <p className="mut">Las publicaciones de TikTok se envían como borrador a tu bandeja; vos tocás “Publicar” en la app.</p>
          <a className="btn" href="/api/tiktok/connect">{ttToken ? 'Reconectar TikTok' : 'Conectar TikTok'}</a>
        </div>
      </div>
    </>
  );
}
