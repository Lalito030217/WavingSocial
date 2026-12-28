# WavingSocial

Community manager interno de WavingTools. Subís fotos o videos y una descripción corta, Claude escribe el texto de cada red, y la app publica en Instagram y deja el video como borrador en TikTok.

## Cómo funciona

1. **Nueva publicación**: subís archivos (las fotos se convierten a JPEG) y escribís qué querés decir.
2. Claude genera el texto de Instagram y de TikTok. Lo editás si querés.
3. **Publicar ahora** o **Programar**.
   - Instagram: 1 video = reel, 1 foto = imagen, 2 a 10 archivos = carrusel. Sale solo.
   - TikTok: el video llega como borrador a tu bandeja; abrís la notificación en la app, pegás el texto y tocás Publicar (TikTok no deja publicar directo hasta pasar su auditoría).

## Variables de entorno (Vercel → Settings → Environment Variables)

Ver `.env.example`. Nunca se suben al repo ni se pegan en chats.

| Variable | De dónde sale |
|---|---|
| `APP_PASSWORD`, `SESSION_SECRET`, `CRON_SECRET` | las inventás vos (textos largos al azar) |
| `ANTHROPIC_API_KEY` | consola de Anthropic (poné un límite de gasto) |
| `BLOB_READ_WRITE_TOKEN` | Vercel → Storage → Blob |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Vercel → Storage → Upstash Redis |
| `IG_USER_ID`, `IG_ACCESS_TOKEN` | Meta for Developers (producto Instagram) |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `APP_BASE_URL` | developers.tiktok.com |

La pantalla **Ajustes** muestra qué conexiones faltan.

## Programación

`vercel.json` incluye una tarea diaria. Para horarios más precisos hace falta un plan de Vercel que lo permita, o un servicio externo que llame a `/api/cron/publish` con la cabecera `Authorization: Bearer <CRON_SECRET>`.

## Desarrollo

```
npm install
npm test
APP_PASSWORD=x SESSION_SECRET=una-clave-larga-de-32-o-mas-caracteres MOCK_AI=1 npm run dev
```

Sin claves, usa un archivo local y un texto de prueba (`MOCK_AI=1`).
