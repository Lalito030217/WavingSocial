// Código del navegador: convierte fotos a JPEG (Instagram solo acepta JPEG) y sube el archivo.

export async function toJpeg(file) {
  if (file.type === 'image/jpeg') return file;
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
  return new File([blob], file.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg', { type: 'image/jpeg' });
}

export async function uploadFile(file, blobEnabled) {
  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isVideo && !isImage) throw new Error(`${file.name}: formato no soportado`);
  if (isVideo && !['video/mp4', 'video/quicktime'].includes(file.type)) {
    throw new Error(`${file.name}: usá video MP4 o MOV`);
  }
  const f = isImage ? await toJpeg(file) : file;
  let url;
  if (blobEnabled) {
    const { upload } = await import('@vercel/blob/client');
    const r = await upload(`media/${f.name}`, f, { access: 'public', handleUploadUrl: '/api/upload' });
    url = r.url;
  } else {
    const fd = new FormData();
    fd.append('file', f);
    const r = await fetch('/api/upload-local', { method: 'POST', body: fd });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Error al subir');
    url = j.url;
  }
  return { url, type: isVideo ? 'video' : 'image', name: f.name };
}
