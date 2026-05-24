import type { VercelRequest, VercelResponse } from '@vercel/node';

const WATCHES_KEY = 'price_watches';

interface WatchItem {
  id: string;
  platform: string;
  productId: string;
  url: string;
  targetPrice: number;
  createdAt: string;
  lastPrice?: number;
  lastCheckAt?: string;
}

async function getStore() {
  try {
    const { kv } = await import('@vercel/kv');
    return kv;
  } catch {
    return null;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: '仅支持 POST' });

  const kv = await getStore();
  if (!kv) {
    return res.json({ checkedAt: new Date().toISOString(), results: [], error: 'KV 未配置' });
  }

  const watches = (await kv.get<WatchItem[]>(WATCHES_KEY)) || [];
  const results: { id: string; dropped: boolean; currentPrice: number }[] = [];

  for (const watch of watches) {
    try {
      const searchUrl = `https://tool.manmanbuy.com/history.aspx?url=${encodeURIComponent(watch.url)}`;
      const resp = await fetch(searchUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const html = await resp.text();
      let currentPrice = 0;

      // 提取价格数据
      const match =
        html.match(/data\s*[:=]\s*(\[.*?\])/s) ||
        html.match(/"list"\s*:\s*(\[.*?\])/s) ||
        html.match(/"data"\s*:\s*(\[.*?\])/s);

      if (match) {
        try {
          const arr = JSON.parse(match[1]);
          if (arr.length > 0) {
            const last = arr[arr.length - 1];
            currentPrice = parseFloat(last.price || last.y || last.value || '0');
          }
        } catch { /* skip */ }
      }

      if (currentPrice > 0) {
        watch.lastPrice = currentPrice;
        watch.lastCheckAt = new Date().toISOString();
        results.push({ id: watch.id, dropped: currentPrice <= watch.targetPrice, currentPrice });
      } else {
        results.push({ id: watch.id, dropped: false, currentPrice: watch.lastPrice || 0 });
      }
    } catch {
      results.push({ id: watch.id, dropped: false, currentPrice: watch.lastPrice || 0 });
    }
  }

  await kv.set(WATCHES_KEY, watches);

  return res.json({ checkedAt: new Date().toISOString(), results });
}
