import { useCallback, useEffect, useRef, useState } from 'react';
import { generateModule, type GenerationProgress } from '../ai/aiClient';
import type { AiErrorCode } from '../ai/transport';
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

  const run = useCallback(
    async (request: string, base?: GeneratedModulePayload): Promise<GeneratedModulePayload | null> => {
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
        signal: own.signal,
        onProgress: (p) => { if (ctrl.current === own) setProgress(p); },
      });
      if (ctrl.current !== own) return null;
      ctrl.current = null;
      setProgress(null);
      if (res.ok) return res.data;
      if (res.code !== 'cancelled') {
        setError({
          code: res.code,
          message: x.errors[res.code],
          detail: SHOW_DETAIL.includes(res.code) ? res.error.slice(0, 220) : undefined,
        });
      }
      return null;
    },
    [settings, lang, x]
  );

  const cancel = useCallback(() => ctrl.current?.abort(), []);
  const clearError = useCallback(() => setError(null), []);
  return { run, cancel, progress, error, clearError };
}
