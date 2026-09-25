import type { GeneratedModulePayload } from '../types/generatedModule';

/** Provider-neutral contract. Secrets must be supplied by a trusted server/proxy, never bundled in an Android client. */
export type AIProvider = {
  readonly id: string;
  readonly displayName: string;
  generate(input: AIRequest): Promise<AIResponse>;
};

export type AIRequest = { prompt: string; system?: string; projectMemory?: ProjectMemory };
export type AIResponse = { text: string; model?: string; usage?: { inputTokens?: number; outputTokens?: number } };
export type ProjectMemory = {
  requirements: string[];
  architecture: string[];
  dependencies: string[];
  codingRules: string[];
  decisions: string[];
  knownBugs: string[];
  updatedAt: string;
};

/** Google Gemini adapter. Point endpoint at a server-side proxy; do not put GEMINI_API_KEY in the mobile bundle. */
export function createGeminiProvider(endpoint: string): AIProvider {
  return {
    id: 'gemini',
    displayName: 'Google Gemini',
    async generate(input) {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
      if (!response.ok) throw new Error(`Gemini proxy request failed: HTTP ${response.status}`);
      const data = await response.json() as { text?: string; model?: string; usage?: AIResponse['usage'] };
      if (!data.text) throw new Error('Gemini proxy returned no text');
      return data;
    },
  };
}

export type AgentId = 'coding' | 'ui' | 'architecture' | 'debugging' | 'testing' | 'security' | 'performance' | 'documentation' | 'technology';
export type AgentTask = { agent: AgentId; status: 'idle' | 'working' | 'passed' | 'failed'; summary: string };

export const DEFAULT_AGENT_TASKS: AgentTask[] = [
  { agent: 'architecture', status: 'idle', summary: 'Analyse requirements and choose a maintainable architecture.' },
  { agent: 'coding', status: 'idle', summary: 'Generate and modify source code.' },
  { agent: 'ui', status: 'idle', summary: 'Create adaptive Jetpack Compose UI.' },
  { agent: 'testing', status: 'idle', summary: 'Create and execute automated tests.' },
  { agent: 'debugging', status: 'idle', summary: 'Read compiler/runtime errors and propose bounded fixes.' },
  { agent: 'security', status: 'idle', summary: 'Review permissions, auth, dependencies and configuration.' },
  { agent: 'performance', status: 'idle', summary: 'Detect inefficient code and performance regressions.' },
  { agent: 'documentation', status: 'idle', summary: 'Generate project documentation and change summaries.' },
  { agent: 'technology', status: 'idle', summary: 'Check deprecated APIs and safe dependency updates.' },
];

export type BuildResult = { status: 'BUILD SUCCESS' | 'BUILD FAILED' | 'NOT RUN'; artifactPath?: string; error?: string; tests?: 'TESTS PASSED' | 'TESTS FAILED' | 'NOT RUN' };

export function emptyBuildResult(): BuildResult { return { status: 'NOT RUN', tests: 'NOT RUN' }; }

export function isGeneratedModule(value: unknown): value is GeneratedModulePayload { return typeof value === 'object' && value !== null; }
