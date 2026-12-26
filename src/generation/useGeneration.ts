import { useCallback, useEffect, useRef, useState } from 'react';
import { generateModule, type GenerationProgress } from '../ai/aiClient';
import { proposeApp, type Proposal } from '../ai/proposal';
import { AiError, type AiErrorCode } from '../ai/transport';
import { isModuleNetworkFetchEnabled } from '../config';
import { useI18n } from '../i18n/useI18n';
import { useSettings } from '../settings/SettingsContext';
import type { GeneratedModulePayload } from '../types/generatedModule';

export type GenerationError = { code: AiErrorCode; message: string; detail?: string };

/** Codici in cui il messaggio tecnico aiuta a capire cosa cambiare. */
const SHOW_DETAIL: AiErrorCode[] = ['invalid', 'request', 'server', 'model'];

export function useGeneration() {
  const { settings } = useSettings();
  const { x, lang } = useI18n();
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [error, setError] = useState<GenerationError | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  const report = useCallback((code: AiErrorCode, detail: string) => {
    if (code !== 'cancelled') setError({ code, message: x.errors[code], detail: SHOW_DETAIL.includes(code) ? detail.slice(0, 220) : undefined });
  }, [x]);

  /** Cosa costruirebbe l'AI. `undefined`: non ha saputo dirlo; `null`: annullata o fallita, con l'errore già mostrato. */
  const propose = useCallback(
    async (request: string, before?: Proposal, change?: string): Promise<Proposal | undefined | null> => {
      ctrl.current?.abort();
      const own = new AbortController();
      ctrl.current = own;
      setError(null);
      try {
        const proposal = await proposeApp(request, { provider: settings, language: lang, signal: own.signal }, before, change);
        return ctrl.current === own && !own.signal.aborted ? proposal : null;
      } catch (e) {
        if (ctrl.current === own) report(e instanceof AiError ? e.code : 'request', String((e as Error)?.message ?? e));
        return null;
      }
    },
    [settings, lang, report]
  );

  // Un errore riguarda l'AI che l'ha dato: cambiandola non vale più.
  useEffect(() => setError(null), [settings.provider, settings.phoneModel]);

  const run = useCallback(
    async (request: string, base?: GeneratedModulePayload, points?: string[]): Promise<{ module: GeneratedModulePayload; missing: string[] } | null> => {
      ctrl.current?.abort();
      const own = new AbortController();
      ctrl.current = own;
      setError(null);
      setProgress({ phase: 'thinking', attempt: 1, blueprint: { nodes: [], codeChars: 0 } });
      const res = await generateModule(request, {
        provider: settings,
        language: lang,
        networkEnabled: isModuleNetworkFetchEnabled(),
        base,
        points,
        signal: own.signal,
        onProgress: (p) => { if (ctrl.current === own) setProgress(p); },
      });
      if (ctrl.current !== own) return null;
      ctrl.current = null;
      setProgress(null);
      if (res.ok) return { module: res.data, missing: res.missing ?? [] };
      report(res.code, res.error);
      return null;
    },
    [settings, lang, report]
  );

  const cancel = useCallback(() => ctrl.current?.abort(), []);
  const clearError = useCallback(() => setError(null), []);
  return { propose, run, cancel, progress, error, clearError };
}
