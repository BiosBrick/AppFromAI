import type { UiNode } from '../types/uiNodes';

/** Visita in profondità di tutti i nodi, schermate del navigator incluse. */
export function walkUi(node: UiNode, visit: (n: UiNode) => void): void {
  visit(node);
  if (node.type === 'navigator') {
    Object.values(node.screens).forEach((s) => walkUi(s, visit));
  } else if ('components' in node && Array.isArray(node.components)) {
    node.components.forEach((c) => walkUi(c, visit));
  }
}

export function hasWebGameNode(node: UiNode): boolean {
  let found = false;
  walkUi(node, (n) => {
    if (n.type === 'webGame') found = true;
  });
  return found;
}

/** Codice da browser (canvas) che va eseguito nella WebView, anche se il modello ha dimenticato il nodo webGame. */
export function looksLikeWebGameCode(code: string): boolean {
  return /requestAnimationFrame\s*\(|canvas\.addEventListener\s*\(|document\.getElementById\s*\(|\bGameKit\s*\.|ctx\s*\.\s*(fillRect|drawImage|clearRect|beginPath|arc|stroke)\s*\(/.test(
    code
  );
}

/** Nomi di tutte le action richiamate dalla UI. */
export function collectActions(root: UiNode): string[] {
  const out = new Set<string>();
  const add = (a?: string) => {
    if (a) out.add(a);
  };
  walkUi(root, (n) => {
    switch (n.type) {
      case 'screen':
        add(n.onFocus);
        break;
      case 'button':
        if (!n.navigate) add(n.action);
        break;
      case 'switch':
      case 'slider':
      case 'select':
        add(n.action);
        break;
      case 'list':
        add(n.itemAction);
        add(n.toggleAction);
        add(n.deleteAction);
        break;
      case 'gamepad':
        n.buttons.forEach((b) => add(b.action));
        break;
      case 'timer':
        add(n.tickAction);
        break;
      case 'gameView':
        add(n.tickAction);
        add(n.onTapAction);
        add(n.onSwipeAction);
        add(n.onCollideAction);
        add(n.onOutOfBoundsAction);
        break;
    }
  });
  return [...out];
}

export function buildInitialState(root: UiNode): Record<string, unknown> {
  const acc: Record<string, unknown> = {};
  const init = (key: string | undefined, value: unknown) => {
    if (key && !(key in acc)) acc[key] = value;
  };
  walkUi(root, (n) => {
    switch (n.type) {
      case 'text':
        if (n.bind && n.text != null) acc[n.bind] = n.text;
        break;
      case 'input':
      case 'textarea':
      case 'image':
        init(n.bind, '');
        break;
      case 'list':
      case 'gameView':
      case 'chart':
        init(n.bind, []);
        break;
      case 'timer':
        init(n.activeBind, n.autoStart === true);
        break;
      case 'audioRecorder':
        init(n.statusBind, '');
        break;
    }
  });
  return acc;
}

/**
 * Valori di partenza dei controlli che l'app non ha impostato da sola.
 * Vanno applicati dopo `onFocus`: prima coprirebbero i default scritti nel codice
 * (es. `Number(state.kg) || 60` riceverebbe il minimo del cursore).
 */
export function missingControlValues(root: UiNode, state: Record<string, unknown>): Record<string, unknown> {
  const acc: Record<string, unknown> = {};
  walkUi(root, (n) => {
    if (n.type !== 'switch' && n.type !== 'slider' && n.type !== 'select') return;
    if (state[n.bind] !== undefined || n.bind in acc) return;
    acc[n.bind] = n.type === 'switch' ? false : n.type === 'slider' ? n.min ?? 0 : n.options[0]?.value ?? '';
  });
  return acc;
}

/** Valuta `visibleWhen`: "bind", "!bind", "bind==valore", "bind!=valore". */
export function isVisible(condition: string | undefined, state: Record<string, unknown>): boolean {
  if (!condition?.trim()) return true;
  const cmp = condition.match(/^\s*([\w.-]+)\s*(={2,3}|!={1,2})\s*(.*?)\s*$/);
  if (cmp) {
    const expected = cmp[3].replace(/^['"]|['"]$/g, '');
    const equal = String(state[cmp[1]] ?? '') === expected;
    return cmp[2].startsWith('!') ? !equal : equal;
  }
  const negated = condition.trim().startsWith('!');
  const value = state[condition.trim().replace(/^!\s*/, '')];
  const truthy = Array.isArray(value) ? value.length > 0 : Boolean(value) && value !== '0' && value !== 'false';
  return negated ? !truthy : truthy;
}
