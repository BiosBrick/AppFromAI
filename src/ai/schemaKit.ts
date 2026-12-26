/** Pezzi comuni agli schemi JSON imposti ai modelli locali. */
export type Schema = Record<string, unknown>;

export const oneOf = (...values: string[]): Schema => ({ type: 'string', enum: values });
export const obj = (properties: Record<string, Schema>, required: string[]): Schema => ({
  type: 'object', properties, required, additionalProperties: false,
});

export const ICON_NAMES = [
  'add', 'remove', 'close', 'checkmark', 'checkmark-circle', 'trash', 'create', 'save', 'refresh', 'search', 'settings',
  'home', 'list', 'grid', 'time', 'timer', 'alarm', 'calendar', 'stats-chart', 'bar-chart', 'trending-up', 'pie-chart',
  'play', 'pause', 'stop', 'play-skip-forward', 'arrow-forward', 'arrow-back', 'swap-horizontal', 'share', 'copy',
  'camera', 'image', 'mic', 'location', 'map', 'navigate', 'call', 'mail', 'chatbubble', 'notifications', 'flashlight',
  'qr-code', 'barcode', 'calculator', 'wallet', 'cash', 'card', 'cart', 'basket', 'pricetag', 'gift', 'barbell', 'bicycle',
  'walk', 'heart', 'fitness', 'medkit', 'water', 'restaurant', 'cafe', 'pizza', 'nutrition', 'wine', 'leaf', 'flower', 'paw',
  'book', 'school', 'bulb', 'help-circle', 'information-circle', 'star', 'trophy', 'medal', 'flame', 'flash', 'happy', 'sad',
  'moon', 'sunny', 'cloud', 'musical-notes', 'color-palette', 'game-controller', 'rocket', 'dice', 'globe', 'flag', 'airplane',
  'car', 'bed', 'briefcase', 'document-text', 'folder', 'key', 'lock-closed', 'person', 'people', 'construct', 'speedometer', 'compass'
];
