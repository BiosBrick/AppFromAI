import type { BlockManifest } from '../engine/BlockTypes';

export const manifest: BlockManifest = {
  id: 'game-2d-casual',
  name: 'Game 2D Casual',
  version: '1.0.0',
  ragContext:
    'A 2D casual game module that provides a canvas-based game loop with input handling, collision detection, sprite management, and score tracking. Suitable for arcade, puzzle, runner, and platformer games.',
  exposedActions: [
    {
      name: 'startGame',
      signature: 'startGame(config: object) → void',
      parameters: [{ name: 'config', type: 'object' }],
      returns: 'void',
      description: 'Start the game loop with the given configuration.',
    },
    {
      name: 'stopGame',
      signature: 'stopGame() → void',
      parameters: [],
      returns: 'void',
      description: 'Stop the game loop and reset state.',
    },
    {
      name: 'setScore',
      signature: 'setScore(value: number) → void',
      parameters: [{ name: 'value', type: 'number' }],
      returns: 'void',
      description: 'Update the current game score.',
    },
    {
      name: 'addSprite',
      signature: 'addSprite(def: object) → string',
      parameters: [{ name: 'def', type: 'object' }],
      returns: 'string',
      description: 'Add a sprite to the game scene. Returns sprite ID.',
    },
    {
      name: 'removeSprite',
      signature: 'removeSprite(id: string) → void',
      parameters: [{ name: 'id', type: 'string' }],
      returns: 'void',
      description: 'Remove a sprite by its ID.',
    },
    {
      name: 'checkCollision',
      signature: 'checkCollision(a: string, b: string) → boolean',
      parameters: [{ name: 'a', type: 'string' }, { name: 'b', type: 'string' }],
      returns: 'boolean',
      description: 'Check if two sprites collide.',
    },
  ],
};

export const ragText =
  'Game 2D Casual module exposing game actions: startGame(config), stopGame(), setScore(value), addSprite(def), removeSprite(id), checkCollision(a,b). Use these via api.modules.run("game-2d-casual", "actionName", params) for canvas-based casual games.';

export const example = {
  usage: [
    'api.modules.run("game-2d-casual", "startGame", { gravity: 0.65, width: 360, height: 600 })',
    'api.modules.run("game-2d-casual", "setScore", { value: 42 })',
    'api.modules.run("game-2d-casual", "addSprite", { def: { id: "player", x: 30, y: 470, w: 26, h: 32 } })',
  ],
};

export const schema = {
  type: 'object',
  properties: {
    actions: {
      type: 'object',
      required: ['startGame', 'stopGame'],
    },
  },
};

function gameBlockStyle(bgHex: string) {
  const r = parseInt(bgHex.slice(1, 3), 16);
  const g = parseInt(bgHex.slice(3, 5), 16);
  const b = parseInt(bgHex.slice(5, 7), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

export const Component = function Game2DCasualComponent({
  node, ctx, nodeKey,
}: {
  node: Record<string, unknown>;
  ctx: any;
  nodeKey: string;
}) {
  const themeColors = (node.theme as any)?.colors ?? {};
  const style = {
    backgroundColor: gameBlockStyle((themeColors.bg as string) || '#132240'),
    padding: 8,
    borderRadius: 12,
  };

  return (
    <div style={style} key={nodeKey}>
      <p style={{ color: '#e2e8f0' }}>Game 2D Casual Block</p>
    </div>
  );
};
