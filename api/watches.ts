import type { VercelRequest, VercelResponse } from '@vercel/node';

// Vercel KV 存储键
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

async function getWatches(): Promise<WatchItem[]> {
  // 动态导入 @vercel/kv，仅在 Vercel 环境生效
  try {
    const { kv } = await import('@vercel/kv');
    const data = await kv.get<WatchItem[]>(WATCHES_KEY);
    return data || [];
  } catch {
    return [];
  }
}

async function saveWatches(watches: WatchItem[]) {
  try {
    const { kv } = await import('@vercel/kv');
    await kv.set(WATCHES_KEY, watches);
  } catch { /* 非 Vercel 环境降级 */ }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // GET - 获取关注列表
  if (req.method === 'GET') {
    const watches = await getWatches();
    return res.json(watches);
  }

  // POST - 添加关注
  if (req.method === 'POST') {
    const { platform, productId, url, targetPrice } = req.body || {};
    if (!platform || !productId || !url || !targetPrice) {
      return res.status(400).json({ error: '缺少必要参数' });
    }

    const watches = await getWatches();
    // 去重
    const exist = watches.find(
      (w) => w.platform === platform && w.productId === productId
    );
    if (exist) {
      exist.targetPrice = targetPrice;
      exist.url = url;
      await saveWatches(watches);
      return res.json(exist);
    }

    const item: WatchItem = {
      platform,
      productId,
      url,
      targetPrice,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
    };
    watches.push(item);
    await saveWatches(watches);
    return res.json(item);
  }

  // DELETE - 删除关注
  if (req.method === 'DELETE') {
    const id = req.query.id as string;
    if (!id) return res.status(400).json({ error: '缺少 id' });
    const watches = await getWatches();
    const filtered = watches.filter((w) => w.id !== id);
    await saveWatches(filtered);
    return res.json({ success: true });
  }

  return res.status(405).json({ error: '不支持的方法' });
}
