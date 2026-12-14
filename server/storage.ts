import fs from 'node:fs';
import path from 'node:path';
import type { ProductivityStore } from '../src/types/productivity';
import { generateDemoStore, validateImportedStore } from '../src/utils/storageAndSeed';

export interface ServerStoreRecord {
  store: ProductivityStore;
  revision: number;
  updatedAt: number;
  isInitialSeed: boolean;
}

export type SaveStoreResult =
  | { ok: true; record: ServerStoreRecord }
  | { ok: false; conflict: true; record: ServerStoreRecord };

export class StoreManager {
  private readonly storePath: string;
  private readonly backupPath: string;
  private readonly tempPath: string;
  private state: ServerStoreRecord;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'gittask-store.json');
    this.backupPath = path.join(dataDir, 'gittask-store.bak.json');
    this.tempPath = path.join(dataDir, 'gittask-store.json.tmp');
    this.state = this.loadInitialState();
  }

  private tryReadRecord(filePath: string): { record: ServerStoreRecord; needsMigrationWrite: boolean } | null {
    try {
      if (!fs.existsSync(filePath)) return null;
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ServerStoreRecord>;
      const rawStore = (parsed.store ?? parsed) as Partial<ProductivityStore> | undefined;
      const hadSeededTracker = Boolean(rawStore && rawStore.trackedHabitsSeeded === true);
      const hadSeededQuickLinks = Boolean(rawStore && rawStore.quickLinksSeeded === true);
      const validatedStore = validateImportedStore(rawStore);
      if (!validatedStore) return null;

      return {
        record: {
          store: validatedStore,
          revision: typeof parsed.revision === 'number' && parsed.revision >= 0 ? parsed.revision : 1,
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
          isInitialSeed: Boolean(parsed.isInitialSeed),
        },
        needsMigrationWrite:
          (!hadSeededTracker && Boolean(validatedStore.trackedHabitsSeeded)) ||
          (!hadSeededQuickLinks && Boolean(validatedStore.quickLinksSeeded)),
      };
    } catch {
      return null;
    }
  }

  private loadInitialState(): ServerStoreRecord {
    const primary = this.tryReadRecord(this.storePath);
    if (primary) {
      if (primary.needsMigrationWrite) {
        this.writeSyncAtomic(primary.record);
      }
      return primary.record;
    }

    const backup = this.tryReadRecord(this.backupPath);
    if (backup) {
      this.writeSyncAtomic(backup.record);
      return backup.record;
    }

    const seeded: ServerStoreRecord = {
      store: generateDemoStore(),
      revision: 0,
      updatedAt: Date.now(),
      isInitialSeed: true,
    };
    this.writeSyncAtomic(seeded);
    return seeded;
  }

  private writeSyncAtomic(record: ServerStoreRecord): void {
    const payload = JSON.stringify(record, null, 2);
    fs.writeFileSync(this.tempPath, payload, 'utf8');
    if (fs.existsSync(this.storePath)) {
      try {
        fs.copyFileSync(this.storePath, this.backupPath);
      } catch {
        // Не прерываем сохранение при ошибке создания резервной копии
      }
    }
    fs.renameSync(this.tempPath, this.storePath);
  }

  private async writeAsyncAtomic(record: ServerStoreRecord): Promise<void> {
    const payload = JSON.stringify(record, null, 2);
    await fs.promises.writeFile(this.tempPath, payload, 'utf8');
    if (fs.existsSync(this.storePath)) {
      try {
        await fs.promises.copyFile(this.storePath, this.backupPath);
      } catch {
        // Не прерываем сохранение при ошибке создания резервной копии
      }
    }
    await fs.promises.rename(this.tempPath, this.storePath);
  }

  getState(): ServerStoreRecord {
    return this.state;
  }

  async save(
    nextStore: ProductivityStore,
    options: { baseRevision?: number; force?: boolean } = {}
  ): Promise<SaveStoreResult> {
    let result!: SaveStoreResult;

    const task = this.writeQueue.then(async () => {
      const { baseRevision, force = false } = options;
      if (
        !force &&
        typeof baseRevision === 'number' &&
        baseRevision !== this.state.revision
      ) {
        result = {
          ok: false,
          conflict: true,
          record: this.state,
        };
        return;
      }

      const nextRecord: ServerStoreRecord = {
        store: nextStore,
        revision: this.state.revision + 1,
        updatedAt: Date.now(),
        isInitialSeed: false,
      };
      await this.writeAsyncAtomic(nextRecord);
      this.state = nextRecord;
      result = {
        ok: true,
        record: nextRecord,
      };
    });

    this.writeQueue = task.catch(() => undefined);
    await task;
    return result;
  }
}
