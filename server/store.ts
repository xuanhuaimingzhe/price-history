import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(__dirname, '../data');
const WATCHES_FILE = resolve(DATA_DIR, 'watches.json');

export interface WatchItem {
  id: string;
  platform: string;
  productId: string;
  url: string;
  targetPrice: number;
  createdAt: string;
  lastPrice?: number;
  lastCheckAt?: string;
  pushSubscription?: PushSubscriptionJSON;
}

function ensureDataDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

export function readWatches(): WatchItem[] {
  ensureDataDir();
  try {
    const raw = readFileSync(WATCHES_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function writeWatches(watches: WatchItem[]) {
  ensureDataDir();
  writeFileSync(WATCHES_FILE, JSON.stringify(watches, null, 2), 'utf-8');
}

export function addWatch(item: Omit<WatchItem, 'id' | 'createdAt'>): WatchItem {
  const watches = readWatches();
  // 去重
  const exist = watches.find(
    (w) => w.platform === item.platform && w.productId === item.productId
  );
  if (exist) {
    exist.targetPrice = item.targetPrice;
    exist.url = item.url;
    if (item.pushSubscription) exist.pushSubscription = item.pushSubscription;
    writeWatches(watches);
    return exist;
  }

  const newItem: WatchItem = {
    ...item,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    createdAt: new Date().toISOString(),
  };
  watches.push(newItem);
  writeWatches(watches);
  return newItem;
}

export function removeWatch(id: string) {
  const watches = readWatches().filter((w) => w.id !== id);
  writeWatches(watches);
}

export function getWatches(): WatchItem[] {
  return readWatches();
}
