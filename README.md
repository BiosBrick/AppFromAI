<div align="center">

<img src="docs/screenshots/icon.png" width="120" alt="AppFromAI logo" />

# AppFromAI

### *Describe it. Build it. Run it. Instantly.*

**The AI-powered mobile app factory that lives inside your phone.**  
Type a sentence in plain language. Get a fully functional, native mobile app.  
No code. No cloud. No waiting.

<br/>

[![React Native](https://img.shields.io/badge/React%20Native-0.81-61dafb?style=flat-square&logo=react)](https://reactnative.dev)
[![Expo SDK](https://img.shields.io/badge/Expo%20SDK-54-000020?style=flat-square&logo=expo)](https://expo.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript)](https://www.typescriptlang.org)
[![Zod](https://img.shields.io/badge/Zod-v4-3068b7?style=flat-square)](https://zod.dev)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-green?style=flat-square)](./LICENSE)
[![Android](https://img.shields.io/badge/Android-tested-3ddc84?style=flat-square&logo=android)](https://www.android.com)

</div>



---

## What is AppFromAI?

**AppFromAI** is a **meta-app**: a single mobile application that generates, validates, and runs other apps on demand — all from a natural language description, entirely on your device.

You don't browse templates. You don't configure a drag-and-drop builder. You don't wait for a cloud server to render something.

You just *describe what you want*, and AppFromAI builds it — right there, right now, running natively on your phone.

```
"Create a field inspection app: take a photo, save GPS coordinates,
 add notes, and show a summary I can share."
                              ↓
              AI generates JSON UI + JavaScript logic
                              ↓
     AppFromAI validates, compiles, and runs it in a secure sandbox
                              ↓
         A real, interactive, hardware-connected app.
               On your phone.
```

Every generated app — called a **module** — is a first-class citizen. It has its own screen, its own persistent state, its own access to native device hardware, and it can even call other modules like functions.

---

## Why AppFromAI is different

Most "AI app builders" generate a React component that looks like an app, but lives in a browser tab on a server you don't control.

AppFromAI is fundamentally different:

| Capability | AppFromAI | Typical AI builders |
|---|:---:|:---:|
| 100% on-device execution | ✅ | ❌ |
| Real native UI (not WebView) | ✅ | ❌ |
| Access to camera, GPS, microphone, sensors | ✅ | ❌ |
| Works with a local LLM (Ollama) | ✅ | ❌ |
| No new APK / IPA to install per app | ✅ | ❌ |
| Modules compose and call each other | ✅ | ❌ |
| Generated modules run 100% offline | ✅ | ❌ |
| Open source | ✅ | ❌ |
| Multi-language UI (🇮🇹 🇬🇧 🇪🇸 🇫🇷 🇩🇪) | ✅ | ❌ |

---

## Screenshots

<div align="center">

| Generate | Modules |
|:---:|:---:|
| <img src="docs/screenshots/generate.jpeg" width="240"/> | <img src="docs/screenshots/modules.jpeg" width="240"/> |
| *Describe your app in plain language — AI does the rest* | *Your generated modules, always one tap away* |

| Settings — Language | Settings — AI Provider |
|:---:|:---:|
| <img src="docs/screenshots/settings-language.jpeg" width="240"/> | <img src="docs/screenshots/settings-provider.jpeg" width="240"/> |
| *Switch between 5 languages instantly* | *Ollama, OpenAI, or Claude — your choice* |

</div>

---

## Demo

<div align="center">

<video src="https://github.com/user-attachments/assets/8cee08c2-1186-434f-913f-71df0def0099" controls width="600"></video>

> *From a single sentence to a fully working native app — in under 30 seconds.*

</div>

---

## What you can build — in one sentence

AppFromAI can generate an enormous range of apps on the fly. Here are just a few examples of what you can type:

- *"A voice memo app that records, saves, and plays back audio"*
- *"A Flappy Bird-style game with on-screen gamepad controls"*
- *"A QR code scanner that saves every scan to a history list"*
- *"A calorie tracker with a searchable food log and daily total"*
- *"A field inspection tool: photo + GPS + notes + shareable report"*
- *"A flashlight with an SOS Morse code mode"*
- *"A habit tracker with streaks and push notification reminders"*
- *"A bouncing ball physics sandbox I can tap to control"*

If it fits on a mobile screen and uses hardware you have, AppFromAI can build it.

---

## The module system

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

The AI generates all three at once. Before saving, AppFromAI validates the module, compiles it and **runs every action against a simulated API**, first with empty fields and then with filled ones. If something breaks, the exact error goes back to the model for a fix (up to three attempts).

### UI components

`text` · `button` · `input` · `textarea` · `switch` · `slider` · `select` · `list` (checkbox, tap and delete actions) · `stat` · `progress` (bar, ring) · `chart` (bar, line, donut) · `image` · `icon` · `divider` · `card` · `box` · `timer` · `gameView` · `gamepad` · `webGame` · `audioRecorder` · `qrScanner`

Any component can be shown conditionally with `visibleWhen`, and texts can include `{{state}}` values.

---

## Living with your apps

- **Ready-made apps** — habits, expenses, focus timer, bill splitter, shopping list and a neon arcade game work immediately, with no AI configured
- **Edit with AI** — describe a change; the current app is sent to the model, and your saved data stays
- **Repair with AI** — when an app fails while you use it, one tap sends the error to the model
- **Undo** — go back through the last 10 versions
- **Share** — export an app as JSON and paste it on another device

---

## Native capabilities — the full API

Every module has access to a rich set of native capabilities, each gated behind explicit user consent:

| Capability | API |
|---|---|
| 📷 Camera & photos | `api.camera.takePhoto()` |
| 🎙️ Audio recording | `api.audioRecorder.start()` / `.stop()` |
| 🔊 Audio playback | `api.audioPlayer.play(uri)` |
| 📍 GPS & location | `api.location.getCurrentPosition()` |
| 🧭 Motion & sensors | `api.sensors.getAccelerometer()` |
| 💾 File storage | `api.files.save(key, uri)` |
| 🗄️ Key-value storage | `api.storage.save / load / list / delete` |
| 🔔 Push notifications | `api.notifications.schedule(title, body, delay)` |
| 🗣️ Text-to-speech | `api.tts.speak(text, { language: 'en-US' })` |
| 📳 Haptic feedback | `api.haptics.impact('medium')` |
| 📋 Clipboard | `api.clipboard.set(text)` / `.get()` |
| 🔗 Share sheet | `api.share.text(str)` / `.file(uri)` |
| 📷 QR / barcode scanner | `api.qrScanner.scan()` |
| 🔦 Torch / flashlight | `api.torch.setEnabled(true)` |
| 🌐 HTTP network fetch | `api.network.fetch(url, options)` |
| 📞 Phone / SMS / email | `api.linking.dialPhone / sendSms / composeEmail` |
| 🤖 Cross-module calls | `api.modules.run(id, action, input)` |

---

## The game engine — yes, you can build games

AppFromAI ships with a built-in **game canvas** component (`gameView`) and an **on-screen gamepad** (`gamepad`), giving the AI everything it needs to generate fully playable 2D games.

The game engine is declarative: the AI describes the scene as an array of objects (rectangles, circles, text labels), and AppFromAI renders them at up to 60fps. Physics, input, collision, scoring — all in JavaScript, all generated on the fly.

```
"Create a Flappy Bird clone with on-screen arrow controls,
 pipes that speed up over time, and a high-score counter."
```

AppFromAI generates the game loop, the renderer, the gamepad layout, the score state, and the collision logic — all in one shot.

**Recent game engine additions:**
- Per-object physics (`vx`, `vy`, `gravity`) applied automatically every tick — no manual physics code needed
- `fps` property on `gameView` to set frame rate declaratively (10–60 fps)
- `onCollideAction` — fired automatically on AABB overlap between any two identified objects
- `onOutOfBoundsAction` — fired when an object leaves the canvas bounds
- Global `gravity` on the `gameView` node, applied to all objects at once

**Gamepad layouts:**
- `row` — horizontal button row (left / right / jump)
- `dpad` — cross layout (↑ ← → ↓) for 4-directional movement
- `split` — two-thumb layout (left half / right half of screen)

Buttons support **hold mode**: the action fires repeatedly while the button is pressed, at a configurable rate — perfect for smooth character movement.

---

## Multi-screen navigation

AppFromAI modules support full **multi-screen navigation** via a declarative `navigator` root, with automatic back-button management.

```
Home screen (list of items)
    │
    └──▶ Detail screen (edit / view)
              │
              └──▶ (save and go back → list auto-refreshes)
```

The `onFocus` hook ensures that any screen that shows data from storage **automatically reloads** every time it becomes active — whether it's the first visit or a return from a child screen. No boilerplate, no manual refresh triggers.

---

## Module-to-module communication

The most powerful feature: **modules can call each other like functions** at runtime.

```js
// Inside any module's action
const result = await api.modules.run("tax-calculator", "compute", { amount: 500 });
// → { total: 610, vatAmount: 110 }
```

This enables runtime composition:  
**snap a photo → run it through an OCR module → save the result → send a notification**  
Each step is an independent module, composable without integration code.

---

## Security — every layer, explicitly hardened

AppFromAI runs AI-generated code on your device. That requires a serious, layered security model.

**Before a module is saved:**
- `eval`, `Function`, `new Function`, `require`, `import`, `process`, `global`, `__dirname` — all statically blocked
- The entire module is Zod-validated against a strict schema
- Every declared UI action must exist in the compiled code

**Before a module runs:**
- A consent screen shows exactly what the module wants to use. The choice is remembered and can be reset; a module's own private storage needs no consent
- Only permissions declared in the manifest and granted by the user are active

> The sandbox limits mistakes and casual misuse. It is not a boundary against deliberately hostile code: paste only modules you trust.

**While a module runs:**
- The sandbox API is the only interface to native capabilities — no direct OS access
- Actions stop after 8 seconds of inactivity; waiting for the camera, a scan or the microphone does not count
- Host globals such as `fetch` are hidden, so network access always goes through the permission check
- Games run in a WebView whose content policy blocks external requests unless network access is granted
- Return values must be JSON-serializable
- Cross-module call depth is capped at 3 levels

**In the UI:**
- The renderer validates every node type before rendering
- Unknown or malformed nodes are silently dropped — the app never crashes on bad AI output

---

## AI provider flexibility

AppFromAI works with any LLM that can produce structured JSON — with built-in retry logic and error recovery:

| Provider | How |
|---|---|
| **Ollama** (local) | Any model via `/api/chat` — runs on your own hardware, fully private |
| **OpenAI** | Any OpenAI-compatible API endpoint |
| **Claude** | Anthropic Messages API |

Responses are streamed, so you watch the app take shape and can cancel at any time. **Test connection** in each provider's settings checks the address and key, and lists the available models.

API keys are stored on the device in AsyncStorage, which is not encrypted.

---

## Multi-language UI

AppFromAI ships with a full internationalization system. The entire interface — tabs, buttons, alerts, permission screens, error messages — is available in:

🇮🇹 Italiano · 🇬🇧 English · 🇪🇸 Español · 🇫🇷 Français · 🇩🇪 Deutsch

Language is auto-detected from the device locale, and can be overridden at any time in Settings.

---

## Tech stack

| Layer | Technology |
|---|---|
| UI framework | React Native 0.81 + Expo SDK 54 |
| Navigation | Expo Router v6 (file-based) |
| JS engine | Hermes — lightweight, fast, sandboxed |
| Schema validation | Zod v4 — strict, typed, zero-tolerance |
| Persistent storage | AsyncStorage + expo-file-system |
| Audio | expo-av |
| Camera / QR | expo-camera |
| Location | expo-location |
| Sensors | expo-sensors |
| Notifications | expo-notifications |
| Haptics / TTS | expo-haptics + expo-speech |
| Language | TypeScript 5.9, strict mode |

---

## Getting started

```bash
git clone https://github.com/BiosBrick/AppFromAI
cd AppFromAI
npm install
npx expo start
```

Scan the QR code with **Expo Go**, or run a full dev build:

```bash
npx expo run:android  # Android — tested ✅
npx expo run:ios      # iOS — not yet tested ⚠️
```

```bash
npm test           # engine, AI client and templates
npm run typecheck
```

Network access for generated apps is off by default. To enable it, set `EXPO_PUBLIC_ENABLE_MODULE_NETWORK=true` in `.env`.

> **Platform status:**
> - ✅ **Android** — tested and working
> - ⚠️ **iOS** — code is compatible but not yet tested on a real device or simulator. Contributions welcome.

### Use a local LLM (recommended — fully private)

1. Install [Ollama](https://ollama.com) on your Mac or PC and pull a model:
   ```bash
   ollama pull gemma3:4b
   # or: ollama pull mistral, llama3.2, etc.
   ```
2. Open AppFromAI → **Settings** → select **Ollama**
3. Set the URL to your machine's local IP:
   - Real device: `http://192.168.1.x:11434`
   - Android emulator: `http://10.0.2.2:11434`
4. Start Ollama with `OLLAMA_HOST=0.0.0.0` so the phone can reach it, then tap **Test connection** and pick a model

Bigger models build noticeably better apps; very small ones often fail the automatic checks.

### Use OpenAI or Claude

Set your provider in Settings and enter your API key and endpoint. Any OpenAI-compatible API works.

---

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

  generation/        Live preview screen and generation hook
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

---

## Roadmap

### 🧩 New UI components
- [x] **Charts** — bar, line and donut
- [ ] **Map view** — display GPS coordinates and routes on an interactive map, directly inside any generated module
- [x] **Rich list items** — subtitle, value, icon, checkbox and delete

### ⚡ Platform power
- [ ] **Background scheduler** — trigger any module action on a cron schedule while the app is closed; habit reminders, data sync, periodic sensor readings
- [ ] **SQLite storage** — a real relational database available to modules that need joins, queries, and structured data beyond key-value pairs
- [ ] **Biometric lock** — protect individual modules with Face ID or fingerprint; one setting, zero code

### 🤝 Sharing & community
- [x] **Module rename** — tap the module name to rename it directly from the library screen, without regenerating
- [x] **Module export & import** — share as JSON, paste to import
- [ ] **Module marketplace** — a curated feed of community-built modules; browse, preview, and install in one tap

### 🛠️ Developer experience
- [ ] **Live module editor** — edit a module's UI or code directly inside the app and hot-reload it without regenerating from scratch
- [x] **Repair with AI** — send a runtime error to the model in one tap

---

## Contributing

All contributions are welcome — bug fixes, new capabilities, new UI components, module examples, translations, and documentation.

If you build something great with AppFromAI, open a PR to add it to the `examples/` folder. Every cool example makes the tool more powerful for everyone.

---

## License

Apache 2.0 — use it, fork it, ship it, build on it.

---

## Vision

I believe we're moving toward a future where phones don't come with apps — they generate them.

When you need something, your device builds it for you, tailored to exactly what you asked, runs it, and discards it when you're done. No App Store. No installations. No one-size-fits-all software designed for the average of everyone and perfect for no one.

AppFromAI is an early, open-source experiment in that direction. It's rough around the edges — but the core idea works. Type a sentence. Get a real app. Today, on your phone.

That's where we're going.

---

## Disclaimer

AppFromAI is an independent open-source project and is **not affiliated with, endorsed by, or officially connected to** OpenAI, Anthropic, or Ollama in any way.

"OpenAI" and "ChatGPT" are trademarks of OpenAI, LLC. "Claude" is a trademark of Anthropic, PBC. "Ollama" is a trademark of Ollama, Inc. All third-party trademarks are the property of their respective owners and are referenced here solely to describe software compatibility.

Users are responsible for complying with the terms of service of any AI provider they connect to AppFromAI.

---

<div align="center">

**AppFromAI** — *Every app you ever needed. One sentence away.*

</div>
