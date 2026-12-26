import { ICON_NAMES, obj, oneOf, type Schema } from './schemaKit';

/**
 * Schema JSON della risposta, imposto da Ollama durante la scrittura: i modelli piccoli
 * non possono più dimenticare l'action di un pulsante, inventare componenti o chiudere
 * una graffa nel posto sbagliato. Il contenuto resta libero.
 */

/** I limiti evitano che il modello si incanti dentro un valore (es. "#000000000…"). */
const str: Schema = { type: 'string', maxLength: 80 };
const long: Schema = { type: 'string', maxLength: 400 };
const color: Schema = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' };
const num: Schema = { type: 'number' };
const bool: Schema = { type: 'boolean' };
const ICONS = oneOf(...ICON_NAMES);

const LAYOUT = obj({ flex: num, width: str, marginTop: num, marginBottom: num, alignSelf: oneOf('flex-start', 'center', 'flex-end', 'stretch'), textAlign: oneOf('left', 'center', 'right') }, []);
const STYLE = obj({ color, backgroundColor: color, fontSize: num, fontWeight: oneOf('400', '500', '600', '700', '800'), borderRadius: num, padding: num, opacity: num }, []);
const common = { layout: LAYOUT, visibleWhen: str };
const children: Schema = { type: 'array', items: { $ref: '#/$defs/node' } };

const node = (type: string, properties: Record<string, Schema>, required: string[]): Schema =>
  obj({ type: { type: 'string', enum: [type] }, ...properties, ...common }, ['type', ...required]);

const TEXT_VARIANT = oneOf('display', 'title', 'subtitle', 'body', 'caption');
const BUTTON = { id: str, text: str, icon: ICONS, variant: oneOf('primary', 'secondary', 'danger', 'ghost') };

const NODES: Schema[] = [
  node('text', { text: long, variant: TEXT_VARIANT, style: STYLE }, ['text']),
  node('text', { bind: str, variant: TEXT_VARIANT, style: STYLE }, ['bind']),
  node('button', { ...BUTTON, action: str, actionInput: { type: 'object' }, style: STYLE }, ['id', 'text', 'action']),
  node('button', { ...BUTTON, navigate: str, style: STYLE }, ['id', 'text', 'navigate']),
  node('input', { id: str, bind: str, placeholder: long, keyboardType: oneOf('default', 'numeric', 'decimal-pad') }, ['id', 'bind', 'placeholder']),
  node('textarea', { id: str, bind: str, placeholder: long }, ['id', 'bind', 'placeholder']),
  node('switch', { id: str, bind: str, label: str, action: str }, ['id', 'bind', 'label']),
  node('slider', { id: str, bind: str, label: str, min: num, max: num, step: num, unit: str, action: str }, ['id', 'bind', 'label', 'min', 'max', 'step']),
  node('select', { id: str, bind: str, label: str, options: { type: 'array', items: obj({ label: str, value: str }, ['label', 'value']) }, action: str }, ['id', 'bind', 'options']),
  node('list', { bind: str, emptyText: long, titleKey: str, subtitleKey: str, valueKey: str, iconKey: str, doneKey: str, itemAction: str, toggleAction: str, deleteAction: str }, ['bind', 'emptyText', 'titleKey']),
  node('stat', { bind: str, label: str, unit: str, icon: ICONS }, ['bind', 'label']),
  node('progress', { bind: str, max: num, maxBind: str, variant: oneOf('bar', 'ring'), label: str, size: num }, ['bind']),
  node('chart', { bind: str, kind: oneOf('bar', 'line', 'donut'), height: num, emptyText: long }, ['bind', 'kind']),
  node('image', { bind: str, height: num }, ['bind', 'height']),
  node('icon', { name: ICONS, size: num, color }, ['name']),
  node('divider', {}, []),
  node('card', { components: children }, ['components']),
  node('box', { direction: oneOf('row', 'column'), gap: num, wrap: bool, alignItems: oneOf('stretch', 'flex-start', 'center', 'flex-end'), justifyContent: oneOf('flex-start', 'center', 'flex-end', 'space-between', 'space-around'), components: children }, ['direction', 'components']),
  node('timer', { id: str, tickAction: str, intervalMs: num, activeBind: str }, ['id', 'tickAction', 'intervalMs', 'activeBind']),
];

const THEME = obj({ bg: color, surface: color, border: color, primary: color, text: color, muted: color }, ['bg', 'surface', 'border', 'primary', 'text', 'muted']);
const GAME: Schema = { type: 'array', items: node('webGame', { id: str, width: num, height: num }, ['id', 'width', 'height']), minItems: 1, maxItems: 1 };
const SCREEN_PROPS = { type: oneOf('screen'), title: str, onFocus: str, gap: num, theme: THEME, components: children };
const SCREEN = obj(SCREEN_PROPS, ['type', 'title', 'components']);

/** Un gioco in tempo reale va permesso solo se richiesto: altrimenti il modello lo sceglie anche per una calcolatrice. */
export const isGameRequest = (request: string) => /gioc(?!ator)|game|arcade|spiel|juego|\bjeu|platform|shooter|webGame/i.test(request);

/** Giochi a turni o di parole: si fanno con tasti ed elenchi, non su una tela. */
const TURN_GAME = /quiz|trivia|domand|question|pregunt|tris\b|tic.?tac|impiccat|hangman|memory|memoria|cart[ae]\b|\bcards?\b|parol|word|indovin|guess|dama\b|scacch|chess|sudoku|mastermind|dad[oi]\b|dice|tombola|bingo|punteggi|score ?board|calcol|\bmath/i;

/** `canvas`: gioco d'azione, solo su tela. `none`: app o gioco a turni. `any`: decide il modello (modifiche a un'app esistente). */
export type GameMode = 'none' | 'any' | 'canvas';
export const gameModeOf = (request: string): GameMode =>
  isGameRequest(request) && !TURN_GAME.test(request) ? 'canvas' : 'none';

export const appSchema = (game: GameMode): Schema => ({
  ...obj(
    {
      // Ragionare dentro lo schema: con il ragionamento libero Ollama a volte ignora il formato.
      plan: { type: 'string', maxLength: 1200 },
      manifest: obj(
        {
          id: str, name: str, version: str, runtime: oneOf('javascript'), icon: ICONS, color,
          permissions: { type: 'array', items: oneOf('camera', 'audioRecorder', 'qrScanner', 'torch', 'location', 'sensors', 'linking', 'storage', 'network', 'notifications') },
          entry: oneOf('logic.js'), ui: oneOf('ui.json'),
        },
        ['id', 'name', 'version', 'runtime', 'icon', 'color', 'permissions', 'entry', 'ui']
      ),
      ui: {
        anyOf: [
          // Un'app a schermata unica senza onFocus parte quasi sempre con i valori vuoti.
          ...(game !== 'canvas' ? [obj(SCREEN_PROPS, ['type', 'title', 'onFocus', 'theme', 'components'])] : []),
          ...(game !== 'none' ? [obj({ type: oneOf('screen'), title: str, gap: num, theme: THEME, components: GAME }, ['type', 'title', 'theme', 'components'])] : []),
          ...(game !== 'canvas' ? [obj({ type: oneOf('navigator'), initialScreen: str, theme: THEME, screens: { type: 'object', additionalProperties: SCREEN } }, ['type', 'initialScreen', 'theme', 'screens'])] : []),
        ],
      },
      code: { type: 'string' },
    },
    ['plan', 'manifest', 'ui', 'code']
  ),
  $defs: { node: { anyOf: NODES } },
});
