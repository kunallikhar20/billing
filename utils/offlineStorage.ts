// Offline Storage & Cache Memory Engine
// Ensures all restaurant data is mirrored in browser LocalStorage & assets cached in Cache Storage

export interface StorageStatus {
  ordersCount: number;
  menuItemsCount: number;
  historyCount: number;
  monthlySalesCount: number;
  dailyRevenue: number;
  billNo: number;
  localStorageKb: number;
  cacheMemoryReady: boolean;
  isOnline: boolean;
  quotaUsedMb?: number;
  quotaTotalMb?: number;
}

/**
 * Calculates current LocalStorage usage and count of stored business records
 */
export async function getOfflineStorageStatus(): Promise<StorageStatus> {
  let localStorageBytes = 0;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('rsb_')) {
          const val = localStorage.getItem(key) || '';
          localStorageBytes += (key.length + val.length) * 2;
        }
      }
    } catch (e) {}
  }

  let ordersCount = 0;
  let menuItemsCount = 0;
  let historyCount = 0;
  let monthlySalesCount = 0;
  let dailyRevenue = 0;
  let billNo = 1;

  try {
    const orders = JSON.parse(localStorage.getItem('rsb_orders') || '{}');
    ordersCount = Object.keys(orders).length;
  } catch (e) {}

  try {
    const menu = JSON.parse(localStorage.getItem('rsb_menu') || '[]');
    menuItemsCount = Array.isArray(menu) ? menu.length : 0;
  } catch (e) {}

  try {
    const history = JSON.parse(localStorage.getItem('rsb_history') || '[]');
    historyCount = Array.isArray(history) ? history.length : 0;
  } catch (e) {}

  try {
    const monthly = JSON.parse(localStorage.getItem('rsb_monthlySales') || '{}');
    monthlySalesCount = Object.keys(monthly).length;
  } catch (e) {}

  try {
    const stats = JSON.parse(localStorage.getItem('rsb_stats') || '{}');
    dailyRevenue = Number(stats.totalRevenue || 0);
  } catch (e) {}

  try {
    billNo = parseInt(localStorage.getItem('rsb_billNo') || '1') || 1;
  } catch (e) {}

  let cacheMemoryReady = false;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await caches.keys();
      cacheMemoryReady = keys.some(k => k.includes('rsb-pos'));
    } catch (e) {}
  }

  let quotaUsedMb: number | undefined;
  let quotaTotalMb: number | undefined;

  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      if (estimate.usage !== undefined) {
        quotaUsedMb = Math.round((estimate.usage / (1024 * 1024)) * 10) / 10;
      }
      if (estimate.quota !== undefined) {
        quotaTotalMb = Math.round((estimate.quota / (1024 * 1024)) * 10) / 10;
      }
    } catch (e) {}
  }

  return {
    ordersCount,
    menuItemsCount,
    historyCount,
    monthlySalesCount,
    dailyRevenue,
    billNo,
    localStorageKb: Math.round((localStorageBytes / 1024) * 10) / 10,
    cacheMemoryReady,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    quotaUsedMb,
    quotaTotalMb,
  };
}

/**
 * Pre-cache all essential application assets in Cache Memory for 100% offline access
 */
export async function precacheAppOffline(): Promise<{ success: boolean; message: string }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { success: false, message: 'Cache Storage API is not supported in this browser' };
  }

  const CACHE_NAME = 'rsb-pos-cache-v5';
  const urlsToCache = [
    '/',
    '/index.html',
    '/manifest.json',
    '/index.css',
    'https://cdn.tailwindcss.com',
    'https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&family=Playfair+Display:ital,wght@0,900;1,900&family=Montserrat:wght@300;400;700;900&family=Noto+Sans+Devanagari:wght@400;700;900&display=swap'
  ];

  try {
    const cache = await caches.open(CACHE_NAME);
    let cachedCount = 0;
    for (const url of urlsToCache) {
      try {
        await cache.add(url);
        cachedCount++;
      } catch (err) {
        // Continue caching remaining assets
      }
    }

    return {
      success: true,
      message: `Successfully pre-cached ${cachedCount} core application files into offline Cache Memory!`
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Cache error: ${err?.message || 'Could not write to Cache Storage'}`
    };
  }
}
