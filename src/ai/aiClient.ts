import { reportGenAppError } from '../debug/genAppDebug';
import { smokeTestModule } from '../modules/smokeTest';
import { findUnknownApi } from '../modules/wiringCheck';
import { EMPTY_CANVAS, validateGeneratedModule } from '../modules/moduleValidator';
import type { GeneratedModulePayload } from '../types/generatedModule';
import { gameModeOf, isGameRequest, type GameMode } from './appSchema';
import { buildCreatePrompt, buildRefinePrompt, buildRepairPrompt, buildSystemPrompt } from './modulePrompt';
import { compileSpec, specOf, withoutPieces, type Lost } from '../blocks/compile';
import { missingFrom, withRealSensors, withRightGame } from '../blocks/intent';
import { specCreatePrompt, specRefinePrompt, specRepairPrompt, specSchema, specSystemPrompt } from '../blocks/spec';
import { parseModelJson, readBlueprint, readSpecBlueprint, type Blueprint } from './parseResponse';
import { chat, isLocal, type ChatMessage, type ProviderConfig } from './providers';
import { confirmedRequest, missingPoints } from './proposal';
import { AiError, type AiErrorCode } from './transport';

export type GenerationPhase = 'thinking' | 'designing' | 'coding' | 'testing' | 'repairing';

export type GenerationProgress = {
  phase: GenerationPhase;
  /** 1 al primo tentativo, poi una per ogni correzione automatica. */
  attempt: number;
  /** Un'app che funziona c'è già: questo tentativo prova solo a migliorarla. */
  improving?: boolean;
  blueprint: Blueprint;
};

export type GenerateOptions = {
  provider: ProviderConfig;
  language?: string;
  networkEnabled?: boolean;
  /** Se presente, il modulo viene modificato invece che creato da zero. */
  base?: GeneratedModulePayload;
  /** I punti confermati dall'utente: l'app viene controllata uno per uno. */
  points?: string[];
  signal?: AbortSignal;
  onProgress?: (p: GenerationProgress) => void;
};

export type GenerateResult =
  | { ok: true; data: GeneratedModulePayload; attempts: number; /** Punti confermati che nell'app non risultano. */ missing?: string[] }
  | { ok: false; code: AiErrorCode; error: string };

const MAX_ATTEMPTS = 3;
/** Aggiornare la UI a ogni token bloccherebbe l'animazione. */
const PROGRESS_INTERVAL_MS = 120;

/** Interpreta, valida e collauda la risposta. Restituisce il problema da rimandare al modello, se c'è. */
async function checkResponse(
  text: string
): Promise<{ ok: true; module: GeneratedModulePayload; warnings: string[] } | { ok: false; problem: string }> {
  let raw: unknown;
  try {
    raw = parseModelJson(text);
  } catch (e) {
    return { ok: false, problem: `The reply is not valid JSON: ${(e as Error).message}` };
  }
  const validated = validateGeneratedModule(raw);
  const code = String((raw as { code?: unknown } | null)?.code ?? '');
  const fail = (problem: string) => ({ ok: false as const, problem: [problem, ...findUnknownApi(code)].join('\n- ') });
  if (!validated.ok) return fail(validated.error);
  const smoke = await smokeTestModule(validated.module);
  if (!smoke.ok) return fail(smoke.error);
  return { ok: true, module: validated.module, warnings: [...smoke.warnings, ...findUnknownApi(validated.module.code)] };
}

/** Confronta due errori ignorando valori e date, che cambiano a ogni prova. */
const signature = (problem: string) => problem.replace(/\{.*?\}|\d+/g, '').slice(0, 160);

/**
 * Con un modello locale l'app nasce da una scheda: il modello decide contenuti e regole,
 * il codice lo mette un motore già collaudato. `undefined` = la richiesta esce dai blocchi.
 */
async function generateFromSpec(request: string, opts: GenerateOptions): Promise<GenerateResult | undefined> {
  const old = opts.base && specOf(opts.base.code);
  if (opts.base && !old) return undefined;
  const system = specSystemPrompt(opts.language);
  const first: ChatMessage = { role: 'user', content: old ? specRefinePrompt(old, request) : specCreatePrompt(request) };
  let messages = [first];
  let blueprint: Blueprint = { nodes: [], codeChars: 0 };
  let lastProblem = '';
  /** App che funziona ma con qualche dubbio: resta valida se le correzioni non ne danno una migliore. */
  let usable: GenerateResult | undefined;
  let fewest = 0;
  /** L'app in mano ha perso qualche pezzo sbagliato: è un ripiego, l'errore resta da correggere. */
  let patched: { spec: unknown; dropped: Lost[] } | undefined;
  const deliver = async (): Promise<GenerateResult | undefined> => {
    if (!usable?.ok || !patched) return usable;
    const unmet = opts.points?.length ? await missingPoints(opts.points, withoutPieces(patched.spec, patched.dropped), opts) : [];
    const missing = [...new Set([...patched.dropped.flatMap((d) => d.name ?? []), ...unmet])];
    return { ...usable, ...(missing.length > 0 ? { missing } : {}) };
  };
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // Con un'app che funziona già in mano si prova a migliorarla una volta sola, poi si consegna la migliore.
    const improving = usable !== undefined && !patched;
    const report = (phase: GenerationPhase) => opts.onProgress?.({ phase, attempt, blueprint, improving });
    report(attempt === 1 ? 'thinking' : 'repairing');
    let lastReport = 0;
    let problem: string;
    let text = '';
    try {
      text = await chat(opts.provider, {
        system, messages, attempt, schema: specSchema, maxTokens: 6_000, signal: opts.signal,
        onText: (partial) => {
          if (Date.now() - lastReport < PROGRESS_INTERVAL_MS) return;
          lastReport = Date.now();
          const next = readSpecBlueprint(partial);
          if (attempt === 1 || next.nodes.length >= blueprint.nodes.length) blueprint = next;
          report(attempt > 1 ? 'repairing' : next.name ? 'designing' : 'thinking');
        },
      });
      const reply = withRealSensors(parseModelJson(text) as { possible?: boolean; sections?: unknown });
      // Chiusa a metà del piano: non c'è un'app da correggere, si riparte dalla richiesta.
      if (reply.possible !== false && !Array.isArray(reply.sections)) throw new AiError('truncated', 'Scheda senza sezioni');
      const spec = old ? reply : withRightGame(request, reply);
      if (spec.possible === false && !old) return deliver();
      blueprint = readSpecBlueprint(text);
      report('testing');
      const built = compileSpec(spec, { language: opts.language });
      const checked = built.ok ? validateGeneratedModule(built.module) : undefined;
      if (built.ok && checked?.ok) {
        // L'identità dell'app non cambia: i dati dell'utente sono legati a lei.
        const module = opts.base ? { ...checked.module, manifest: { ...checked.module.manifest, id: opts.base.manifest.id } } : checked.module;
        const smoke = await smokeTestModule(module);
        const missing = smoke.ok && opts.points?.length ? await missingPoints(opts.points, spec, opts) : [];
        const doubts = [...missing.map((p) => `The user was promised this, but the app does not do it: "${p}". Add what is needed.`), ...(old ? [] : missingFrom(request, spec)), ...built.doubts, ...(smoke.ok ? smoke.warnings : [])];
        if (opts.signal?.aborted) throw new AiError('cancelled', 'Annullato');
        if (smoke.ok) {
          const done = { ok: true as const, data: module, attempts: attempt, ...(missing.length > 0 ? { missing } : {}) };
          if (doubts.length === 0) return done;
          if (!usable || patched || doubts.length < fewest) { usable = done; fewest = doubts.length; patched = undefined; }
          if (improving || attempt === MAX_ATTEMPTS) return usable;
        }
        problem = smoke.ok ? doubts.join('\n- ') : smoke.error;
      } else {
        problem = built.ok ? (checked && !checked.ok ? checked.error : '') : built.problem;
        const saved = built.ok ? built : compileSpec(spec, { language: opts.language, salvage: true });
        const ready = saved.ok && !built.ok ? validateGeneratedModule(saved.module) : undefined;
        if (ready?.ok && (await smokeTestModule(ready.module)).ok) {
          const module = opts.base ? { ...ready.module, manifest: { ...ready.module.manifest, id: opts.base.manifest.id } } : ready.module;
          const dropped = (saved.ok && saved.dropped) || [];
          if (!usable || (patched && dropped.length < patched.dropped.length)) { usable = { ok: true, data: module, attempts: attempt }; patched = { spec, dropped }; }
        }
      }
      // Il miglioramento ha rotto qualcosa: resta l'app di prima.
      if (improving && usable) return usable;
    } catch (e) {
      if (improving && !opts.signal?.aborted) return usable;
      if (e instanceof AiError && e.code !== 'truncated') {
        if (usable && !opts.signal?.aborted) return deliver();
        throw e;
      }
      problem = e instanceof AiError ? 'The reply got cut off before the end: keep "plan" to a few words, without quotation marks, and write a shorter spec.' : `The reply is not valid JSON: ${(e as Error).message}`;
      text = '';
    }
    // Lo stesso errore due volte: il modello non sa correggerlo, vale l'app senza quel pezzo.
    if (patched && signature(problem) === signature(lastProblem)) return deliver();
    reportGenAppError('aiClient.spec', new Error(problem), { attempt });
    messages = text && signature(problem) !== signature(lastProblem)
      ? [first, { role: 'assistant', content: text }, { role: 'user', content: specRepairPrompt(problem) }]
      : [{ role: 'user', content: `${first.content}\n\nAvoid these mistakes made in an earlier attempt:\n- ${problem}` }];
    lastProblem = problem;
  }
  if (usable) return deliver();
  return old ? { ok: false, code: 'invalid', error: lastProblem } : undefined;
}

export async function generateModule(asked: string, opts: GenerateOptions): Promise<GenerateResult> {
  const request = opts.points?.length ? confirmedRequest(asked, opts.points) : asked;
  if (!isLocal(opts.provider)) return generateFromCode(request, opts);
  try {
    return (await generateFromSpec(request, opts)) ?? (await generateFromCode(request, opts));
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError('request', (e as Error)?.message ?? String(e));
    if (err.code !== 'cancelled') reportGenAppError('aiClient.ollama', err, { status: err.status });
    return { ok: false, code: err.code, error: err.message };
  }
}

async function generateFromCode(request: string, opts: GenerateOptions): Promise<GenerateResult> {
  const system = buildSystemPrompt({ language: opts.language, networkEnabled: opts.networkEnabled });
  const local = isLocal(opts.provider);
  const first: ChatMessage = {
    role: 'user',
    content: opts.base ? buildRefinePrompt(opts.base, request) : buildCreatePrompt(request, local),
  };
  // In una modifica conta l'app di partenza, che può essere già un gioco.
  let game: GameMode = opts.base ? (isGameRequest(first.content) ? 'any' : 'none') : gameModeOf(request);
  let messages: ChatMessage[] = [first];
  let blueprint: Blueprint = { nodes: [], codeChars: 0 };
  let problem = '';
  /** App che parte ma con punti dubbi: si consegna solo se le correzioni non ne danno una migliore. */
  let usable: { module: GeneratedModulePayload; warnings: number; attempt: number } | undefined;

  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const improving = usable !== undefined;
      const report = (phase: GenerationPhase) => opts.onProgress?.({ phase, attempt, blueprint, improving });
      report(attempt === 1 ? 'thinking' : 'repairing');
      let lastReport = 0;

      let text = '';
      try {
        text = await chat(opts.provider, {
          system,
          messages,
          attempt,
          game,
          signal: opts.signal,
          onText: (partial) => {
            const now = Date.now();
            if (now - lastReport < PROGRESS_INTERVAL_MS) return;
            lastReport = now;
            const next = readBlueprint(partial);
            // Durante una correzione l'anteprima precedente resta finché la nuova non la raggiunge.
            if (attempt === 1 || next.nodes.length >= blueprint.nodes.length) blueprint = next;
            report(attempt > 1 ? 'repairing' : next.codeChars > 0 ? 'coding' : next.name ? 'designing' : 'thinking');
          },
        });
      } catch (e) {
        const retry = e instanceof AiError && e.code === 'truncated' && attempt < MAX_ATTEMPTS;
        if (!retry && usable && !opts.signal?.aborted) break;
        if (!retry) throw e;
        problem = (e as AiError).message;
        messages = [{ role: 'user', content: `${first.content}\n\nYour previous reply was too long and got cut off. Write a more compact version.` }];
        continue;
      }

      if (!text.trim()) {
        problem = 'empty';
        if (attempt === MAX_ATTEMPTS && usable) break;
        if (attempt === MAX_ATTEMPTS) return { ok: false, code: 'empty', error: 'Risposta vuota' };
        continue;
      }

      blueprint = readBlueprint(text);
      report('testing');
      const checked = await checkResponse(text);
      if (opts.signal?.aborted) throw new AiError('cancelled', 'Annullato');
      if (checked.ok) {
        const { module, warnings } = checked;
        if (warnings.length === 0) return { ok: true, data: module, attempts: attempt };
        // Si insiste solo finché i dubbi calano: altrimenti vale la versione migliore già pronta.
        const better = !usable || warnings.length < usable.warnings;
        if (better) usable = { module, warnings: warnings.length, attempt };
        else break;
      }

      const previous = problem;
      problem = checked.ok ? checked.warnings.map((w) => `- ${w}`).join('\n') : checked.problem;
      if (problem.startsWith(EMPTY_CANVAS)) {
        if (game === 'canvas') problem = 'The code defines actions, but this must be a real-time game on the canvas. Write plain browser JavaScript with no module.exports, no api and no actions: keep variables at the top level, listen to touches on canvas, and draw every frame on ctx inside a requestAnimationFrame loop.';
        else game = 'none';
      }
      reportGenAppError('aiClient.rejected', new Error(problem), { attempt });
      // Stesso errore due volte: rivedere il proprio codice lo fa solo ricopiare, meglio ripartire da zero.
      messages = signature(problem) === signature(previous)
        ? [{ role: 'user', content: `${first.content}\n\nAn earlier attempt was rejected for these problems. Write the app differently so that they cannot happen:\n${problem}` }]
        : [first, { role: 'assistant', content: text }, { role: 'user', content: buildRepairPrompt(problem, local) }];
    }
    if (usable) return { ok: true, data: usable.module, attempts: usable.attempt };
    return { ok: false, code: 'invalid', error: problem };
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError('request', (e as Error)?.message ?? String(e));
    if (err.code !== 'cancelled') reportGenAppError(`aiClient.${opts.provider.provider}`, err, { status: err.status });
    return { ok: false, code: err.code, error: err.message };
  }
}
