import { type ProductInfo, type PriceHistory } from '../shared/types';

// 开发环境走 Vite proxy，生产环境同源
export async function fetchPriceHistory(
  productInfo: ProductInfo,
  signal?: AbortSignal
): Promise<PriceHistory> {
  const res = await fetch('/api/price-history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      platform: productInfo.platform,
      productId: productInfo.productId,
      url: productInfo.url,
    }),
    signal,
  });

  if (!res.ok) {
    throw new Error(`服务器返回错误: ${res.status}`);
  }

  return res.json();
}
