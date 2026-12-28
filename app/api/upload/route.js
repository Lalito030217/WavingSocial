import { handleUpload } from '@vercel/blob/client';
import { guard } from '@/lib/guard.js';

// Subida directa del navegador a Vercel Blob (así los videos grandes no pasan por la función).
export async function POST(request) {
  const d = guard(request);
  if (d) return d;
  const body = await request.json();
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ['image/jpeg', 'video/mp4', 'video/quicktime'],
        maximumSizeInBytes: 250 * 1024 * 1024,
        addRandomSuffix: true,
      }),
      onUploadCompleted: async () => {},
    });
    return Response.json(json);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
