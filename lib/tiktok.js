import { getKV, setKV } from './store.js';

const API = 'https://open.tiktokapis.com';
const MB = 1024 * 1024;

export function tiktokConfigured() {
  return Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);
}

export function authorizeUrl(state) {
  const redirect = `${process.env.APP_BASE_URL}/api/tiktok/callback`;
  const q = new URLSearchParams({
    client_key: process.env.TIKTOK_CLIENT_KEY || '',
    scope: 'user.info.basic,video.upload',
    response_type: 'code',
    redirect_uri: redirect,
    state,
  });
  return `https://www.tiktok.com/v2/auth/authorize/?${q}`;
}

async function tokenRequest(params, fetchImpl = fetch) {
  const res = await fetchImpl(`${API}/v2/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY || '',
      client_secret: process.env.TIKTOK_CLIENT_SECRET || '',
      ...params,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(`TikTok: ${json.error_description || json.error || res.status}`);
  }
  const t = {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    open_id: json.open_id,
    expires_at: Date.now() + (json.expires_in || 86400) * 1000,
    refresh_expires_at: Date.now() + (json.refresh_expires_in || 31536000) * 1000,
  };
  await setKV('tiktok:token', t);
  return t;
}

export function exchangeCode(code, fetchImpl) {
  return tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: `${process.env.APP_BASE_URL}/api/tiktok/callback` }, fetchImpl);
}

export async function validToken(fetchImpl) {
  const t = await getKV('tiktok:token');
  if (!t) throw new Error('TikTok no está conectado todavía (entrá a Ajustes y tocá "Conectar TikTok").');
  if (t.expires_at - Date.now() > 5 * 60 * 1000) return t;
  return tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token }, fetchImpl);
}

export function chunkPlan(size) {
  if (size <= 64 * MB) return { chunk_size: size, total_chunk_count: 1 };
  const chunk = 32 * MB;
  return { chunk_size: chunk, total_chunk_count: Math.floor(size / chunk) };
}

/** Sube el video como BORRADOR a la bandeja de TikTok; el dueño toca "Publicar" en la app. */
export async function uploadDraftToTiktok({ media }, { fetchImpl = fetch } = {}) {
  const video = media.find((m) => m.type === 'video');
  if (!video) throw new Error('TikTok necesita un video (las fotos no se envían por ahora).');
  const token = await validToken(fetchImpl);

  const file = await fetchImpl(video.url);
  if (!file.ok) throw new Error('No se pudo leer el video guardado.');
  const buf = Buffer.from(await file.arrayBuffer());
  const plan = chunkPlan(buf.length);

  const init = await fetchImpl(`${API}/v2/post/publish/inbox/video/init/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ source_info: { source: 'FILE_UPLOAD', video_size: buf.length, ...plan } }),
  });
  const initJson = await init.json().catch(() => ({}));
  if (!init.ok || (initJson.error?.code && initJson.error.code !== 'ok')) {
    throw new Error(`TikTok: ${initJson.error?.message || init.status}`);
  }
  const { publish_id, upload_url } = initJson.data;

  for (let i = 0; i < plan.total_chunk_count; i++) {
    const start = i * plan.chunk_size;
    const end = i === plan.total_chunk_count - 1 ? buf.length - 1 : start + plan.chunk_size - 1;
    const part = buf.subarray(start, end + 1);
    const put = await fetchImpl(upload_url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(part.length),
        'Content-Range': `bytes ${start}-${end}/${buf.length}`,
      },
      body: part,
    });
    if (!put.ok && put.status !== 206) throw new Error(`TikTok rechazó la subida (${put.status}).`);
  }
  return { id: publish_id, mode: 'draft' };
}
