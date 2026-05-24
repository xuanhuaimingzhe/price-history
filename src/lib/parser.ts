import { type Platform, type ProductInfo } from '../shared/types';

export function parseProductUrl(url: string): ProductInfo | null {
  try {
    const u = new URL(url);

    // 淘宝
    if (u.hostname.includes('taobao.com')) {
      const id = u.searchParams.get('id');
      if (id) return { platform: 'taobao', productId: id, url };
    }

    // 天猫
    if (u.hostname.includes('tmall.com')) {
      const id = u.searchParams.get('id') || u.searchParams.get('itemId');
      if (!id) {
        const match = u.pathname.match(/item\/(\d+)/);
        if (match) return { platform: 'tmall', productId: match[1], url };
      }
      if (id) return { platform: 'tmall', productId: id, url };
    }

    // 京东
    if (u.hostname.includes('jd.com')) {
      const sku = u.searchParams.get('skuId');
      if (sku) return { platform: 'jd', productId: sku, url };
      const match = u.pathname.match(/(\d+)\.html/);
      if (match) return { platform: 'jd', productId: match[1], url };
    }

    // 拼多多
    if (u.hostname.includes('pinduoduo.com') || u.hostname.includes('yangkeduo.com')) {
      const match = u.pathname.match(/goods[\/_](\d+)/);
      if (match) return { platform: 'pinduoduo', productId: match[1], url };
      const gid = u.searchParams.get('goods_id');
      if (gid) return { platform: 'pinduoduo', productId: gid, url };
    }

    return null;
  } catch {
    return null;
  }
}

export function getCurrentPageProduct(): ProductInfo | null {
  return parseProductUrl(window.location.href);
}

const manmanbuyPlatformMap: Record<Platform, string> = {
  taobao: 'taobao',
  tmall: 'tmall',
  jd: 'jd',
  pinduoduo: 'pdd',
};

export function buildManmanbuyUrl(info: ProductInfo): string {
  const mp = manmanbuyPlatformMap[info.platform];
  return `https://tool.manmanbuy.com/history.aspx?url=${encodeURIComponent(info.url)}&${mp}=${info.productId}`;
}
