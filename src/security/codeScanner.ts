/**
 * Analisi statica leggera sul codice generato.
 * Non sostituisce una sandbox robusta: limita superficie d'attacco comune.
 */

const FORBIDDEN_PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'eval(', re: /\beval\s*\(/i },
  { name: 'Function(', re: /\bFunction\s*\(/ },
  { name: 'new Function', re: /\bnew\s+Function\b/i },
  { name: 'require(', re: /\brequire\s*\(/ },
  { name: 'import()', re: /\bimport\s*\(/ },
  {
    name: 'import (ESM)',
    re: /\bimport\s+(?:type\s+)?[\w*{}\s,$]+\s+from\s+['"`]/,
  },
  { name: 'import side-effect', re: /\bimport\s+['"`]/ },
  { name: 'export (ESM)', re: /\bexport\s+(default\s+)?/ },
  { name: 'process', re: /\bprocess\b/ },
  { name: 'global', re: /\bglobalThis\b|\bglobal\b/ },
  { name: 'child_process', re: /child_process/ },
  { name: 'Linking diretto', re: /\bLinking\s*\./ },
  { name: '__dirname', re: /\b__dirname\b/ },
  { name: '__filename', re: /\b__filename\b/ },
  { name: 'fs access', re: /\bfs\.\b|node:fs|react-native-fs|expo-file-system\/FileSystem\b/ },
  { name: 'accesso a constructor', re: /\.\s*constructor\b/ },
  { name: '__proto__', re: /\b__proto__\b/ },
  { name: 'dynamic import', re: /\bimport\s*\(\s*['"`]/ },
];

const SUSPICIOUS_LOOP_PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'while(true)', re: /\bwhile\s*\(\s*true\s*\)/ },
  { name: 'for(;;)', re: /\bfor\s*\(\s*;\s*;\s*\)/ },
];

/**
 * Sostituisce con spazi il contenuto di stringhe e commenti così i regex non matchano
 * false positive (es. la parola "eval" in un messaggio utente tra virgolette).
 * Il codice dentro ${...} dei template literal resta visibile: viene eseguito davvero.
 */
function maskStringsLineAndBlockComments(code: string): string {
  let result = '';
  let i = 0;
  /** Per ogni ${ aperto, quante graffe annidate restano da chiudere prima di tornare nel template. */
  const templateDepth: number[] = [];

  const readTemplate = () => {
    while (i < code.length) {
      const c = code[i];
      if (c === '\\') { result += '  '; i += 2; continue; }
      if (c === '`') { result += c; i++; return; }
      if (c === '$' && code[i + 1] === '{') {
        result += '${';
        i += 2;
        templateDepth.push(0);
        return;
      }
      result += c === '\n' ? '\n' : ' ';
      i++;
    }
  };

  while (i < code.length) {
    const c = code[i];
    const next = code[i + 1] ?? '';

    if (c === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n') { result += ' '; i++; }
      continue;
    }
    if (c === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end === -1 ? code.length : end + 2;
      result += ' '.repeat(stop - i);
      i = stop;
      continue;
    }
    if (c === '"' || c === "'") {
      result += c;
      i++;
      while (i < code.length && code[i] !== c && code[i] !== '\n') {
        if (code[i] === '\\') { result += '  '; i += 2; continue; }
        result += ' ';
        i++;
      }
      if (i < code.length) { result += code[i]; i++; }
      continue;
    }
    if (c === '`') {
      result += c;
      i++;
      readTemplate();
      continue;
    }
    if (templateDepth.length > 0) {
      const top = templateDepth.length - 1;
      if (c === '{') templateDepth[top]++;
      if (c === '}') {
        if (templateDepth[top] === 0) {
          templateDepth.pop();
          result += c;
          i++;
          readTemplate();
          continue;
        }
        templateDepth[top]--;
      }
    }
    result += c;
    i++;
  }

  return result;
}

export type CodeScanResult =
  | { ok: true }
  | { ok: false; reason: string };

export function scanGeneratedCode(code: string): CodeScanResult {
  const masked = maskStringsLineAndBlockComments(code);
  for (const { name, re } of FORBIDDEN_PATTERNS) {
    if (re.test(masked)) {
      return { ok: false, reason: `Pattern vietato: ${name}` };
    }
  }
  for (const { name, re } of SUSPICIOUS_LOOP_PATTERNS) {
    if (re.test(masked)) {
      return { ok: false, reason: `Possibile loop infinito: ${name}` };
    }
  }
  return { ok: true };
}
