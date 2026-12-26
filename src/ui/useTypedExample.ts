import { useEffect, useState } from 'react';

/** Scrive un esempio alla volta, come se qualcuno stesse digitando. Da fermo mostra l'esempio intero. */
export function useTypedExample(examples: string[], active: boolean, still: boolean): { index: number; text: string } {
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(0);
  const full = examples[index % examples.length] ?? '';

  useEffect(() => {
    if (!active || still) return;
    const done = length >= full.length;
    const id = setTimeout(() => {
      if (done) { setIndex((i) => (i + 1) % examples.length); setLength(0); } else setLength((n) => n + 2);
    }, done ? 2600 : 45);
    return () => clearTimeout(id);
  }, [active, still, length, full, examples.length]);

  return { index: index % examples.length, text: still ? full : full.slice(0, length) };
}
