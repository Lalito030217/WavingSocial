'use client';
import { useEffect, useState } from 'react';

const LABEL = { draft: 'Borrador', scheduled: 'Programada', publishing: 'Publicando', done: 'Publicada', failed: 'Con error' };
const NET = { instagram: 'Instagram', tiktok: 'TikTok' };

function toLocalInput(ts) {
  if (!ts) return '';
  const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

export default function PostEditor({ initial }) {
  const [post, setPost] = useState(initial);
  const [when, setWhen] = useState(toLocalInput(initial.scheduledAt));
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    const flash = sessionStorage.getItem('ws_flash');
    if (flash) {
      setErr(flash);
      sessionStorage.removeItem('ws_flash');
    }
  }, []);

  const hasVideo = post.media.some((m) => m.type === 'video');
  const locked = post.status === 'publishing' || post.status === 'done';

  async function api(path, method, body) {
    const r = await fetch(`/api/posts/${post.id}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
    return j;
  }

  async function run(label, fn) {
    setErr('');
    setMsg('');
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      setErr(e.message);
    }
    setBusy('');
  }

  const save = () =>
    run('Guardando…', async () => {
      const j = await api('', 'PATCH', { texts: post.texts, targets: post.targets, brief: post.brief });
      setPost(j.post);
      setMsg('Guardado');
    });

  const generate = () =>
    run('Generando texto con Claude…', async () => {
      const j = await api('/generate', 'POST', { brief: post.brief });
      setPost(j.post);
      setMsg(j.post.notes || 'Texto generado');
    });

  const schedule = () =>
    run('Programando…', async () => {
      await api('', 'PATCH', { texts: post.texts, targets: post.targets });
      const ts = new Date(when).getTime();
      if (!Number.isFinite(ts) || ts < Date.now()) throw new Error('Elegí una fecha y hora futura.');
      const j = await api('', 'PATCH', { scheduledAt: ts });
      setPost(j.post);
      setMsg('Programada');
    });

  const unschedule = () =>
    run('Cancelando…', async () => {
      const j = await api('', 'PATCH', { scheduledAt: null });
      setPost(j.post);
      setWhen('');
    });

  const publishNow = () =>
    run('Publicando… (puede tardar un minuto)', async () => {
      await api('', 'PATCH', { texts: post.texts, targets: post.targets });
      const j = await api('/publish', 'POST');
      setPost(j.post);
    });

  const remove = () => {
    if (!confirm('¿Borrar esta publicación?')) return;
    run('Borrando…', async () => {
      await api('', 'DELETE');
      location.href = '/';
    });
  };

  async function copy(text) {
    await navigator.clipboard.writeText(text);
    setMsg('Copiado');
  }

  const setText = (k, v) => setPost({ ...post, texts: { ...post.texts, [k]: v } });
  const setTarget = (k, v) => setPost({ ...post, targets: { ...post.targets, [k]: v } });

  return (
    <>
      <div className="row">
        <h1>Publicación</h1>
        <span className={`pill ${post.status}`}>{LABEL[post.status]}</span>
        {post.scheduledAt && post.status === 'scheduled' && <span className="mut">sale {new Date(post.scheduledAt).toLocaleString('es-AR')}</span>}
      </div>

      <div className="grid">
        {post.media.map((m) => (
          <div key={m.url} className="thumb">
            {m.type === 'video' ? <video src={m.url} controls muted /> : <img src={m.url} alt="" />}
          </div>
        ))}
      </div>

      <label htmlFor="brief">Descripción</label>
      <textarea id="brief" value={post.brief} disabled={locked} onChange={(e) => setPost({ ...post, brief: e.target.value })} style={{ minHeight: 70 }} />
      <p><button className="ghost" disabled={!!busy || locked} onClick={generate}>Generar texto de nuevo con Claude</button></p>

      <div className="card">
        <div className="row">
          <strong>Instagram</strong>
          <label style={{ margin: 0 }}><input type="checkbox" checked={post.targets.instagram} disabled={locked} onChange={(e) => setTarget('instagram', e.target.checked)} /> publicar</label>
        </div>
        <textarea id="ig" aria-label="Texto de Instagram" value={post.texts.instagram} disabled={locked} onChange={(e) => setText('instagram', e.target.value)} style={{ minHeight: 190 }} />
        <span className={`count ${post.texts.instagram.length > 2200 ? 'over' : ''}`}>{post.texts.instagram.length}/2200</span>
      </div>

      <div className="card">
        <div className="row">
          <strong>TikTok</strong>
          <label style={{ margin: 0 }}><input type="checkbox" checked={post.targets.tiktok} disabled={locked} onChange={(e) => setTarget('tiktok', e.target.checked)} /> enviar borrador</label>
          <span className="sp" />
          <button className="ghost" onClick={() => copy(post.texts.tiktok)}>Copiar texto</button>
        </div>
        <textarea id="tt" aria-label="Texto de TikTok" value={post.texts.tiktok} disabled={locked} onChange={(e) => setText('tiktok', e.target.value)} />
        <p className="mut">
          {hasVideo
            ? 'TikTok recibe el video como borrador: abrí la notificación en la app, pegá el texto y tocá Publicar.'
            : 'TikTok necesita un video; esta publicación solo tiene fotos, así que no se enviará.'}
        </p>
      </div>

      {Object.entries(post.results || {}).map(([net, r]) => (
        <p key={net} className={r.ok ? 'ok' : 'err'}>
          {NET[net]}: {r.ok ? (r.mode === 'draft' ? 'borrador enviado, falta tocar Publicar en TikTok' : 'publicado') : r.error}
        </p>
      ))}

      {err && <p className="err">{err}</p>}
      {msg && <p className="ok">{msg}</p>}
      {busy && <p className="mut">{busy}</p>}

      <div className="row">
        <button disabled={!!busy || locked} onClick={save} className="ghost">Guardar</button>
        <button disabled={!!busy || locked} onClick={publishNow}>{post.status === 'failed' ? 'Reintentar publicación' : 'Publicar ahora'}</button>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <label htmlFor="when">Programar</label>
        <div className="row">
          <input id="when" type="datetime-local" value={when} disabled={locked} onChange={(e) => setWhen(e.target.value)} style={{ maxWidth: 260 }} />
          <button className="ghost" disabled={!!busy || locked || !when} onClick={schedule}>Programar</button>
          {post.status === 'scheduled' && <button className="ghost" onClick={unschedule}>Cancelar programación</button>}
        </div>
      </div>

      <p><button className="danger" disabled={!!busy || post.status === 'publishing'} onClick={remove}>Borrar</button></p>
    </>
  );
}
