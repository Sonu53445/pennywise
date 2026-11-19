import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Transaction } from '../types/models';

interface PennyWiseDB extends DBSchema {
  transactions: {
    key: string;
    value: Transaction;
    indexes: { 'by-date': string; 'by-type': string };
  };
  sync_queue: {
    key: string;
    value: {
      id: string;
      action: 'create' | 'update' | 'delete';
      entity: 'transaction' | 'budget' | 'savings_goal';
      payload: unknown;
      timestamp: number;
    };
  };
  app_cache: {
    key: string;
    value: {
      data: unknown;
      updatedAt: number;
    };
  };
}

const DB_NAME = 'pennywise-student-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PennyWiseDB>> | null = null;

export function getDatabase(): Promise<IDBPDatabase<PennyWiseDB>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only accessible in browser'));
  }

  if (!dbPromise) {
    dbPromise = openDB<PennyWiseDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('transactions')) {
          const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
          txStore.createIndex('by-date', 'date');
          txStore.createIndex('by-type', 'type');
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('app_cache')) {
          db.createObjectStore('app_cache', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveOfflineDraft(transaction: Transaction): Promise<void> {
  const db = await getDatabase();
  const txRecord = { ...transaction, is_offline_draft: true };
  await db.put('transactions', txRecord);
  
  // Add to synchronization queue
  await db.put('sync_queue', {
    id: transaction.id,
    action: 'create',
    entity: 'transaction',
    payload: txRecord,
    timestamp: Date.now(),
  });
}

export async function getPendingSyncCount(): Promise<number> {
  try {
    const db = await getDatabase();
    return await db.count('sync_queue');
  } catch {
    return 0;
  }
}

export async function getSyncQueueItems() {
  try {
    const db = await getDatabase();
    return await db.getAll('sync_queue');
  } catch {
    return [];
  }
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  try {
    const db = await getDatabase();
    await db.delete('sync_queue', id);
  } catch (err) {
    console.error('Failed to remove sync queue item', err);
  }
}

export async function getAllOfflineTransactions(): Promise<Transaction[]> {
  try {
    const db = await getDatabase();
    return await db.getAll('transactions');
  } catch {
    return [];
  }
}
