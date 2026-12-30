import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';

type DocData = Record<string, unknown>;

interface WhereClause {
  field: string;
  op: string;
  value: unknown;
}

class InMemoryDocSnapshot {
  constructor(
    public readonly id: string,
    private readonly raw: DocData | undefined,
  ) {}

  get exists(): boolean {
    return this.raw !== undefined;
  }

  data(): DocData | undefined {
    return this.raw ? structuredClone(this.raw) : undefined;
  }
}

class InMemoryQuerySnapshot {
  constructor(public readonly docs: InMemoryDocSnapshot[]) {}

  get empty(): boolean {
    return this.docs.length === 0;
  }

  get size(): number {
    return this.docs.length;
  }
}

class InMemoryDocRef {
  constructor(
    private readonly store: Map<string, Map<string, DocData>>,
    public readonly collectionName: string,
    public readonly id: string,
  ) {}

  async get(): Promise<InMemoryDocSnapshot> {
    const col = this.store.get(this.collectionName);
    return new InMemoryDocSnapshot(this.id, col?.get(this.id));
  }

  async set(data: DocData, options?: { merge?: boolean }): Promise<void> {
    let col = this.store.get(this.collectionName);
    if (!col) {
      col = new Map();
      this.store.set(this.collectionName, col);
    }
    if (options?.merge) {
      const prev = col.get(this.id) ?? {};
      col.set(this.id, structuredClone({ ...prev, ...data }));
    } else {
      col.set(this.id, structuredClone(data));
    }
  }

  async update(data: DocData): Promise<void> {
    const col = this.store.get(this.collectionName);
    const prev = col?.get(this.id);
    if (!prev) {
      throw new Error(`Document ${this.collectionName}/${this.id} not found`);
    }
    col!.set(this.id, structuredClone({ ...prev, ...data }));
  }
}

class InMemoryQuery {
  constructor(
    protected readonly store: Map<string, Map<string, DocData>>,
    protected readonly collectionName: string,
    protected readonly wheres: WhereClause[] = [],
    protected readonly limitCount?: number,
  ) {}

  where(field: string, op: string, value: unknown): InMemoryQuery {
    return new InMemoryQuery(
      this.store,
      this.collectionName,
      [...this.wheres, { field, op, value }],
      this.limitCount,
    );
  }

  limit(n: number): InMemoryQuery {
    return new InMemoryQuery(this.store, this.collectionName, this.wheres, n);
  }

  async get(): Promise<InMemoryQuerySnapshot> {
    const col = this.store.get(this.collectionName) ?? new Map<string, DocData>();
    const results: InMemoryDocSnapshot[] = [];
    for (const [id, docData] of col.entries()) {
      const matches = this.wheres.every((clause) => {
        if (clause.op === '==') {
          return docData[clause.field] === clause.value;
        }
        return false;
      });
      if (matches) {
        results.push(new InMemoryDocSnapshot(id, docData));
      }
      if (this.limitCount !== undefined && results.length >= this.limitCount) {
        break;
      }
    }
    return new InMemoryQuerySnapshot(results);
  }
}

class InMemoryCollectionRef extends InMemoryQuery {
  doc(id?: string): InMemoryDocRef {
    return new InMemoryDocRef(this.store, this.collectionName, id ?? crypto.randomUUID());
  }
}

export function createInMemoryFirestore(): Firestore {
  const store = new Map<string, Map<string, DocData>>();

  const db = {
    collection(name: string) {
      return new InMemoryCollectionRef(store, name);
    },
    batch() {
      const ops: Array<() => Promise<void>> = [];
      return {
        set(ref: InMemoryDocRef, data: DocData, options?: { merge?: boolean }) {
          ops.push(() => ref.set(data, options));
        },
        update(ref: InMemoryDocRef, data: DocData) {
          ops.push(() => ref.update(data));
        },
        async commit() {
          for (const op of ops) {
            await op();
          }
        },
      };
    },
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      // Snapshot-isolated in-memory transaction with write buffering + read-before-write check
      const workingStore = new Map<string, Map<string, DocData>>();
      for (const [colName, colMap] of store.entries()) {
        const clonedCol = new Map<string, DocData>();
        for (const [docId, docData] of colMap.entries()) {
          clonedCol.set(docId, structuredClone(docData));
        }
        workingStore.set(colName, clonedCol);
      }

      let hasWritten = false;
      const tx = {
        async get(target: InMemoryDocRef | InMemoryQuery) {
          if (hasWritten) {
            throw new Error('Firestore transactions require all reads to be executed before all writes.');
          }
          if (target instanceof InMemoryDocRef) {
            const col = workingStore.get(target.collectionName);
            return new InMemoryDocSnapshot(target.id, col?.get(target.id));
          }
          // Query inside workingStore
          const q = target as unknown as {
            collectionName: string;
            wheres: WhereClause[];
            limitCount?: number;
          };
          return new InMemoryQuery(workingStore, q.collectionName, q.wheres, q.limitCount).get();
        },
        set(ref: InMemoryDocRef, data: DocData, options?: { merge?: boolean }) {
          hasWritten = true;
          let col = workingStore.get(ref.collectionName);
          if (!col) {
            col = new Map();
            workingStore.set(ref.collectionName, col);
          }
          if (options?.merge) {
            const prev = col.get(ref.id) ?? {};
            col.set(ref.id, structuredClone({ ...prev, ...data }));
          } else {
            col.set(ref.id, structuredClone(data));
          }
        },
        update(ref: InMemoryDocRef, data: DocData) {
          hasWritten = true;
          const col = workingStore.get(ref.collectionName);
          const prev = col?.get(ref.id);
          if (!prev) {
            throw new Error(`Document ${ref.collectionName}/${ref.id} not found`);
          }
          col!.set(ref.id, structuredClone({ ...prev, ...data }));
        },
      };

      const result = await fn(tx);
      // Commit workingStore back to store atomically only if fn succeeded
      store.clear();
      for (const [colName, colMap] of workingStore.entries()) {
        store.set(colName, colMap);
      }
      return result;
    },
  };

  return db as unknown as Firestore;
}
