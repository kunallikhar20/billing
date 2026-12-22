import { initializeApp, getApps } from 'firebase/app';
import { 
  getFirestore, 
  enableIndexedDbPersistence,
  doc, 
  setDoc, 
  updateDoc,
  getDocFromServer,
  getDocs,
  writeBatch,
  onSnapshot, 
  collection, 
  query, 
  orderBy 
} from 'firebase/firestore';

import firebaseConfig from './firebase-applet-config.json';
import { Transaction, MonthlySaleRecord, MenuItem, DailyStats, OrderItem } from './types';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = (firebaseConfig as any).firestoreDatabaseId 
  ? getFirestore(app, (firebaseConfig as any).firestoreDatabaseId)
  : getFirestore(app);

// Enable offline IndexedDB persistence for Firestore
if (typeof window !== 'undefined') {
  try {
    enableIndexedDbPersistence(db).catch((err) => {
      // Multiple tabs or unsupported browser fall back to memory/local storage
      console.warn("Firestore offline persistence notice:", err?.code || err?.message);
    });
  } catch (e) {}
}

// ---- FIRESTORE ERROR HANDLING & CONNECTION VALIDATION ----

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null, shouldThrow = false) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  if (shouldThrow) {
    throw new Error(JSON.stringify(errInfo));
  }
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

// ---- FIRESTORE REALTIME SYNC SERVICES ----

const STATE_DOC = doc(db, 'restaurant_system', 'live_state');
const MENU_DOC = doc(db, 'restaurant_system', 'menu_catalog');

export const FINANCE_PURGE_VERSION = 1;
export const LOCAL_FINANCE_PURGE_KEY = 'rsb_finance_purge_v1';

// Helper to delete all documents in a Firestore collection in batches
async function deleteCollectionDocs(collectionName: string) {
  try {
    const snap = await getDocs(collection(db, collectionName));
    if (snap.empty) return;
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, collectionName);
  }
}

// Wipe all localStorage finance keys (keeps menu, logo, printer, language, dark mode intact)
export function clearLocalFinanceStorage(resetBillNo = true) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('rsb_stats', JSON.stringify({ totalRevenue: 0, totalBills: 0 }));
    localStorage.setItem('rsb_history', JSON.stringify([]));
    localStorage.setItem('rsb_monthlySales', JSON.stringify({}));
    localStorage.removeItem('rsb_cleared_backup');
    if (resetBillNo) {
      localStorage.setItem('rsb_billNo', '1');
    }
  } catch (e) {}
}

// One-time cleanup of all pre-saved finance data from Firestore & LocalStorage
export async function ensurePreSavedFinancePurged(): Promise<boolean> {
  // Always ensure local browser storage has executed the v1 purge
  if (typeof window !== 'undefined') {
    try {
      if (localStorage.getItem(LOCAL_FINANCE_PURGE_KEY) !== 'done') {
        clearLocalFinanceStorage(true);
        localStorage.setItem(LOCAL_FINANCE_PURGE_KEY, 'done');
      }
    } catch (e) {}
  }

  try {
    const snap = await getDocFromServer(STATE_DOC);
    const existingData = snap.exists() ? snap.data() : null;

    if (existingData && existingData.financePurgeVersion === FINANCE_PURGE_VERSION) {
      return false; // Already purged in cloud
    }

    // Purge pre-saved transactions and monthly sales from Firestore
    await deleteCollectionDocs('transactions');
    await deleteCollectionDocs('monthly_sales');

    await setDoc(STATE_DOC, {
      dailyStats: { totalRevenue: 0, totalBills: 0 },
      billNo: 1,
      financePurgeVersion: FINANCE_PURGE_VERSION,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    clearLocalFinanceStorage(true);
    try { localStorage.setItem(LOCAL_FINANCE_PURGE_KEY, 'done'); } catch (e) {}

    return true;
  } catch (err) {
    // Offline fallback: will retry next time online since financePurgeVersion isn't set in cloud yet
    console.warn("Pre-saved finance cloud purge deferred (offline or pending):", err);
    return false;
  }
}

// Complete wipe of ALL finance data (daily stats, transactions, monthly archives, backup, bill #1)
export async function wipeAllFinanceDataCloud(): Promise<void> {
  clearLocalFinanceStorage(true);
  try { localStorage.setItem('rsb_orders', JSON.stringify({})); } catch (e) {}

  try {
    await deleteCollectionDocs('transactions');
    await deleteCollectionDocs('monthly_sales');
    await setDoc(STATE_DOC, {
      dailyStats: { totalRevenue: 0, totalBills: 0 },
      orders: {},
      billNo: 1,
      financePurgeVersion: FINANCE_PURGE_VERSION,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'restaurant_system/live_state');
  }
}

// 1. Live Orders & Daily Stats Sync
export const subscribeLiveState = (
  onData: (data: { orders: Record<string, OrderItem[]>; dailyStats: DailyStats; billNo: number }) => void
) => {
  // First load instantly from local storage cache
  try {
    const ordersStr = localStorage.getItem('rsb_orders');
    const statsStr = localStorage.getItem('rsb_stats');
    const billStr = localStorage.getItem('rsb_billNo');
    if (ordersStr || statsStr || billStr) {
      onData({
        orders: ordersStr ? JSON.parse(ordersStr) : {},
        dailyStats: statsStr ? JSON.parse(statsStr) : { totalRevenue: 0, totalBills: 0 },
        billNo: billStr ? (parseInt(billStr) || 1) : 1
      });
    }
  } catch (e) {}

  return onSnapshot(STATE_DOC, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.data();
      const orders = data.orders || {};
      const dailyStats = {
        totalRevenue: Number(data.dailyStats?.totalRevenue || 0),
        totalBills: Number(data.dailyStats?.totalBills || 0)
      };
      const billNo = Number(data.billNo || 1);

      // Mirror to local storage
      try {
        localStorage.setItem('rsb_orders', JSON.stringify(orders));
        localStorage.setItem('rsb_stats', JSON.stringify(dailyStats));
        localStorage.setItem('rsb_billNo', billNo.toString());
      } catch (e) {}

      onData({ orders, dailyStats, billNo });
    }
  }, (err) => {
    handleFirestoreError(err, OperationType.GET, 'restaurant_system/live_state');
  });
};

export const updateLiveState = async (
  orders: Record<string, OrderItem[]>,
  dailyStats: DailyStats,
  billNo: number
) => {
  // Save instantly to local storage
  try {
    localStorage.setItem('rsb_orders', JSON.stringify(orders));
    localStorage.setItem('rsb_stats', JSON.stringify(dailyStats));
    localStorage.setItem('rsb_billNo', billNo.toString());
  } catch (e) {}

  try {
    await setDoc(STATE_DOC, {
      orders,
      dailyStats,
      billNo,
      financePurgeVersion: FINANCE_PURGE_VERSION,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'restaurant_system/live_state');
  }
};

// 2. Realtime Transactions Sync
export const subscribeTransactions = (onData: (txs: Transaction[]) => void) => {
  try {
    const saved = localStorage.getItem('rsb_history');
    if (saved) onData(JSON.parse(saved));
  } catch (e) {}

  const q = query(collection(db, 'transactions'), orderBy('id', 'asc'));
  return onSnapshot(q, (snapshot) => {
    const list: Transaction[] = [];
    snapshot.forEach((docSnap) => {
      list.push(docSnap.data() as Transaction);
    });
    // Always sync both non-empty and empty server snapshots so clears/purges propagate
    if (!snapshot.metadata.fromCache || list.length > 0) {
      try { localStorage.setItem('rsb_history', JSON.stringify(list)); } catch (e) {}
      onData(list);
    }
  }, (err) => {
    handleFirestoreError(err, OperationType.GET, 'transactions');
  });
};

export const addTransactionToCloud = async (tx: Transaction) => {
  // Immediately persist to local storage history
  try {
    const saved = localStorage.getItem('rsb_history');
    const list: Transaction[] = saved ? JSON.parse(saved) : [];
    if (!list.some(t => t.id === tx.id && t.date === tx.date)) {
      list.push(tx);
      localStorage.setItem('rsb_history', JSON.stringify(list));
    }
  } catch (e) {}

  try {
    const timestampPart = new Date(tx.date).getTime() || Date.now();
    const docRef = doc(db, 'transactions', `tx_${tx.id}_${timestampPart}`);
    await setDoc(docRef, tx);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'transactions');
  }
};

export const clearTransactionsCloud = async () => {
  try {
    localStorage.setItem('rsb_stats', JSON.stringify({ totalRevenue: 0, totalBills: 0 }));
    localStorage.setItem('rsb_orders', JSON.stringify({}));
    localStorage.setItem('rsb_history', JSON.stringify([]));
  } catch (e) {}

  try {
    await deleteCollectionDocs('transactions');
    try {
      await updateDoc(STATE_DOC, {
        dailyStats: { totalRevenue: 0, totalBills: 0 },
        orders: {},
        financePurgeVersion: FINANCE_PURGE_VERSION,
        updatedAt: new Date().toISOString()
      });
    } catch {
      await setDoc(STATE_DOC, {
        dailyStats: { totalRevenue: 0, totalBills: 0 },
        orders: {},
        billNo: 1,
        financePurgeVersion: FINANCE_PURGE_VERSION,
        updatedAt: new Date().toISOString()
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'restaurant_system/live_state');
  }
};

// 3. Realtime Monthly Sales Sync
export const subscribeMonthlySales = (onData: (monthlyMap: Record<string, MonthlySaleRecord>) => void) => {
  try {
    const saved = localStorage.getItem('rsb_monthlySales');
    if (saved) onData(JSON.parse(saved));
  } catch (e) {}

  const colRef = collection(db, 'monthly_sales');
  return onSnapshot(colRef, (snapshot) => {
    const map: Record<string, MonthlySaleRecord> = {};
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as MonthlySaleRecord;
      if (data.monthKey) {
        map[data.monthKey] = data;
      }
    });
    if (!snapshot.metadata.fromCache || Object.keys(map).length > 0) {
      try { localStorage.setItem('rsb_monthlySales', JSON.stringify(map)); } catch (e) {}
      onData(map);
    }
  }, (err) => {
    handleFirestoreError(err, OperationType.GET, 'monthly_sales');
  });
};

export const saveMonthlySaleToCloud = async (record: MonthlySaleRecord) => {
  try {
    const saved = localStorage.getItem('rsb_monthlySales');
    const map = saved ? JSON.parse(saved) : {};
    map[record.monthKey] = record;
    localStorage.setItem('rsb_monthlySales', JSON.stringify(map));
  } catch (e) {}

  try {
    const docRef = doc(db, 'monthly_sales', record.monthKey);
    await setDoc(docRef, {
      ...record,
      lastUpdated: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `monthly_sales/${record.monthKey}`);
  }
};

// 4. Menu Catalog Sync
export const subscribeMenuCatalog = (onData: (items: MenuItem[]) => void) => {
  try {
    const saved = localStorage.getItem('rsb_menu');
    if (saved) onData(JSON.parse(saved));
  } catch (e) {}

  return onSnapshot(MENU_DOC, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.data();
      if (data.items && Array.isArray(data.items)) {
        try { localStorage.setItem('rsb_menu', JSON.stringify(data.items)); } catch (e) {}
        onData(data.items);
      }
    }
  }, (err) => {
    handleFirestoreError(err, OperationType.GET, 'restaurant_system/menu_catalog');
  });
};

export const saveMenuCatalogToCloud = async (items: MenuItem[]) => {
  try {
    localStorage.setItem('rsb_menu', JSON.stringify(items));
  } catch (e) {}

  try {
    await setDoc(MENU_DOC, {
      items,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'restaurant_system/menu_catalog');
  }
};
