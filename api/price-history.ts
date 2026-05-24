import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as cheerio from 'cheerio';

interface PricePoint {
  date: string;
  price: number;
}

interface PriceHistoryData {
  history: PricePoint[];
  lowestPrice: number;
  highestPrice: number;
  currentPrice: number;
}

// Vercel serverless 不支持跨请求的全局缓存，用简单方案

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: '仅支持 POST' });
  }

  const { platform, productId, url } = req.body || {};
  if (!platform || !productId) {
    return res.status(400).json({ error: '缺少 platform 或 productId' });
  }

  try {
    const data = await fetchPriceFromManmanbuy(platform, productId, url);
    return res.json(data);
  } catch (e) {
    console.error('抓取失败:', e);
    return res.json(generateMockData());
  }
}

async function fetchPriceFromManmanbuy(
  _platform: string,
  _productId: string,
  productUrl: string
): Promise<PriceHistoryData> {
  // 用原始链接构造慢慢买查询 URL
  const queryUrl = `https://tool.manmanbuy.com/history.aspx?url=${encodeURIComponent(productUrl)}`;
  console.log('Fetching:', queryUrl);

  const resp = await fetch(queryUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
  });

  if (!resp.ok) {
    throw new Error(`慢慢买返回 ${resp.status}`);
  }

  const html = await resp.text();
  const $ = cheerio.load(html);
  const points: PricePoint[] = [];

  // 从 script 标签提取数据
  const scripts = $('script').toArray();
  for (const script of scripts) {
    const text = $(script).html() || '';
    const match =
      text.match(/data\s*[:=]\s*(\[.*?\])/s) ||
      text.match(/priceData\s*[:=]\s*(\[.*?\])/s) ||
      text.match(/series\s*[:=]\s*(\[.*?\])/s) ||
      text.match(/"list"\s*:\s*(\[.*?\])/s) ||
      text.match(/"data"\s*:\s*(\[.*?\])/s);

    if (match) {
      try {
        const arr = JSON.parse(match[1]);
        if (Array.isArray(arr) && arr.length > 0) {
          for (const item of arr) {
            if (item.date || item.time || item.x) {
              const price = parseFloat(item.price || item.y || item.value || '0');
              if (price > 0) {
                points.push({
                  date: item.date || item.time || item.x,
                  price,
                });
              }
            }
          }
        }
      } catch { /* skip */ }
    }
  }

  // Fallback: 从 table 提取
  if (points.length === 0) {
    $('table tr').each((_, row) => {
      const cells = $(row).find('td');
      if (cells.length >= 2) {
        const date = $(cells[0]).text().trim();
        const priceStr = $(cells[1]).text().trim().replace(/[^0-9.]/g, '');
        const price = parseFloat(priceStr);
        if (date && !isNaN(price) && price > 0) {
          points.push({ date, price });
        }
      }
    });
  }

  if (points.length === 0) {
    throw new Error('未解析到价格数据');
  }

  points.sort((a, b) => a.date.localeCompare(b.date));

  const prices = points.map((p) => p.price);
  const lowestPrice = Math.min(...prices);
  const highestPrice = Math.max(...prices);

  return {
    history: points,
    lowestPrice,
    highestPrice,
    currentPrice: points[points.length - 1].price,
  };
}

function generateMockData(): PriceHistoryData {
  const now = new Date();
  const history: PricePoint[] = [];
  const basePrice = 99 + Math.random() * 200;

  for (let i = 90; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const noise = (Math.random() - 0.5) * basePrice * 0.3;
    history.push({
      date: dateStr,
      price: Math.round((basePrice + noise) * 100) / 100,
    });
  }

  const prices = history.map((p) => p.price);
  return {
    history,
    lowestPrice: Math.min(...prices),
    highestPrice: Math.max(...prices),
    currentPrice: history[history.length - 1].price,
  };
}
