# MetaApp - Development Rules

## Critical Constraints
1. **NEVER** use the term "llama.rn" in any UI-facing text, settings labels, or documentation visible to end users. The on-device provider must be labeled "On-Device".
2. **Claude option removed**: The Claude provider has been renamed to a generic "LLM Provider" (Anthropic-compatible). No more "Claude" branding in the app UI.
3. **AppFromAI → MetaApp**: All references, app names, slugs, and permissions use "MetaApp" exclusively.
4. **No Hardcoding**: Categories, themes, layouts, blocks must be loaded dynamically via their respective Loaders. No static arrays or switch/case dispatches for extendable items.

## MCP Persistence
After every significant step (file edits, commits, pushes), call `memory__add_observations` to save project state under entity "Status_P7".

## Phased Work
Each phase gets its own Git branch: `feature/p7-phase[N]-...`. PRs are created per phase completion.
