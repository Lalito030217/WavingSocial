'use client';
import { useRef, useState } from 'react';
import { uploadFile } from '@/lib/upload-client.js';

export default function NewPost({ blobEnabled }) {
  const input = useRef(null);
  const [media, setMedia] = useState([]);
  const [brief, setBrief] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);

  async function addFiles(list) {
    setErr('');
    for (const f of Array.from(list)) {
      try {
        setBusy(`Subiendo ${f.name}…`);
        const m = await uploadFile(f, blobEnabled);
        setMedia((cur) => [...cur, m]);
      } catch (e) {
        setErr(e.message);
      }
    }
    setBusy('');
  }

  async function create() {
    setErr('');
    setBusy('Creando y generando texto…');
    const r = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brief, media }),
    });
    const j = await r.json();
    if (!r.ok) {
      setErr(j.error || 'Error');
      setBusy('');
      return;
    }
    const g = await fetch(`/api/posts/${j.post.id}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brief }),
    });
    if (!g.ok) {
      const gj = await g.json().catch(() => ({}));
      sessionStorage.setItem('ws_flash', `El texto no se pudo generar: ${gj.error || g.status}`);
    }
    location.href = `/post/${j.post.id}`;
  }

  return (
    <>
      <div
        className={`drop ${over ? 'on' : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }}
      >
        Tocá o arrastrá acá tus fotos o videos
        <div className="mut">Fotos (se convierten a JPEG) · Videos MP4 o MOV · 1 video = reel, varias fotos = carrusel</div>
        <input ref={input} type="file" accept="image/*,video/mp4,video/quicktime" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      </div>

      {media.length > 0 && (
        <div className="grid" style={{ marginTop: 12 }}>
          {media.map((m, i) => (
            <div key={m.url} className="thumb">
              {m.type === 'video' ? <video src={m.url} muted controls /> : <img src={m.url} alt="" />}
              <button className="danger rm" onClick={() => setMedia(media.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
        </div>
      )}

      <label htmlFor="brief">Descripción breve (qué es, qué querés decir)</label>
      <textarea id="brief" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Ej: Mostramos cómo el SBIR cambia la respuesta de graves según la distancia a la pared…" />

      {err && <p className="err">{err}</p>}
      {busy && <p className="mut">{busy}</p>}
      <p>
        <button disabled={!media.length || !!busy} onClick={create}>Crear y generar texto</button>
      </p>
    </>
  );
}
