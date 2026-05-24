export type Platform = 'taobao' | 'tmall' | 'jd' | 'pinduoduo';

export interface ProductInfo {
  platform: Platform;
  productId: string;
  title?: string;
  currentPrice?: number;
  url: string;
}

export interface PricePoint {
  date: string;
  price: number;
}

export interface PriceHistory {
  productInfo: ProductInfo;
  history: PricePoint[];
  lowestPrice: number;
  highestPrice: number;
  currentPrice: number;
  lowestDate: string;
  highestDate: string;
}
