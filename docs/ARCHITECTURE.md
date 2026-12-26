# Architecture

How AppFromAi turns a sentence into an app, and what that app can do. For installation and an overview, see the [README](../README.md).

- [Generation](#generation)
- [What is inside an app](#what-is-inside-an-app)
- [Capabilities](#capabilities)
- [Interface components](#interface-components)
- [Games](#games)
- [Apps that call other apps](#apps-that-call-other-apps)
- [Checks and sandbox](#checks-and-sandbox)
- [Project structure](#project-structure)

## Generation

There are two paths, chosen by the AI in use.

| | Ollama and on-phone models | OpenAI and Claude |
|---|---|---|
| The model writes | A spec: sections, lists, formulas, buttons, effects | The module: manifest, interface and JavaScript |
| The app is built by | The engine, from tested blocks | The generated code |
| When a request does not fit | It falls back to generated JavaScript | Not applicable |

The closest entries of a [library of tested recipes](../src/blocks/recipes.ts) are added to each spec request, because a small model imitates well what it can see.

## What is inside an app

Every generated app is a **module** — a single, self-contained JSON object with three parts:

```json
{
  "manifest": {
    "id": "voice-notes",
    "name": "Voice Notes",
    "version": "1.0.0",
    "runtime": "javascript",
    "permissions": ["audioRecorder", "storage"]
  },
  "ui": {
    "type": "navigator",
    "initialScreen": "home",
    "screens": {
      "home": {
        "type": "screen",
        "title": "Voice Notes",
        "onFocus": "loadNotes",
        "components": [
          { "type": "list", "bind": "notes", "emptyText": "No recordings yet" },
          { "type": "button", "id": "rec", "text": "Record", "action": "startRecording" }
        ]
      },
      "record": {
        "type": "screen",
        "title": "Recording",
        "components": [
          { "type": "text", "bind": "status", "text": "Ready" },
          { "type": "button", "id": "stop", "text": "Stop & Save", "action": "stopRecording" }
        ]
      }
    }
  },
  "code": "module.exports = { actions: { async loadNotes(api, input, state) { ... }, async startRecording(api, input, state) { ... }, async stopRecording(api, input, state) { ... } } };"
}
```

**The manifest** declares identity, icon, color and permissions.  
**The UI** is a declarative tree of native components — screens, inputs, buttons, lists, images, even a full game canvas with a physics ticker.  
**The code** is JavaScript that runs in a secure sandbox, calling a rich, permission-gated API.

With OpenAI and Claude the AI writes all three; with Ollama the engine builds them from the spec. Before saving, AppFromAi validates the module, compiles it and **runs every action against a simulated API**, first with empty fields and then with filled ones. If something breaks, the exact error goes back to the model for a fix (up to three attempts).

## Capabilities

| Capability | API |
|---|---|
| Camera & photos | `api.camera.takePhoto()` |
| Audio recording | `api.audioRecorder.start()` / `.stop()` |
| Loudness around the phone | `api.audioRecorder.getLevel()` |
| Generated sounds, notes, melodies, metronome | `api.sound.play('bell' / 'C4 E4 G4' / 'tick 120 4', { loop })` / `.stop()` |
| Audio playback | `api.audioPlayer.play(uri)` |
| GPS & location | `api.location.getCurrentPosition()` |
| Motion & sensors | `api.sensors.getAccelerometer()` |
| Step counter | `api.sensors.getSteps()` |
| File storage | `api.files.save(key, uri)` |
| Key-value storage | `api.storage.save / load / list / delete` |
| Local notifications and reminders | `api.notifications.schedule(title, body, delay)` |
| Text-to-speech | `api.tts.speak(text, { language: 'en-US' })` |
| Haptic feedback | `api.haptics.impact('medium')` |
| Clipboard | `api.clipboard.set(text)` / `.get()` |
| Share sheet | `api.share.text(str)` / `.file(uri)` |
| QR / barcode scanner | `api.qrScanner.scan()` |
| Torch / flashlight | `api.torch.setEnabled(true)` |
| HTTP network fetch | `api.network.fetch(url, options)` |
| Phone / SMS / email | `api.linking.dialPhone / sendSms / composeEmail` |
| Cross-module calls | `api.modules.run(id, action, input)` |

`api.network.fetch` is off by default for generated apps. To enable it, set `EXPO_PUBLIC_ENABLE_MODULE_NETWORK=true` in `.env`.

## Interface components

`text` · `button` · `input` · `textarea` · `switch` · `slider` · `select` · `list` (checkbox, tap and delete actions) · `stat` · `progress` (bar, ring) · `chart` (bar, line, donut) · `image` · `icon` · `divider` · `card` · `box` · `timer` · `gameView` · `gamepad` · `webGame` · `audioRecorder` · `qrScanner`

Any component can be shown conditionally with `visibleWhen`, and texts can include `{{state}}` values.

## Games

There are two ways to get a game:

- **With Ollama**, the AI picks and themes one of nine built-in arcade games: dodge, catch, shoot, flappy, runner, breakout, snake, tap and maze. Rules, score, levels and record are already built and tested.
- **With OpenAI or Claude**, or when a request does not fit the spec, the AI writes a canvas game in JavaScript. It runs in its own WebView and is tried out before it is saved.

```
"A space game: I dodge the meteors and it gets faster and faster"
```

## Apps that call other apps

```js
// Inside any module's action
const result = await api.modules.run("tax-calculator", "compute", { amount: 500 });
// → { total: 610, vatAmount: 110 }
```

This enables runtime composition:  
**snap a photo → run it through an OCR module → save the result → send a notification**  
Each step is an independent module, composable without integration code.

## Checks and sandbox

> The sandbox limits mistakes and casual misuse. It is not a boundary against deliberately hostile code: paste only modules you trust.

### Before a module is saved

- `eval`, `Function`, `new Function`, `require`, `import`, `process`, `global`, `__dirname` — all statically blocked
- The entire module is Zod-validated against a strict schema
- Every declared UI action must exist in the compiled code

### Before a module runs

- A consent screen lists the sensitive features the module declares: camera, microphone, QR scanner, torch, location, sensors, links, notifications and network. The choice is remembered and can be reset. Private storage, clipboard, sharing, sound, speech and vibration do not ask
- Only permissions declared in the manifest and granted by the user are active

### While a module runs

- The sandbox API is the only interface to native capabilities — no other native access is offered
- Actions stop after 8 seconds of inactivity; waiting for the camera, a scan or the microphone does not count
- Host globals such as `fetch` are hidden, and `api.network.fetch` is off by default. This is not a complete network block: images and audio can still load a remote address
- Games run in a WebView whose content policy blocks external requests unless network access is granted
- Return values must be JSON-serializable
- Cross-module call depth is capped at 3 levels

### In the interface

- The renderer validates every node type before rendering
- Unknown or malformed nodes are silently dropped — the app never crashes on bad AI output

## Project structure

```
app/
  (tabs)/
    index.tsx        Generate screen — the main prompt interface
    modules.tsx      Module library — browse, open, delete
    settings.tsx     AI provider, language
  module/[id].tsx    Module runner — permission gate + live renderer
  _layout.tsx        Root layout, providers

src/
  ai/
    aiClient.ts      LLM request pipeline (Ollama / OpenAI / Claude)
    modulePrompt.ts  System prompt engineering — the full generation contract
    providers.ts     Claude, OpenAI-compatible and Ollama requests
    transport.ts     Streaming HTTP with cancellation
    parseResponse.ts JSON repair and live preview data
    normalizeGeneratedModule.ts  Pre-Zod normalization & type coercion

  blocks/
    spec.ts          The spec: schema and instructions for the model
    recipes.ts       Library of tested apps shown to the model when similar
    compile.ts       Spec → app, with automatic repairs
    runtime.ts       The engine inside every block app
    expression.ts    The formula language (interpreted, no eval)
    rehearsal.ts     Uses the app before the user does

  ai/phoneEngine.ts  On-phone model engine (experimental)

  ui/                Theme, posters, motion, tab bar

  generation/        Plan, live preview screens and generation hook
  templates/         Ready-made apps

  capabilities/
    motherApi.ts     The full sandboxed API exposed to module code
    capabilityRegistry.ts  Lifecycle management for active sensors/streams

  modules/
    moduleStore.ts   AsyncStorage persistence for saved modules
    moduleValidator.ts  Zod + static scan + action cross-validation
    moduleRunner.ts  new Function compilation + action execution
    smokeTest.ts     Runs every action before the module is saved

  renderer/
    DynamicRenderer.tsx   State machine, navigator, action runner
    components.tsx        JSON UI tree → React Native components
    widgets.tsx           Charts, sliders, lists and other data widgets
    ModulePermissionGate.tsx  Native consent UI before hardware access

  security/
    codeScanner.ts   Static pattern blacklist (eval, Function, etc.)
    runtimePermissions.ts  Native OS permission prefetch

  i18n/
    translations.ts  All UI strings in 5 languages
    useI18n.ts       Language hook with auto-detect

  settings/
    settingsStore.ts   AsyncStorage persistence for app settings
    SettingsContext.tsx  React context for settings

  types/
    uiNodes.ts       TypeScript types for the full UI node tree
    generatedModule.ts  Zod schemas for the complete module format
```
