import type { MotherApi } from '../src/capabilities/types';
import { runAction, tryCompileModuleActions } from '../src/modules/moduleRunner';
import { interpolate, readPath, resolveInput } from '../src/modules/template';
import { buildInitialState, isVisible, missingControlValues, visibilityOf, walkUi } from '../src/modules/uiTree';
import { API_METHODS } from '../src/modules/wiringCheck';
import type { GeneratedModulePayload } from '../src/types/generatedModule';
import type { UiNode } from '../src/types/uiNodes';

/** Usa un'app come farebbe una persona: vede solo ciò che è a schermo e preme solo ciò che c'è. */
export class AppDriver {
  state: Record<string, unknown>;
  /** Tutto ciò che l'app ha chiesto al telefono, es. "sound.play(bell)". */
  calls: string[] = [];
  store: Record<string, string>;
  private skew = 0;
  private actions;
  private visibility;
  private api: MotherApi;
  private realNow = Date.now;

  constructor(readonly module: GeneratedModulePayload, store: Record<string, string> = {}, replies: Record<string, unknown> = {}) {
    const compiled = tryCompileModuleActions(module.code);
    if (!compiled.ok) throw new Error(compiled.error);
    this.actions = compiled.actions;
    this.store = store;
    this.state = buildInitialState(module.ui);
    this.visibility = visibilityOf(module.ui);
    const answers: Record<string, unknown> = {
      'camera.takePhoto': { uri: 'file:///foto.jpg' }, 'files.save': { uri: 'file:///salvata.jpg' }, 'qrScanner.scan': '8001234567890',
      'location.getCurrentPosition': { latitude: 41.9, longitude: 12.5 }, 'audioRecorder.stop': { uri: 'file:///voce.m4a' },
      'sensors.getAccelerometer': { x: 0, y: 3, z: 4 }, 'sensors.getMagnetometer': { x: 0, y: 1, z: 0 }, 'sensors.getLight': { illuminance: 80 }, 'sensors.getBarometer': { pressure: 1013 },
      ...replies,
    };
    const group = (name: string) => Object.fromEntries((API_METHODS[name]).map((method) => [method, async (...args: unknown[]) => {
        if (name === 'storage') {
          if (method === 'save') this.store[String(args[0])] = JSON.stringify(args[1]);
          return method === 'load' && this.store[String(args[0])] ? JSON.parse(this.store[String(args[0])]) : null;
        }
        this.calls.push(`${name}.${String(method)}(${args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(', ')})`);
        const reply = answers[`${name}.${String(method)}`];
        if (reply instanceof Error) throw reply;
        return reply;
      }]));
    this.api = Object.fromEntries(Object.keys(API_METHODS).map((n) => [n, group(n)])) as unknown as MotherApi;
  }

  static async open(module: GeneratedModulePayload, store?: Record<string, string>, replies?: Record<string, unknown>): Promise<AppDriver> {
    const app = new AppDriver(module, store, replies);
    if (module.ui.type === 'screen' && module.ui.onFocus) await app.run(module.ui.onFocus, {});
    app.state = { ...missingControlValues(module.ui, app.state), ...app.state };
    return app;
  }

  async run(action: string, input: Record<string, unknown>): Promise<void> {
    Date.now = () => this.realNow() + this.skew;
    try {
      const patch = await runAction(this.actions, action, this.api, input, this.state, { silent: true });
      this.state = { ...this.state, ...patch };
    } finally {
      Date.now = this.realNow;
    }
  }

  private visible(): UiNode[] {
    const out: UiNode[] = [];
    walkUi(this.module.ui, (n) => { if ((this.visibility.get(n) ?? []).every((c) => isVisible(c, this.state))) out.push(n); });
    return out;
  }

  /** Ciò che si legge sullo schermo, una riga per componente. */
  screen(): string {
    return this.visible().flatMap((n): string[] => {
      const v = 'bind' in n && n.bind ? readPath(this.state, n.bind) : undefined;
      switch (n.type) {
        case 'text': return [n.bind ? String(v ?? '') : interpolate(n.text ?? '', this.state)];
        case 'button': return [`[${interpolate(n.text, this.state)}]`];
        case 'stat': return [`${n.label}: ${String(v)}${n.unit ? ` ${n.unit}` : ''}`];
        case 'progress': return [`${interpolate(n.label ?? '', this.state)} (${String(v)}/${n.maxBind ? String(this.state[n.maxBind]) : n.max})`];
        case 'list': return Array.isArray(v) && v.length ? v.map((r) => `• ${r.done ? '✓ ' : ''}${r.title}${r.sub ? ` | ${r.sub}` : ''}${r.value ? ` | ${r.value}` : ''}`) : [n.emptyText ?? ''];
        case 'chart': return [`grafico ${JSON.stringify(v)}`];
        case 'input': case 'textarea': return [`‹${n.placeholder}› ${String(v ?? '')}`];
        case 'select': return [`${n.label ?? ''}(${n.options.map((o) => (o.value === String(v) ? `*${o.label}*` : o.label)).join('/')})`];
        case 'slider': case 'switch': return [`${n.label} = ${String(v)}`];
        case 'image': return [`foto ${String(v)}`];
        default: return [];
      }
    }).filter((l) => l.trim()).join('\n');
  }

  async press(label: string): Promise<void> {
    const b = this.visible().find((n) => n.type === 'button' && interpolate(n.text, this.state) === label);
    if (!b || b.type !== 'button' || !b.action) throw new Error(`Tasto "${label}" assente. Schermo:\n${this.screen()}`);
    await this.run(b.action, resolveInput(b.actionInput, this.state));
  }

  /** Compila un campo cercandolo per etichetta, segnaposto o nome; per le scelte accetta il testo dell'opzione. */
  async set(field: string, value: unknown): Promise<void> {
    const nodes = this.visible();
    const n = nodes.find((x) => ('placeholder' in x && x.placeholder === field) || ('label' in x && x.label === field) || ('bind' in x && x.bind === field && x.type !== 'text' && x.type !== 'list')
      || (x.type === 'select' && x.options.some((o) => o.label === value) && field === '')) as Extract<UiNode, { bind?: string }> | undefined;
    if (!n || !('bind' in n) || !n.bind) throw new Error(`Campo "${field}" assente. Schermo:\n${this.screen()}`);
    const v = n.type === 'select' ? n.options.find((o) => o.label === value)?.value : value;
    if (v === undefined) throw new Error(`Opzione "${String(value)}" assente in ${field}`);
    this.state = { ...this.state, [n.bind]: v };
    if ('action' in n && n.action) await this.run(n.action, { value: v });
  }

  /** Tocca una riga di un elenco, il suo cerchietto o la sua croce. */
  async row(title: string, what: 'itemAction' | 'toggleAction' | 'deleteAction' = 'itemAction'): Promise<void> {
    for (const n of this.visible()) {
      if (n.type !== 'list' || !n[what]) continue;
      const item = (this.state[n.bind] as { id: string; title: string }[]).find((r) => r.title === title);
      if (item) return this.run(n[what] as string, { item, id: item.id });
    }
    throw new Error(`Riga "${title}" assente. Schermo:\n${this.screen()}`);
  }

  /** Fa passare del tempo: scattano i timer attivi, come sul telefono. */
  async wait(seconds: number): Promise<void> {
    const due = new Map<UiNode, number>();
    for (const end = this.skew + seconds * 1000; this.skew < end; ) {
      this.skew += 100;
      for (const n of this.visibility.keys()) {
        if (n.type !== 'timer' || (n.activeBind && !this.state[n.activeBind])) continue;
        const at = due.get(n) ?? this.skew - 100 + (n.intervalMs ?? 1000);
        if (this.skew >= at) { await this.run(n.tickAction, { tick: true }); due.set(n, at + (n.intervalMs ?? 1000)); } else due.set(n, at);
      }
    }
  }
}
