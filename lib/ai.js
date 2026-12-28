// Genera el texto de cada red con la API de Anthropic.

export const SYSTEM_PROMPT = `You are the community manager of WavingTools (wavingtools.app): professional audio-engineering calculators and "stations" for rehearsal rooms, home studios and mixing rooms (room modes, RT60, SBIR, cable gauge, BPM/ms/Hz, wavelength, signal chain, time/phase).
Audience: musicians, producers and audio engineers in the US and Europe. Posts are in English unless the brief explicitly asks for another language.
Tone: confident, concrete, helpful, never hype, no clickbait, no emoji spam (at most 1-2 tasteful emojis). Teach one useful thing per post. Never invent numbers or features: only use what the brief gives you.
Return ONLY a JSON object with this exact shape and nothing else:
{"instagram":"<caption: hook first line, 2-4 short lines of value, call to action mentioning the link in bio or wavingtools.app, then 8-12 relevant hashtags on a new line>","tiktok":"<caption under 150 characters before hashtags, hook-driven, plus 3-5 hashtags>","notes":"<one short sentence in Spanish with anything the human should double-check>"}`;

export function parseJsonLoose(text) {
  const clean = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('La respuesta de Claude no trae JSON');
  const obj = JSON.parse(clean.slice(start, end + 1));
  return {
    instagram: String(obj.instagram || ''),
    tiktok: String(obj.tiktok || ''),
    notes: String(obj.notes || ''),
  };
}

export function buildUserContent({ brief, media }) {
  const content = [];
  const images = (media || []).filter((m) => m.type === 'image').slice(0, 4);
  for (const img of images) {
    content.push({ type: 'image', source: { type: 'url', url: img.url } });
  }
  const videos = (media || []).filter((m) => m.type === 'video').length;
  const lines = [
    `Brief from the owner: ${brief || '(no description)'}`,
    `Media attached: ${images.length} image(s) shown above, ${videos} video(s) (not visible to you).`,
    'Write the captions now.',
  ];
  content.push({ type: 'text', text: lines.join('\n') });
  return content;
}

export async function generateCopy({ brief, media }) {
  if (process.env.MOCK_AI === '1') {
    return {
      instagram: `[demo] ${brief}\n\nTry it free at wavingtools.app\n\n#audio #mixing #studio #acoustics #homestudio #producer #soundengineer #music`,
      tiktok: `[demo] ${brief} #audio #mixing #studio`,
      notes: 'Texto de prueba (modo demo).',
    };
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('Falta ANTHROPIC_API_KEY en las variables de entorno.');
  }
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic();
  const res = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    max_tokens: 1200,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: buildUserContent({ brief, media }) }],
  });
  const text = (res.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  return parseJsonLoose(text);
}
