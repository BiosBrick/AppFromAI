/** AUTO-GENERATED — do not edit. Run "npm run update-registry". */

import type { BlockRegistryEntry, BlockManifest } from '../engine/BlockTypes';

import { manifest as SmartCalculatorManifest, Component as SmartCalculatorComponent, schema as SmartCalculatorSchema, ragText as SmartCalculatorRag, example as SmartCalculatorExample } from './smart-calculator';
import { manifest as Game2dCasualManifest, Component as Game2dCasualComponent, schema as Game2dCasualSchema, ragText as Game2dCasualRag, example as Game2dCasualExample } from './game-2d-casual';

export const BUILTIN_BLOCKS: BlockRegistryEntry[] = [
  {
    manifest: SmartCalculatorManifest as BlockManifest,
    Component: SmartCalculatorComponent,
    schema: SmartCalculatorSchema,
    ragText: SmartCalculatorRag,
    example: SmartCalculatorExample,
    exposedApis: SmartCalculatorManifest.exposedActions.map((a) => a.name),
    exposedComponents: [],
  },
  {
    manifest: Game2dCasualManifest as BlockManifest,
    Component: Game2dCasualComponent,
    schema: Game2dCasualSchema,
    ragText: Game2dCasualRag,
    example: Game2dCasualExample,
    exposedApis: Game2dCasualManifest.exposedActions.map((a) => a.name),
    exposedComponents: [],
  },
];

// Backward-compatible alias for callers that expect a function
export function getBuiltinBlocks() { return BUILTIN_BLOCKS; }
