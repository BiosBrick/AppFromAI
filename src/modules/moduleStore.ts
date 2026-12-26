import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ModuleVersion, MotherPermission, StoredModule } from '../types/generatedModule';
import { sensitivePermissions } from '../security/permissions';
import { reportGenAppError } from '../debug/genAppDebug';
import { validateGeneratedModule, toStoredModule } from './moduleValidator';
import { STORAGE_KEY } from './moduleTypes';

async function readAll(): Promise<StoredModule[]> {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    try {
        const data = JSON.parse(raw) as StoredModule[];
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

async function writeAll(modules: StoredModule[]) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(modules));
}

export async function listModules(): Promise<StoredModule[]> {
    return readAll();
}

export async function getModule(id: string): Promise<StoredModule | null> {
    const all = await readAll();
    return all.find((m) => m.id === id) ?? null;
}

const MAX_HISTORY = 10;

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

function uniqueId(base: string, all: StoredModule[]): string {
    const taken = new Set(all.map((m) => m.id));
    if (!taken.has(base)) return base;
    let i = 2;
    while (taken.has(`${base}-${i}`)) i++;
    return `${base}-${i}`;
}

function snapshot(m: StoredModule): ModuleVersion {
    return { name: m.name, version: m.version, manifest: m.manifest, ui: m.ui, code: m.code, savedAt: m.updatedAt ?? m.createdAt };
}

/** Salva sempre come nuovo modulo: due app con lo stesso id suggerito dall'AI non si sovrascrivono. */
export async function saveModule(payload: unknown, prompt?: string): Promise<SaveResult> {
    const v = validateGeneratedModule(payload);
    if (!v.ok) return { ok: false, error: v.error };
    const all = await readAll();
    const stored = { ...toStoredModule(v.module, prompt) };
    stored.id = uniqueId(stored.id, all);
    await writeAll([stored, ...all]);
    return { ok: true, id: stored.id };
}

export async function deleteModule(id: string): Promise<void> {
    const all = (await readAll()).filter((m) => m.id !== id);
    await writeAll(all);
    // I dati dell'app vanno via con l'app: un futuro modulo con lo stesso id non deve ereditarli.
    const prefix = `mod:${id}:kv:`;
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(prefix));
    if (keys.length > 0) await AsyncStorage.multiRemove(keys);
}

async function patchModule(id: string, change: (m: StoredModule) => StoredModule): Promise<void> {
    const all = await readAll();
    const idx = all.findIndex((m) => m.id === id);
    if (idx < 0) return;
    all[idx] = change(all[idx]);
    await writeAll(all);
}

/** `undefined` fa tornare la richiesta dei permessi alla prossima apertura. */
export async function setModuleGrants(id: string, granted: MotherPermission[] | undefined): Promise<void> {
    await patchModule(id, (m) => ({ ...m, granted }));
}

/** Un permesso nuovo riapre la richiesta: l'app non lo ottiene in silenzio né lo perde. */
function keepGrants(m: StoredModule, next: MotherPermission[]): MotherPermission[] | undefined {
    const isNew = sensitivePermissions(next).some((p) => !m.manifest.permissions.includes(p));
    return isNew ? undefined : m.granted;
}

/** Torna alla versione precedente dell'app; i dati salvati restano. */
export async function undoModule(id: string): Promise<void> {
    await patchModule(id, (m) => {
        const [last, ...history] = m.history ?? [];
        if (!last) return m;
        const { savedAt: _savedAt, ...version } = last;
        return { ...m, ...version, granted: keepGrants(m, version.manifest.permissions), permissions: version.manifest.permissions, history, updatedAt: new Date().toISOString() };
    });
}

export async function renameModule(id: string, newName: string): Promise<void> {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const all = await readAll();
    const idx = all.findIndex((m) => m.id === id);
    if (idx >= 0) {
        all[idx] = { ...all[idx], name: trimmed };
        await writeAll(all);
    }
}

/** Aggiorna un'app esistente conservando id, dati, nome scelto dall'utente e versione precedente. */
export async function replaceModule(id: string, payload: unknown): Promise<SaveResult> {
    const v = validateGeneratedModule(payload);
    if (!v.ok) return { ok: false, error: v.error };
    const next = toStoredModule(v.module);
    await patchModule(id, (prev) => ({
        ...next,
        id: prev.id,
        name: next.manifest.name === prev.manifest.name ? prev.name : next.name,
        createdAt: prev.createdAt,
        updatedAt: new Date().toISOString(),
        prompt: prev.prompt,
        granted: keepGrants(prev, next.manifest.permissions),
        history: [snapshot(prev), ...(prev.history ?? [])].slice(0, MAX_HISTORY),
    }));
    return { ok: true, id };
}

export async function updateModuleStyle(id: string, newUi: StoredModule['ui']): Promise<void> {
    await patchModule(id, (m) => ({
        ...m,
        ui: newUi,
        updatedAt: new Date().toISOString(),
        history: [snapshot(m), ...(m.history ?? [])].slice(0, MAX_HISTORY),
    }));
}

/** JSON portabile: si può incollare in un'altra installazione di AppFromAi. */
export function exportModule(m: StoredModule): string {
    return JSON.stringify({ manifest: { ...m.manifest, name: m.name }, ui: m.ui, code: m.code }, null, 2);
}

export async function upsertFromRawJson(json: string): Promise<SaveResult> {
    let data: unknown;
    try {
        data = JSON.parse(json);
    } catch (e) {
        const msg = `JSON non valido: ${(e as Error).message}`;
        reportGenAppError('moduleStore.upsertJsonParse', e, { jsonHead: json.slice(0, 400) });
        return { ok: false, error: msg };
    }
    return saveModule(data);
}
