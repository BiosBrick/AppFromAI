/** Estrae il primo oggetto JSON bilanciato, ignorando testo e recinti markdown attorno. */
function extractObject(text: string): string {
  const start = text.indexOf('{');
  if (start === -1) return text;
  let depth = 0;
  let inStr = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  return text.slice(start);
}

/** Aggiunge le chiusure mancanti in fondo, se il testo non si interrompe dentro una stringa. */
function closeBrackets(json: string): string {
  const open: string[] = [];
  let inStr = false;
  for (let i = 0; i < json.length; i++) {
    const c = json[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') open.push('}');
    else if (c === '[') open.push(']');
    else if (c === '}' || c === ']') open.pop();
  }
  return inStr ? json : json + open.reverse().join('');
}

/** Corregge gli errori JSON tipici dei modelli: a capo grezzi nelle stringhe, escape \' e virgole finali. */
function repairJson(json: string): string {
  let out = '';
  let inStr = false;
  for (let i = 0; i < json.length; i++) {
    const c = json[i];
    if (inStr) {
      if (c === '\\') {
        const next = json[i + 1] ?? '';
        out += /["\\/bfnrtu]/.test(next) ? c + next : next === '\n' ? '\\n' : `\\\\${next}`.replace(/^\\\\'/, "'");
        i++;
      } else if (c === '\n') out += '\\n';
      else if (c === '\r') continue;
      else if (c === '\t') out += '\\t';
      else {
        if (c === '"') inStr = false;
        out += c;
      }
      continue;
    }
    // Virgoletta di troppo dopo un numero: "flex": 1"}
    if (c === '"' && /[\d]\s*$/.test(out) && /^\s*[,}\]]/.test(json.slice(i + 1, i + 12))) continue;
    if (c === '"') inStr = true;
    if (c === ',') {
      const rest = json.slice(i + 1).match(/^\s*[}\]]/);
      if (rest) continue;
    }
    out += c;
  }
  return out;
}

export function parseModelJson(text: string): unknown {
  const body = extractObject(text.replace(/<think>[\s\S]*?<\/think>/g, ''));
  try {
    return JSON.parse(body);
  } catch (first) {
    try {
      return JSON.parse(closeBrackets(repairJson(body)));
    } catch {
      try {
        // Una virgoletta fuori posto fa sbagliare anche la ricerca della fine dell'oggetto: si ripara prima.
        return JSON.parse(closeBrackets(extractObject(repairJson(text.slice(Math.max(0, text.indexOf('{')))))));
      } catch {
        throw first;
      }
    }
  }
}

export type BlueprintNode = {
  type: string;
  label: string;
  /** Uguale per i componenti affiancati nella stessa riga. */
  row?: number;
};

export type Blueprint = {
  name?: string;
  icon?: string;
  color?: string;
  nodes: BlueprintNode[];
  /** Caratteri di logica già scritti; 0 finché il modello lavora all'interfaccia. */
  codeChars: number;
};

const PREVIEW_TYPES =
  'text|button|input|textarea|list|image|switch|slider|select|progress|chart|stat|webGame|gamepad|audioRecorder|qrScanner';

function unescapeJson(s: string): string {
  try {
    return JSON.parse(`"${s}"`) as string;
  } catch {
    return s;
  }
}

/** Per ogni posizione richiesta trova la riga (`direction: "row"`) che la contiene direttamente. */
function findRows(ui: string, positions: number[]): (number | undefined)[] {
  const stack: { row?: number; start: number }[] = [];
  const rows: (number | undefined)[] = [];
  let next = 0;
  for (let i = 0; i < ui.length && next < positions.length; i++) {
    if (i === positions[next]) {
      // L'ultimo oggetto aperto è il componente stesso, il precedente è il suo contenitore.
      rows.push(stack[stack.length - 2]?.row);
      next++;
    }
    const c = ui[i];
    if (c === '{') stack.push({ start: i });
    else if (c === '}') stack.pop();
    else if (c === '"') {
      const top = stack[stack.length - 1];
      if (top && /^"direction"\s*:\s*"row"/.test(ui.slice(i, i + 40))) top.row = top.start;
      for (i++; i < ui.length && ui[i] !== '"'; i++) if (ui[i] === '\\') i++;
    }
  }
  return rows;
}

/** Legge la risposta ancora incompleta per mostrare l'app mentre prende forma. */
export function readBlueprint(partial: string): Blueprint {
  const codeAt = partial.search(/"code"\s*:\s*"/);
  const head = codeAt === -1 ? partial : partial.slice(0, codeAt);
  const field = (src: string, key: string) => {
    const m = src.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
    return m ? unescapeJson(m[1]) : undefined;
  };
  const uiAt = head.search(/"ui"\s*:\s*\{/);
  const manifest = uiAt === -1 ? head : head.slice(0, uiAt);
  const nodes: BlueprintNode[] = [];
  if (uiAt !== -1) {
    const ui = head.slice(uiAt);
    const re = new RegExp(`"type"\\s*:\\s*"(${PREVIEW_TYPES})"`, 'g');
    const hits = [...ui.matchAll(re)];
    const rows = findRows(ui, hits.map((m) => m.index));
    hits.forEach((m, i) => {
      const segment = ui.slice(m.index, hits[i + 1]?.index);
      const label =
        field(segment, 'text') ?? field(segment, 'label') ?? field(segment, 'placeholder') ?? field(segment, 'emptyText') ?? '';
      nodes.push({ type: m[1], label, row: rows[i] });
    });
  }
  return {
    name: field(manifest, 'name'),
    icon: field(manifest, 'icon'),
    color: field(manifest, 'color'),
    nodes,
    codeChars: codeAt === -1 ? 0 : partial.length - codeAt,
  };
}

const SPEC_PREVIEW: Record<string, string> = {
  text: 'text', input: 'input', button: 'button', stat: 'stat', progress: 'progress', chart: 'chart', image: 'image', collection: 'list',
  timer: 'progress', stopwatch: 'progress', quiz: 'select', flashcards: 'select', hangman: 'select', tic_tac_toe: 'image', connect_four: 'image', memory_pairs: 'image', drawing_board: 'webGame', keypad: 'image', arcade: 'webGame',
};

/** Come readBlueprint, ma per la scheda delle app a blocchi. */
export function readSpecBlueprint(partial: string): Blueprint {
  const field = (src: string, key: string) => {
    const m = src.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
    return m ? unescapeJson(m[1]) : undefined;
  };
  const at = partial.search(/"sections"\s*:/);
  const head = at === -1 ? partial : partial.slice(0, at);
  const hits = at === -1 ? [] : [...partial.slice(at).matchAll(/"type"\s*:\s*"(\w+)"/g)].filter((m) => SPEC_PREVIEW[m[1]]);
  const nodes = hits.map((m, i): BlueprintNode => {
    const segment = partial.slice(at + m.index, hits[i + 1] ? at + hits[i + 1].index : undefined);
    const label = field(segment, 'label') ?? field(segment, 'text') ?? field(segment, 'title') ?? '';
    return { type: SPEC_PREVIEW[m[1]], label: label.replace(/\{[^{}]*\}?/g, '…') };
  });
  return { name: field(head, 'name'), icon: field(head, 'icon'), color: field(head, 'color'), nodes, codeChars: 0 };
}
