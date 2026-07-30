/**
 * @module modelRegistry
 * @description Dynamic model registry backed by expo-sqlite. Manages GGUF/ONNX/SafeTensors
 * model metadata, download state, and device compatibility checks.
 */

import { Platform } from 'react-native';
import { openSqliteDb } from '../ai/sqliteBridge';

/** Supported model providers. */
export type ModelProvider = 'huggingface' | 'ollama' | 'custom';

/** Supported model file formats. */
export type ModelFormat = 'gguf' | 'safetensors' | 'onnx';

/** Capabilities a model may advertise (used by RAG context retrieval). */
export type ModelCapability =
  | 'text-generation'
  | 'code-generation'
  | 'json-generation'
  | 'instruct'
  | 'chat'
  | 'tool-use';

/** A single model entry in the registry. */
export interface ModelEntry {
  id: string;
  name: string;
  provider: ModelProvider;
  format: ModelFormat;
  sizeMB: number;
  minRAMRequiredMB: number;
  quantization: string;
  downloadUrl: string;
  sha256: string;
  capabilities: ModelCapability[];
  isDefault: boolean;
  isDownloaded: boolean;
  localPath: string | null;
  lastUsed: number | null;
  downloadCount: number;
}

/** Row shape coming out of SQLite (arrays stored as JSON strings). */
interface ModelRow {
  id: string;
  name: string;
  provider: ModelProvider;
  format: ModelFormat;
  sizeMB: number;
  minRAMRequiredMB: number;
  quantization: string;
  downloadUrl: string;
  sha256: string;
  capabilities: string;
  isDefault: number;
  isDownloaded: number;
  localPath: string | null;
  lastUsed: number | null;
  downloadCount: number;
}

const DB_NAME = 'meta_app_models.db';
const TABLE = 'models';

const SEED_MODELS: Omit<ModelEntry, 'isDownloaded' | 'localPath' | 'lastUsed' | 'downloadCount'>[] = [
  {
    id: 'qwen2.5-1.5b-q4',
    name: 'Qwen2.5 1.5B Instruct Q4',
    provider: 'huggingface',
    format: 'gguf',
    sizeMB: 986,
    minRAMRequiredMB: 2048,
    quantization: 'Q4_K_M',
    downloadUrl:
      'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    sha256: '',
    capabilities: ['text-generation', 'code-generation', 'json-generation', 'instruct', 'chat'],
    isDefault: true,
  },
  {
    id: 'phi-3-mini-q4',
    name: 'Phi-3 Mini 3.8B Q4',
    provider: 'huggingface',
    format: 'gguf',
    sizeMB: 2320,
    minRAMRequiredMB: 4096,
    quantization: 'Q4_K_M',
    downloadUrl:
      'https://huggingface.co/bartowski/Phi-3.5-mini-instruct-GGUF/resolve/main/Phi-3.5-mini-instruct-Q4_K_M.gguf',
    sha256: '',
    capabilities: ['text-generation', 'code-generation', 'json-generation', 'instruct', 'chat', 'tool-use'],
    isDefault: false,
  },
  {
    id: 'gemma-2b-q4',
    name: 'Gemma 2B Instruct Q4',
    provider: 'huggingface',
    format: 'gguf',
    sizeMB: 1460,
    minRAMRequiredMB: 3072,
    quantization: 'Q4_K_M',
    downloadUrl:
      'https://huggingface.co/google/gemma-2b-it-GGUF/resolve/main/gemma-2b-it-q4_k_m.gguf',
    sha256: '',
    capabilities: ['text-generation', 'code-generation', 'json-generation', 'instruct', 'chat'],
    isDefault: false,
  },
  {
    id: 'llama-3.2-1b-q4',
    name: 'Llama 3.2 1B Instruct Q4',
    provider: 'huggingface',
    format: 'gguf',
    sizeMB: 765,
    minRAMRequiredMB: 1536,
    quantization: 'Q4_K_M',
    downloadUrl:
      'https://huggingface.co/huggingface-community/Llama-3.2-1B-Instruct-GGUF/resolve/main/llama-3.2-1b-instruct-q4_k_m.gguf',
    sha256: '',
    capabilities: ['text-generation', 'code-generation', 'instruct', 'chat'],
    isDefault: false,
  },
  {
    id: 'mistral-7b-q4',
    name: 'Mistral 7B Instruct Q4',
    provider: 'huggingface',
    format: 'gguf',
    sizeMB: 4370,
    minRAMRequiredMB: 8192,
    quantization: 'Q4_K_M',
    downloadUrl:
      'https://huggingface.co/TheBloke/Mistral-7B-Instruct-v0.2-GGUF/resolve/main/mistral-7b-instruct-v0.2.Q4_K_M.gguf',
    sha256: '',
    capabilities: ['text-generation', 'code-generation', 'json-generation', 'instruct', 'chat', 'tool-use'],
    isDefault: false,
  },
];

type SqliteDatabase = {
  runAsync: {
    (source: string, params: unknown): Promise<unknown>;
    (source: string, ...params: unknown[]): Promise<unknown>;
  };
  getAllAsync: {
    <T = unknown>(source: string, params: unknown): Promise<T[]>;
    <T = unknown>(source: string, ...params: unknown[]): Promise<T[]>;
  };
  getFirstAsync: {
    <T = unknown>(source: string, params: unknown): Promise<T | null>;
    <T = unknown>(source: string, ...params: unknown[]): Promise<T | null>;
  };
  execAsync: (source: string) => Promise<void>;
};
let db: SqliteDatabase | null = null;

/**
 * Opens (or returns cached) SQLite database and ensures the schema exists.
 * On web, returns a stub since expo-sqlite requires WASM (not supported by Metro).
 */
export async function getDb(): Promise<SqliteDatabase> {
  if (db) return db;

  if (Platform.OS === 'web') {
    db = new Proxy({} as SqliteDatabase, {
      get: (_target, prop) => {
        if (prop === Symbol.toPrimitive) return () => '[WebStub SqliteDatabase]';
        return () => { throw new Error('SQLite not available on web. Model registry is native-only.'); };
      },
    });
    return db;
  }

  const sqliteDb = await openSqliteDb(DB_NAME);
  await sqliteDb.execAsync(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      provider TEXT NOT NULL,
      format TEXT NOT NULL,
      sizeMB INTEGER NOT NULL,
      minRAMRequiredMB INTEGER NOT NULL,
      quantization TEXT NOT NULL,
      downloadUrl TEXT NOT NULL,
      sha256 TEXT NOT NULL DEFAULT '',
      capabilities TEXT NOT NULL DEFAULT '[]',
      isDefault INTEGER NOT NULL DEFAULT 0,
      isDownloaded INTEGER NOT NULL DEFAULT 0,
      localPath TEXT,
      lastUsed INTEGER,
      downloadCount INTEGER NOT NULL DEFAULT 0
    );
  `);
  db = sqliteDb as SqliteDatabase;
  return db;
}

/**
 * Seeds the database with the initial 5 models if the table is empty.
 * Safe to call multiple times — only inserts when table is empty.
 */
export async function seedModels(): Promise<void> {
  const conn = await getDb();
  const countRow = await conn.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM ${TABLE}`
  );
  if (countRow && countRow.cnt > 0) return;

  for (const m of SEED_MODELS) {
    await conn.runAsync(
      `INSERT INTO ${TABLE} (id, name, provider, format, sizeMB, minRAMRequiredMB, quantization, downloadUrl, sha256, capabilities, isDefault, isDownloaded, localPath, lastUsed, downloadCount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, 0)`,
      [m.id, m.name, m.provider, m.format, m.sizeMB, m.minRAMRequiredMB, m.quantization, m.downloadUrl, m.sha256, JSON.stringify(m.capabilities), m.isDefault ? 1 : 0]
    );
  }
}

/**
 * Reads a ModelRow from SQLite and converts JSON fields to native types.
 * @param row - Raw SQLite row.
 * @returns Fully typed ModelEntry.
 */
function rowToEntry(row: ModelRow): ModelEntry {
  return {
    id: row.id,
    name: row.name,
    provider: row.provider as ModelProvider,
    format: row.format as ModelFormat,
    sizeMB: row.sizeMB,
    minRAMRequiredMB: row.minRAMRequiredMB,
    quantization: row.quantization,
    downloadUrl: row.downloadUrl,
    sha256: row.sha256,
    capabilities: JSON.parse(row.capabilities) as ModelCapability[],
    isDefault: row.isDefault === 1,
    isDownloaded: row.isDownloaded === 1,
    localPath: row.localPath,
    lastUsed: row.lastUsed,
    downloadCount: row.downloadCount,
  };
}

/**
 * Returns all models sorted by downloadCount DESC, then sizeMB ASC.
 * @returns Array of ModelEntry objects.
 */
export async function getAllModels(): Promise<ModelEntry[]> {
  const conn = await getDb();
  const rows = await conn.getAllAsync<ModelRow>(
    `SELECT * FROM ${TABLE} ORDER BY downloadCount DESC, sizeMB ASC`
  );
  return rows.map(rowToEntry);
}

/**
 * Returns a single model by ID.
 * @param id - Model identifier.
 * @returns The ModelEntry or null if not found.
 */
export async function getModel(id: string): Promise<ModelEntry | null> {
  const conn = await getDb();
  const row = await conn.getFirstAsync<ModelRow>(
    `SELECT * FROM ${TABLE} WHERE id = ?`,
    id
  );
  return row ? rowToEntry(row) : null;
}

/**
 * Returns the default model (isDefault = 1), or falls back to the first model.
 * @returns The default ModelEntry.
 */
export async function getDefaultModel(): Promise<ModelEntry | null> {
  const conn = await getDb();
  const row = await conn.getFirstAsync<ModelRow>(
    `SELECT * FROM ${TABLE} WHERE isDefault = 1 LIMIT 1`
  );
  if (row) return rowToEntry(row);
  const fallback = await conn.getFirstAsync<ModelRow>(
    `SELECT * FROM ${TABLE} ORDER BY downloadCount DESC LIMIT 1`
  );
  return fallback ? rowToEntry(fallback) : null;
}

/**
 * Updates download state for a model after a successful download.
 * @param id - Model identifier.
 * @param localPath - File-system path to the downloaded model.
 */
export async function markDownloaded(id: string, localPath: string): Promise<void> {
  const conn = await getDb();
  await conn.runAsync(
    `UPDATE ${TABLE} SET isDownloaded = 1, localPath = ? WHERE id = ?`,
    localPath,
    id
  );
}

/**
 * Clears download state for a model (e.g. after deletion).
 * @param id - Model identifier.
 */
export async function markNotDownloaded(id: string): Promise<void> {
  const conn = await getDb();
  await conn.runAsync(
    `UPDATE ${TABLE} SET isDownloaded = 0, localPath = NULL WHERE id = ?`,
    id
  );
}

/**
 * Increments the download counter and updates lastUsed timestamp.
 * @param id - Model identifier.
 */
export async function recordUsage(id: string): Promise<void> {
  const conn = await getDb();
  await conn.runAsync(
    `UPDATE ${TABLE} SET downloadCount = downloadCount + 1, lastUsed = ? WHERE id = ?`,
    Date.now(),
    id
  );
}

/**
 * Sets a model as the default, clearing the previous default.
 * @param id - Model identifier to make default.
 */
export async function setDefaultModel(id: string): Promise<void> {
  const conn = await getDb();
  await conn.runAsync(`UPDATE ${TABLE} SET isDefault = 0`);
  await conn.runAsync(`UPDATE ${TABLE} SET isDefault = 1 WHERE id = ?`, id);
}

/**
 * Inserts a custom user-provided model.
 * @param model - Partial ModelEntry; id, provider, format are required.
 */
export async function addCustomModel(
  model: Pick<ModelEntry, 'id' | 'name' | 'provider' | 'format' | 'sizeMB' | 'minRAMRequiredMB' | 'quantization' | 'downloadUrl' | 'sha256' | 'capabilities'>
): Promise<void> {
  const conn = await getDb();
  await conn.runAsync(
    `INSERT INTO ${TABLE} (id, name, provider, format, sizeMB, minRAMRequiredMB, quantization, downloadUrl, sha256, capabilities, isDefault, isDownloaded, localPath, lastUsed, downloadCount)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, NULL, 0)`,
    model.id,
    model.name,
    model.provider,
    model.format,
    model.sizeMB,
    model.minRAMRequiredMB,
    model.quantization,
    model.downloadUrl,
    model.sha256,
    JSON.stringify(model.capabilities)
  );
}

/**
 * Removes a model from the registry entirely.
 * @param id - Model identifier.
 */
export async function removeModel(id: string): Promise<void> {
  const conn = await getDb();
  await conn.runAsync(`DELETE FROM ${TABLE} WHERE id = ?`, id);
}

/**
 * Checks whether the device has sufficient RAM to run the given model.
 * Uses react-native-device-info when available, otherwise returns true (optimistic).
 * @param modelId - Model identifier to check.
 * @returns Object with available RAM and whether the model can run.
 */
export async function checkDeviceCompatibility(
  modelId: string
): Promise<{ availableRAMMB: number; canRun: boolean }> {
  const model = await getModel(modelId);
  if (!model) return { availableRAMMB: 0, canRun: false };

  if (Platform.OS === 'web') return { availableRAMMB: 0, canRun: true };

  try {
    const RNDeviceInfo = await import('react-native-device-info');
    const totalBytes = await RNDeviceInfo.default.getTotalMemory();
    const availableMB = Math.floor(totalBytes / (1024 * 1024));
    return { availableRAMMB: availableMB, canRun: availableMB >= model.minRAMRequiredMB };
  } catch {
    return { availableRAMMB: 0, canRun: true };
  }
}

/**
 * Returns only models that are currently downloaded.
 * @returns Array of downloaded ModelEntry objects.
 */
export async function getDownloadedModels(): Promise<ModelEntry[]> {
  const conn = await getDb();
  const rows = await conn.getAllAsync<ModelRow>(
    `SELECT * FROM ${TABLE} WHERE isDownloaded = 1`
  );
  return rows.map(rowToEntry);
}

/**
 * Returns models filtered by capability.
 * @param capability - The capability to filter by.
 * @returns Matching ModelEntry objects.
 */
export async function getModelsByCapability(capability: ModelCapability): Promise<ModelEntry[]> {
  const conn = await getDb();
  const rows = await conn.getAllAsync<ModelRow>(
    `SELECT * FROM ${TABLE} WHERE capabilities LIKE ?`
  );
  return rows.map(rowToEntry).filter((m) => m.capabilities.includes(capability));
}

/**
 * Gets free disk storage in MB.
 * @returns Available storage in megabytes.
 */
export async function getAvailableStorageMB(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  try {
    const { Paths } = await import('expo-file-system');
    return Math.floor(Paths.availableDiskSpace / (1024 * 1024));
  } catch {
    return 0;
  }
}
