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
      return JSON.parse(repairJson(body));
    } catch {
      throw first;
    }
  }
}

export type BlueprintNode = { type: string; label: string };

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
    hits.forEach((m, i) => {
      const segment = ui.slice(m.index, hits[i + 1]?.index);
      const label =
        field(segment, 'text') ?? field(segment, 'label') ?? field(segment, 'placeholder') ?? field(segment, 'emptyText') ?? '';
      nodes.push({ type: m[1], label });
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
