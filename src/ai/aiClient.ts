import { reportGenAppError } from '../debug/genAppDebug';
import { smokeTestModule } from '../modules/smokeTest';
import { validateGeneratedModule } from '../modules/moduleValidator';
import type { GeneratedModulePayload } from '../types/generatedModule';
import { buildCreatePrompt, buildRefinePrompt, buildRepairPrompt, buildSystemPrompt } from './modulePrompt';
import { parseModelJson, readBlueprint, type Blueprint } from './parseResponse';
import { chat, type ChatMessage, type ProviderConfig } from './providers';
import { AiError, type AiErrorCode } from './transport';

export type GenerationPhase = 'thinking' | 'designing' | 'coding' | 'testing' | 'repairing';

export type GenerationProgress = {
  phase: GenerationPhase;
  /** 1 al primo tentativo, poi una per ogni correzione automatica. */
  attempt: number;
  blueprint: Blueprint;
};

export type GenerateOptions = {
  provider: ProviderConfig;
  language?: string;
  networkEnabled?: boolean;
  /** Se presente, il modulo viene modificato invece che creato da zero. */
  base?: GeneratedModulePayload;
  signal?: AbortSignal;
  onProgress?: (p: GenerationProgress) => void;
};

export type GenerateResult =
  | { ok: true; data: GeneratedModulePayload; attempts: number }
  | { ok: false; code: AiErrorCode; error: string };

const MAX_ATTEMPTS = 3;
/** Aggiornare la UI a ogni token bloccherebbe l'animazione. */
const PROGRESS_INTERVAL_MS = 120;

/** Interpreta, valida e collauda la risposta. Restituisce il problema da rimandare al modello, se c'è. */
async function checkResponse(
  text: string
): Promise<{ ok: true; module: GeneratedModulePayload } | { ok: false; problem: string }> {
  let raw: unknown;
  try {
    raw = parseModelJson(text);
  } catch (e) {
    return { ok: false, problem: `The reply is not valid JSON: ${(e as Error).message}` };
  }
  const validated = validateGeneratedModule(raw);
  if (!validated.ok) return { ok: false, problem: validated.error };
  const smoke = await smokeTestModule(validated.module);
  if (!smoke.ok) return { ok: false, problem: smoke.error };
  return { ok: true, module: validated.module };
}

export async function generateModule(request: string, opts: GenerateOptions): Promise<GenerateResult> {
  const system = buildSystemPrompt({ language: opts.language, networkEnabled: opts.networkEnabled });
  const first: ChatMessage = {
    role: 'user',
    content: opts.base ? buildRefinePrompt(opts.base, request) : buildCreatePrompt(request),
  };
  let messages: ChatMessage[] = [first];
  let blueprint: Blueprint = { nodes: [], codeChars: 0 };
  let problem = '';

  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const report = (phase: GenerationPhase) => opts.onProgress?.({ phase, attempt, blueprint });
      report(attempt === 1 ? 'thinking' : 'repairing');
      let lastReport = 0;

      let text = '';
      try {
        text = await chat(opts.provider, {
          system,
          messages,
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
        if (!(e instanceof AiError) || e.code !== 'truncated' || attempt === MAX_ATTEMPTS) throw e;
        problem = e.message;
        messages = [{ role: 'user', content: `${first.content}\n\nYour previous reply was too long and got cut off. Write a more compact version.` }];
        continue;
      }

      if (!text.trim()) {
        problem = 'empty';
        if (attempt === MAX_ATTEMPTS) return { ok: false, code: 'empty', error: 'Risposta vuota' };
        continue;
      }

      blueprint = readBlueprint(text);
      report('testing');
      const checked = await checkResponse(text);
      if (opts.signal?.aborted) throw new AiError('cancelled', 'Annullato');
      if (checked.ok) return { ok: true, data: checked.module, attempts: attempt };

      problem = checked.problem;
      reportGenAppError('aiClient.rejected', new Error(problem), { attempt });
      messages = [first, { role: 'assistant', content: text }, { role: 'user', content: buildRepairPrompt(problem) }];
    }
    return { ok: false, code: 'invalid', error: problem };
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError('request', (e as Error)?.message ?? String(e));
    if (err.code !== 'cancelled') reportGenAppError(`aiClient.${opts.provider.provider}`, err, { status: err.status });
    return { ok: false, code: err.code, error: err.message };
  }
}
