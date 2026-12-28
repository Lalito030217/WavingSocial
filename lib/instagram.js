import { getKV, setKV } from './store.js';

const BASE = 'https://graph.instagram.com/v24.0';

export function igConfigured() {
  return Boolean(process.env.IG_USER_ID && (process.env.IG_ACCESS_TOKEN || false));
}

export async function igToken() {
  return (await getKV('ig:token')) || process.env.IG_ACCESS_TOKEN || '';
}

/** Formato automático según el material. */
export function igFormat(media) {
  const videos = media.filter((m) => m.type === 'video');
  const images = media.filter((m) => m.type === 'image');
  if (videos.length === 1 && images.length === 0) return 'REELS';
  if (videos.length === 0 && images.length === 1) return 'IMAGE';
  if (videos.length + images.length >= 2 && videos.length + images.length <= 10) return 'CAROUSEL';
  return null;
}

async function call(method, path, params, token, fetchImpl = fetch) {
  const body = new URLSearchParams({ ...params, access_token: token });
  const url = method === 'GET' ? `${BASE}${path}?${body}` : `${BASE}${path}`;
  const res = await fetchImpl(url, method === 'GET' ? {} : { method, body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    throw new Error(`Instagram: ${json.error?.message || res.status}`);
  }
  return json;
}

async function waitReady(id, token, fetchImpl, { tries = 30, delayMs = 4000 } = {}) {
  for (let i = 0; i < tries; i++) {
    const s = await call('GET', `/${id}`, { fields: 'status_code' }, token, fetchImpl);
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') {
      throw new Error(`Instagram no pudo procesar el archivo (${s.status_code}).`);
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error('Instagram tardó demasiado en procesar el archivo.');
}

export async function publishToInstagram({ media, caption }, { fetchImpl = fetch, delayMs = 4000 } = {}) {
  const userId = process.env.IG_USER_ID;
  const token = await igToken();
  if (!userId || !token) throw new Error('Instagram no está configurado (faltan IG_USER_ID / IG_ACCESS_TOKEN).');
  const format = igFormat(media);
  if (!format) throw new Error('Para Instagram hace falta 1 video (reel), 1 foto o entre 2 y 10 archivos (carrusel).');

  let creationId;
  if (format === 'REELS') {
    const c = await call('POST', `/${userId}/media`, { media_type: 'REELS', video_url: media[0].url, caption, share_to_feed: 'true' }, token, fetchImpl);
    creationId = c.id;
  } else if (format === 'IMAGE') {
    const c = await call('POST', `/${userId}/media`, { image_url: media[0].url, caption }, token, fetchImpl);
    creationId = c.id;
  } else {
    const kids = [];
    for (const m of media) {
      const p = m.type === 'video' ? { media_type: 'VIDEO', video_url: m.url } : { image_url: m.url };
      const c = await call('POST', `/${userId}/media`, { ...p, is_carousel_item: 'true' }, token, fetchImpl);
      kids.push(c.id);
    }
    for (const id of kids) await waitReady(id, token, fetchImpl, { delayMs });
    const c = await call('POST', `/${userId}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption }, token, fetchImpl);
    creationId = c.id;
  }
  await waitReady(creationId, token, fetchImpl, { delayMs });
  const pub = await call('POST', `/${userId}/media_publish`, { creation_id: creationId }, token, fetchImpl);
  return { id: pub.id, format };
}

/** Los tokens de Instagram duran 60 días; se renuevan cada semana. */
export async function refreshIgToken({ fetchImpl = fetch } = {}) {
  const token = await igToken();
  if (!token) return { skipped: true };
  const res = await fetchImpl(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) throw new Error(`No se pudo renovar el token de Instagram: ${json.error?.message || res.status}`);
  await setKV('ig:token', json.access_token);
  return { refreshed: true, expiresIn: json.expires_in };
}
