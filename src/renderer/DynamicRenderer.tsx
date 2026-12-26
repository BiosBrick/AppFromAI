import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { MotherApi } from '../capabilities/types';
import type { NavigatorScreen, UiNode } from '../types/uiNodes';
import { reportGenAppError } from '../debug/genAppDebug';
import { runAction, tryCompileModuleActions, type CompiledActions } from '../modules/moduleRunner';
import { buildInitialState, collectActions, hasWebGameNode, looksLikeWebGameCode, missingControlValues } from '../modules/uiTree';
import { renderNode, resolveTheme, type ResolvedTheme } from './components';
import { useI18n } from '../i18n/useI18n';
import { crown, gradient } from '../ui/theme';

type TimerUiNode = Extract<UiNode, { type: 'timer' }>;

function collectTimers(node: UiNode): TimerUiNode[] {
  if (node.type === 'timer') return [node];
  if (node.type === 'navigator') return [];
  if ('components' in node && Array.isArray(node.components)) return node.components.flatMap(collectTimers);
  return [];
}

function timerSignature(timers: TimerUiNode[]): string {
  return timers
    .map((timer) =>
      [
        timer.id ?? '',
        timer.tickAction,
        timer.intervalMs ?? '',
        timer.runImmediately === true ? '1' : '0',
        timer.autoStart === false ? '0' : '1',
        timer.activeBind ?? '',
      ].join(':')
    )
    .join('|');
}

type Props = {
  ui: UiNode;
  code: string;
  motherApi: MotherApi;
  webGameAllowNetwork?: boolean;
  cameraAllowed?: boolean;
  /** Titolo già mostrato dall'host. */
  title?: string;
  /** Avvisa l'host di un errore, così può proporre la riparazione con l'AI. */
  onProblem?: (message: string) => void;
};

export function DynamicRenderer({ ui, code, motherApi, webGameAllowNetwork = false, cameraAllowed = false, title, onProblem }: Props) {
  const { t } = useI18n();
  const isWebGame = useMemo(() => hasWebGameNode(ui) || looksLikeWebGameCode(code), [ui, code]);

  // WebGame modules: code runs inside WebView, skip sandbox compilation
  const compiled = useMemo(
    () => isWebGame ? { ok: true as const, actions: {} } : tryCompileModuleActions(code),
    [code, isWebGame]
  );

  const compileError = useMemo(() => {
    if (isWebGame) return null; // WebGame: no sandbox, no action check
    if (!compiled.ok) return compiled.error;
    const uiActions = collectActions(ui);
    const missing = uiActions.filter((a) => !(a in compiled.actions));
    if (missing.length > 0) {
      return `Azioni nell'UI non trovate nel codice: ${missing.join(', ')}. Elimina il modulo e rigeneralo.`;
    }
    return null;
  }, [compiled, ui, isWebGame]);

  const actions: CompiledActions | null = compiled.ok ? compiled.actions : null;
  const [state, setState] = useState<Record<string, unknown>>(() => buildInitialState(ui));
  const stateRef = useRef(state);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fail = useCallback(
    (scope: string, e: unknown, details: Record<string, unknown>) => {
      const message = e instanceof Error ? e.message : String(e);
      setError(message);
      onProblem?.(`${details.action ? `Action "${String(details.action)}": ` : ''}${message}`);
      reportGenAppError(scope, e, details);
    },
    [onProblem]
  );

  useEffect(() => {
    if (compileError) onProblem?.(compileError);
  }, [compileError, onProblem]);

  // ── Navigator state ──
  const isNavigator = ui.type === 'navigator';
  const [screenStack, setScreenStack] = useState<string[]>(() =>
    isNavigator ? [ui.initialScreen] : []
  );
  const currentScreenKey = screenStack[screenStack.length - 1] ?? '';
  const canGoBack = screenStack.length > 1;

  const onNavigate = useCallback((target: string) => {
    if (target === '__back') {
      setScreenStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    } else {
      setScreenStack((s) => [...s, target]);
    }
  }, []);

  // Il tasto Indietro di Android torna alla schermata precedente dell'app, prima di chiuderla.
  useEffect(() => {
    if (!canGoBack) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onNavigate('__back');
      return true;
    });
    return () => sub.remove();
  }, [canGoBack, onNavigate]);

  const patchState = useCallback(
    (patch: Record<string, unknown>) => {
      const { __navigate, ...rest } = patch as Record<string, unknown> & { __navigate?: unknown };
      if (typeof __navigate === 'string') {
        onNavigate(__navigate);
      }
      if (Object.keys(rest).length > 0) {
        // Il ref si aggiorna subito: un'action lanciata nello stesso istante legge già il nuovo valore.
        stateRef.current = { ...stateRef.current, ...rest };
        setState(stateRef.current);
      }
    },
    [onNavigate]
  );

  const onButton = useCallback(
    async (actionName: string, input: Record<string, unknown> = {}) => {
      if (!actions) return;
      setError(null);
      // Le action rapide non devono far lampeggiare l'indicatore di attesa.
      const spinner = setTimeout(() => setBusyAction(actionName), 200);
      try {
        const delta = await runAction(actions, actionName, motherApi, input, stateRef.current);
        if (delta && typeof delta === 'object') patchState(delta as Record<string, unknown>);
      } catch (e) {
        fail('DynamicRenderer.action', e, { action: actionName });
      } finally {
        clearTimeout(spinner);
        setBusyAction(null);
      }
    },
    [actions, fail, motherApi, patchState]
  );

  // ── onFocus: chiama automaticamente l'action della schermata ogni volta che diventa attiva ──
  // Si scatena sia al mount iniziale sia ad ogni navigazione verso questa schermata.
  useEffect(() => {
    if (!actions) return;
    const actionName =
      ui.type === 'navigator' ? ui.screens[currentScreenKey]?.onFocus : ui.type === 'screen' ? ui.onFocus : undefined;
    const screen = ui.type === 'navigator' ? ui.screens[currentScreenKey] : ui;
    const fillControls = () => {
      if (screen) patchState(missingControlValues(screen, stateRef.current));
    };
    if (!actionName || !(actionName in actions)) {
      fillControls();
      return;
    }

    let cancelled = false;
    runAction(actions, actionName, motherApi, {}, stateRef.current)
      .then((delta) => {
        if (cancelled) return;
        if (delta && typeof delta === 'object') patchState(delta as Record<string, unknown>);
      })
      .catch((e) => {
        if (cancelled) return;
        fail('DynamicRenderer.onFocus', e, { action: actionName, screen: currentScreenKey });
      })
      .finally(() => {
        if (!cancelled) fillControls();
      });

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentScreenKey]);

  // ── Resolve theme ──
  let activeScreen: NavigatorScreen | null = null;
  let theme: ResolvedTheme;

  if (isNavigator && ui.type === 'navigator') {
    activeScreen = ui.screens[currentScreenKey] ?? null;
    const screenTheme = activeScreen?.theme ?? ui.theme;
    theme = resolveTheme(screenTheme);
  } else if (ui.type === 'screen') {
    theme = resolveTheme(ui.theme);
  } else {
    theme = resolveTheme();
  }

  const nodeTitle = ui.type === 'screen' ? ui.title : undefined;
  const ctx = {
    state,
    setState: patchState,
    onButton,
    onNavigate,
    busyAction,
    theme,
    hasError: Boolean(error),
    webgameCode: isWebGame ? code : undefined,
    webGameAllowNetwork,
    cameraAllowed,
    // Con una sola schermata il titolo è già nell'intestazione, anche dopo una rinomina.
    hostTitle: isNavigator ? title : nodeTitle,
    gameBest: {
      load: async () => Number(await motherApi.storage.load('_best')) || 0,
      save: (best: number) => { void motherApi.storage.save('_best', best).catch(() => undefined); },
    },
    onGameError: (message: string) => fail('DynamicRenderer.webGame', new Error(message), {}),
  };

  // ── Which node to render ──
  const nodeToRender: UiNode | null =
    isNavigator && activeScreen
      ? activeScreen
      : ui.type === 'screen'
      ? ui
      : null;

  const timers = useMemo(() => (nodeToRender ? collectTimers(nodeToRender) : []), [nodeToRender]);
  const timerConfigKey = useMemo(() => timerSignature(timers), [timers]);
  const activeTimerKey = useMemo(
    () =>
      timers
        .map((timer) =>
          timer.activeBind ? `${timer.id ?? timer.tickAction}:${String(Boolean(state[timer.activeBind]))}` : ''
        )
        .join('|'),
    [timers, state]
  );

  useEffect(() => {
    if (compileError || isWebGame || !actions || timers.length === 0) return;

    const stops: Array<() => void> = [];
    timers.forEach((timer) => {
      if (!timer.tickAction || !(timer.tickAction in actions)) return;

      const active =
        timer.activeBind != null
          ? Boolean(stateRef.current[timer.activeBind])
          : timer.autoStart !== false;
      if (!active) return;

      const intervalMs = Math.max(100, Math.round(Number(timer.intervalMs) || 1000));
      const timerId = timer.id ?? timer.tickAction;
      let cancelled = false;
      let busy = false;

      let id: ReturnType<typeof setInterval> | undefined;
      const tick = () => {
        if (cancelled || busy) return;
        busy = true;
        runAction(
          actions,
          timer.tickAction,
          motherApi,
          { timerId, tick: true, intervalMs, now: Date.now() },
          stateRef.current,
          { timeoutMs: Math.max(1000, Math.min(8000, intervalMs)) }
        )
          .then((delta) => {
            if (cancelled) return;
            if (delta && typeof delta === 'object') patchState(delta as Record<string, unknown>);
          })
          .catch((e) => {
            if (cancelled) return;
            clearInterval(id);
            fail('DynamicRenderer.timer', e, { action: timer.tickAction, timerId });
          })
          .finally(() => {
            busy = false;
          });
      };

      if (timer.runImmediately) tick();
      id = setInterval(tick, intervalMs);
      stops.push(() => {
        cancelled = true;
        clearInterval(id);
      });
    });

    return () => {
      stops.forEach((stop) => stop());
    };
  }, [actions, activeTimerKey, compileError, isWebGame, motherApi, patchState, timerConfigKey, timers]);

  if (compileError) {
    return (
      <View style={styles.errBox}>
        <Text style={styles.errTitle}>{t.rendererError}</Text>
        <Text style={styles.errText}>{compileError}</Text>
      </View>
    );
  }

  if (ui.type !== 'screen' && ui.type !== 'navigator') {
    return (
      <View style={styles.errBox}>
        <Text style={styles.errText}>{t.rendererRootError}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }, !isWebGame && gradient(`linear-gradient(180deg, ${crown(theme)}, ${theme.bg} 420px)`)]}>
      {/* Back button for navigator */}
      {isNavigator && canGoBack && (
        <Pressable style={styles.backBtn} onPress={() => onNavigate('__back')}>
          <Ionicons name="arrow-back" size={20} color={theme.text} />
          <Text style={[styles.backText, { color: theme.text }]}>{t.back}</Text>
        </Pressable>
      )}

      <ScrollView
        contentContainerStyle={isWebGame ? undefined : styles.scroll}
        scrollEnabled={!isWebGame}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {isWebGame && !hasWebGameNode(ui)
          ? renderNode({ type: 'webGame' as const, id: 'game', width: 360, height: 600 }, ctx, 'root')
          : nodeToRender
          ? renderNode(nodeToRender, ctx, isNavigator ? currentScreenKey : 'root')
          : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  backText: { fontSize: 15, fontWeight: '600' },
  errBox: {
    marginTop: 12,
    padding: 14,
    backgroundColor: '#1a0808',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#7f1d1d',
    gap: 8,
  },
  errTitle: { fontWeight: '700', color: '#f87171', marginBottom: 4 },
  errHint: {
    color: '#7a92b3',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#7f1d1d',
  },
  errText: { color: '#fca5a5', fontSize: 13 },
});
