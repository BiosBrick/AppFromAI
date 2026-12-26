import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppSettings, defaultSettings, loadSettings, persistSettings } from './settingsStore';

type SettingsCtx = {
  settings: AppSettings;
  /** False finché le impostazioni salvate non sono state lette. */
  ready: boolean;
  updateSettings: (patch: Partial<AppSettings> | ((now: AppSettings) => Partial<AppSettings>)) => void;
};

const Ctx = createContext<SettingsCtx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void loadSettings().then((s) => {
      setSettings(s);
      setReady(true);
    });
  }, []);

  const updateSettings = useCallback<SettingsCtx['updateSettings']>((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) };
      void persistSettings(next);
      return next;
    });
  }, []);

  return <Ctx.Provider value={{ settings, ready, updateSettings }}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
