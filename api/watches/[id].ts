import type { VercelRequest, VercelResponse } from '@vercel/node';

const WATCHES_KEY = 'price_watches';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'DELETE') return res.status(405).json({ error: '仅支持 DELETE' });

  const id = req.query.id as string;
  if (!id) return res.status(400).json({ error: '缺少 id' });

  try {
    const { kv } = await import('@vercel/kv');
    const watches = (await kv.get<any[]>(WATCHES_KEY)) || [];
    await kv.set(
      WATCHES_KEY,
      watches.filter((w) => w.id !== id)
    );
    return res.json({ success: true });
  } catch {
    return res.json({ success: true });
  }
}
