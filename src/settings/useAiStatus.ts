import { useI18n } from '../i18n/useI18n';
import { aiStatus, type AiStatus } from './aiStatus';
import { usePhoneModels } from './phoneDownloads';
import { useSettings } from './SettingsContext';

export function useAiStatus(): AiStatus & { text: string } {
  const { settings } = useSettings();
  const { x } = useI18n();
  const status = aiStatus(settings, usePhoneModels());
  const w = x.who.status;
  const text =
    status.kind === 'loading' ? w.loading(status.name, status.percent)
    : status.kind === 'ready' ? w.ready(status.name)
    : status.kind === 'paused' ? w.paused(status.name)
    : status.kind === 'choose' ? w.choose(status.name)
    : status.kind === 'other' ? w.other(status.name)
    : w[status.kind];
  return { ...status, text };
}
