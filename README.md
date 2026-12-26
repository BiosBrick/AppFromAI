<div align="center">

<img src="docs/media/icon.png" width="128" alt="AppFromAi logo: a phone and a lightning bolt" />

# AppFromAi 2.0

### Describe an app. Use it seconds later.

Type a sentence. The AI shows you its plan, you confirm it,<br/>
and a working app opens on your phone. No code, no app store, no build.

[![CI](https://github.com/BiosBrick/AppFromAI/actions/workflows/webpack.yml/badge.svg?branch=master)](https://github.com/BiosBrick/AppFromAI/actions/workflows/webpack.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-2563eb?style=flat-square)](./LICENSE)
[![Expo SDK 54](https://img.shields.io/badge/Expo%20SDK-54-000020?style=flat-square&logo=expo)](https://expo.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-4d7f0a?style=flat-square)](./CONTRIBUTING.md)

<a href="https://cdn.jsdelivr.net/gh/BiosBrick/AppFromAI@26d74b3/docs/media/appfromai-2-demo.mp4"><img src="docs/media/appfromai-2-preview.gif" width="760" alt="A referee app is described, planned, built and used in AppFromAi 2.0" /></a>

**[▶ Watch the full demo with sound (57 seconds)](https://cdn.jsdelivr.net/gh/BiosBrick/AppFromAI@26d74b3/docs/media/appfromai-2-demo.mp4)**

<sub>Recorded on an Android emulator with Gemma 4 E4B running locally on a Mac. The build step plays at real speed; waiting for the plan is cut. The music is original.</sub>

[Get started](#get-started) · [What it can build](#what-it-can-build) · [How it works](#how-it-works) · [Contribute](./CONTRIBUTING.md)

</div>

---

## One sentence, one app

| 1. Describe it | 2. Check the plan | 3. Watch it build | 4. Use it |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/v2-create.png" width="200" alt="Create screen with a text box" /> | <img src="docs/screenshots/v2-plan.png" width="200" alt="The plan the AI proposes, as a list of points" /> | <img src="docs/screenshots/v2-build.png" width="200" alt="Live preview of the app being built" /> | <img src="docs/screenshots/v2-referee.png" width="200" alt="The finished referee app with whistle, bell, stopwatch and score" /> |
| Your words, your language | Remove, add or correct any point | A live preview takes shape | Saved on your phone, ready every time |

## What's new in 2.0

- **It asks before it builds.** You see what the AI understood and fix it before a single screen exists.
- **A new engine for small models.** The model describes the app and tested blocks build it, so a model on your own computer can do the job.
- **Every app is rehearsed.** Buttons are pressed before you see them. If one does nothing, the AI gets the exact cause and tries again.
- **Apps can make sound.** Whistles, bells, melodies, rain and a precise metronome, all generated on the phone.
- **A completely new look.** The app stays black and white; each mini-app brings its own colour and fills the screen with it.
- **Fewer permissions.** An app asks only for what it really uses.

## What it can build

Try typing one of these:

> *"A referee kit: a loud whistle button, a bell button, a stopwatch and a score for two teams"*

> *"A water tracker with a goal of 8 glasses a day and a weekly chart"*

> *"A workout log: I pick an exercise, enter reps and weight, and see a chart of my progress"*

> *"A site survey app: I take a photo, save the GPS position, add a note and review everything in a list"*

| A tracker | A game | Your choice of AI |
|:---:|:---:|:---:|
| <img src="docs/screenshots/v2-water.png" width="220" alt="Water tracker with a progress ring" /> | <img src="docs/screenshots/v2-game.png" width="220" alt="Neon Breakout arcade game" /> | <img src="docs/screenshots/v2-settings.png" width="220" alt="Settings: choose who creates your apps" /> |
| Built from one sentence | Neon Breakout, included | Ollama, OpenAI or Claude |

**No AI set up yet?** Habits, Expenses, Focus, Split the bill, Shopping list and Neon Breakout work right away.

**Not quite right?** Tap **Edit** and say what to change: your data stays. You can go back through the last 10 versions, repair a broken app in one tap, or share it as text.

> **Honest limits.** Simple and medium apps work best. Long or unusual requests may need a second message, and small models get things wrong more often than large ones. Apps run inside AppFromAi: it does not produce an APK or an App Store package.

## Get started

### Install the Android app

Download **[AppFromAi-2.0.apk](https://github.com/BiosBrick/AppFromAI/releases/download/v2.0.0/AppFromAi-2.0.apk)** (about 180 MB) on a 64-bit Android phone, open it and allow the installation. It is a test build, not a Play Store release: see the [release notes](https://github.com/BiosBrick/AppFromAI/releases/tag/v2.0.0).

### Or run it from the source

You need [Node.js 20.19.4 or later](https://nodejs.org) and [Expo Go](https://expo.dev/go) on your phone.

```bash
git clone https://github.com/BiosBrick/AppFromAI
cd AppFromAI
npm install
npx expo start
```

Scan the QR code, then choose who creates your apps in **Settings**.

### Choose your AI

| | Where it runs | What you need |
|---|---|---|
| **Ollama** | Your own computer, free and private | A model such as `gemma4:e4b-mlx` (Apple Silicon, 9.5 GB) |
| **OpenAI** | Online | Your API key, or any OpenAI-compatible address |
| **Claude** | Online | Your API key |
| **Your phone** 🧪 | On the phone itself: free, private, no connection needed to create apps | Experimental. The installed Android app, plus Gemma 4 E2B (2.8 GB download, 6 GB of RAM) or E4B (4.6 GB, 8 GB of RAM) |

> 🧪 **AI on the phone is experimental.** The engine is included in the Android app, but creating apps with it has not been tested on a real phone yet. It may be slow or fail. It does not work in Expo Go. Tell us how it goes in an [issue](https://github.com/BiosBrick/AppFromAI/issues).

<details>
<summary><b>Set up Ollama step by step</b></summary>

1. Install [Ollama](https://ollama.com) and download a model:
   ```bash
   ollama pull gemma4:e4b-mlx
   ```
2. Start Ollama so that the phone can reach it:
   ```bash
   OLLAMA_HOST=0.0.0.0 ollama serve
   ```
3. In AppFromAi open **Settings → Ollama** and enter your computer's address:
   - real phone: `http://192.168.1.x:11434`, on the same Wi-Fi
   - Android emulator: `http://10.0.2.2:11434`
4. Tap **Test connection** and pick the model.

`OLLAMA_HOST=0.0.0.0` makes Ollama reachable by every device on your network: use it only on a network you trust.

</details>

### Platform status

| | |
|---|---|
| **Android** | Tested on an emulator, with Expo Go and with the installed app |
| **iOS** | Not tested yet. Reports and fixes are welcome |
| **AI running on the phone itself** | Experimental, in the installed Android app only |

## How it works

```
 your sentence
      │
      ▼
 the plan ───────────► you confirm or correct it
      │
      ▼
 the AI fills in a spec     sections, lists, formulas, buttons, effects
      │
      ▼
 the engine builds the app  tested blocks, no AI-written code
      │
      ▼
 rehearsal ──────────► something is wrong? the exact cause goes back to the AI
      │
      ▼
 your app, saved on the phone
```

This is the path for Ollama. The closest entries of a [library of tested recipes](src/blocks/recipes.ts) are added to each request, because a small model imitates well what it can see. OpenAI and Claude, and requests that do not fit the spec, use generated JavaScript, checked and tried out before it is saved.

<details>
<summary><b>What an app can use: camera, GPS, sound, sensors and more</b></summary>

| Capability | API |
|---|---|
| 📷 Camera & photos | `api.camera.takePhoto()` |
| 🎙️ Audio recording | `api.audioRecorder.start()` / `.stop()` |
| 📢 Loudness around the phone | `api.audioRecorder.getLevel()` |
| 🎵 Generated sounds, notes, melodies, metronome | `api.sound.play('bell' / 'C4 E4 G4' / 'tick 120 4', { loop })` / `.stop()` |
| 🔊 Audio playback | `api.audioPlayer.play(uri)` |
| 📍 GPS & location | `api.location.getCurrentPosition()` |
| 🧭 Motion & sensors | `api.sensors.getAccelerometer()` |
| 👟 Step counter | `api.sensors.getSteps()` |
| 💾 File storage | `api.files.save(key, uri)` |
| 🗄️ Key-value storage | `api.storage.save / load / list / delete` |
| 🔔 Local notifications and reminders | `api.notifications.schedule(title, body, delay)` |
| 🗣️ Text-to-speech | `api.tts.speak(text, { language: 'en-US' })` |
| 📳 Haptic feedback | `api.haptics.impact('medium')` |
| 📋 Clipboard | `api.clipboard.set(text)` / `.get()` |
| 🔗 Share sheet | `api.share.text(str)` / `.file(uri)` |
| 📷 QR / barcode scanner | `api.qrScanner.scan()` |
| 🔦 Torch / flashlight | `api.torch.setEnabled(true)` |
| 🌐 HTTP network fetch | `api.network.fetch(url, options)` |
| 📞 Phone / SMS / email | `api.linking.dialPhone / sendSms / composeEmail` |
| 🤖 Cross-module calls | `api.modules.run(id, action, input)` |

`api.network.fetch` is off by default for generated apps. To enable it, set `EXPO_PUBLIC_ENABLE_MODULE_NETWORK=true` in `.env`.

</details>

<details>
<summary><b>Building blocks of the interface</b></summary>

`text` · `button` · `input` · `textarea` · `switch` · `slider` · `select` · `list` (checkbox, tap and delete actions) · `stat` · `progress` (bar, ring) · `chart` (bar, line, donut) · `image` · `icon` · `divider` · `card` · `box` · `timer` · `gameView` · `gamepad` · `webGame` · `audioRecorder` · `qrScanner`

Any component can be shown conditionally with `visibleWhen`, and texts can include `{{state}}` values.

</details>

<details>
<summary><b>What is inside an app</b></summary>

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

</details>

<details>
<summary><b>Games</b></summary>

There are two ways to get a game:

- **With Ollama**, the AI picks and themes one of nine built-in arcade games: dodge, catch, shoot, flappy, runner, breakout, snake, tap and maze. Rules, score, levels and record are already built and tested.
- **With OpenAI or Claude**, or when a request does not fit the spec, the AI writes a canvas game in JavaScript. It runs in its own WebView and is tried out before it is saved.

```
"A space game: I dodge the meteors and it gets faster and faster"
```

</details>

<details>
<summary><b>Apps that call other apps</b></summary>

```js
// Inside any module's action
const result = await api.modules.run("tax-calculator", "compute", { amount: 500 });
// → { total: 610, vatAmount: 110 }
```

This enables runtime composition:  
**snap a photo → run it through an OCR module → save the result → send a notification**  
Each step is an independent module, composable without integration code.

</details>

<details>
<summary><b>Project structure</b></summary>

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

</details>

## Safety and privacy

- Your apps and the data you save in them are stored on your phone.
- With Ollama, requests go only to your computer. With OpenAI or Claude, your request is sent to that service.
- When you edit or repair an app, the app itself (screens and code, not its saved data) and any error message are sent too.
- API keys are stored on the device in AsyncStorage, which is **not encrypted**.
- An app must ask before it uses the camera, microphone, location, sensors and notifications.

> The sandbox limits mistakes and casual misuse. It is not a boundary against deliberately hostile code: paste only apps you trust.

<details>
<summary><b>All the checks, one by one</b></summary>

**Before a module is saved:**
- `eval`, `Function`, `new Function`, `require`, `import`, `process`, `global`, `__dirname` — all statically blocked
- The entire module is Zod-validated against a strict schema
- Every declared UI action must exist in the compiled code

**Before a module runs:**
- A consent screen lists the sensitive features the module declares: camera, microphone, QR scanner, torch, location, sensors, links, notifications and network. The choice is remembered and can be reset. Private storage, clipboard, sharing, sound, speech and vibration do not ask
- Only permissions declared in the manifest and granted by the user are active

> The sandbox limits mistakes and casual misuse. It is not a boundary against deliberately hostile code: paste only modules you trust.

**While a module runs:**
- The sandbox API is the only interface to native capabilities — no other native access is offered
- Actions stop after 8 seconds of inactivity; waiting for the camera, a scan or the microphone does not count
- Host globals such as `fetch` are hidden, and `api.network.fetch` is off by default. This is not a complete network block: images and audio can still load a remote address
- Games run in a WebView whose content policy blocks external requests unless network access is granted
- Return values must be JSON-serializable
- Cross-module call depth is capped at 3 levels

**In the UI:**
- The renderer validates every node type before rendering
- Unknown or malformed nodes are silently dropped — the app never crashes on bad AI output

</details>

## Development

```bash
npm test             # engine, AI client, recipes and ready-made apps
npm run typecheck
npx tsx tools/bench-model.ts gemma4:e4b-mlx   # compare models on the same requests
```

The interface speaks 🇮🇹 Italian, 🇬🇧 English, 🇪🇸 Spanish, 🇫🇷 French and 🇩🇪 German.

## Contributing

Ideas, recipes, translations, fixes and iOS testing are all welcome. Changes reach `master` only through pull requests: read **[CONTRIBUTING.md](./CONTRIBUTING.md)** for what you can and cannot do.

The easiest first contribution is a recipe: one tested example in `recipes.ts` improves every similar request.

<details>
<summary><b>Roadmap</b></summary>

### 🧩 New UI components
- [x] **Charts** — bar, line and donut
- [ ] **Map view** — display GPS coordinates and routes on an interactive map, directly inside any generated module
- [x] **Rich list items** — subtitle, value, icon, checkbox and delete

### ⚡ Platform power
- [ ] **AI on the phone**: run Gemma E2B / E4B with no computer. Included in the Android app as an experiment; still to be tested on real phones
- [ ] **Background scheduler** — trigger any module action on a cron schedule while the app is closed; habit reminders, data sync, periodic sensor readings
- [ ] **SQLite storage** — a real relational database available to modules that need joins, queries, and structured data beyond key-value pairs
- [ ] **Biometric lock** — protect individual modules with Face ID or fingerprint; one setting, zero code

### 🤝 Sharing & community
- [x] **Module rename** — open an app's menu in the library and choose Rename
- [x] **Module export & import** — share as JSON, paste to import
- [ ] **Module marketplace** — a curated feed of community-built modules; browse, preview, and install in one tap

### 🛠️ Developer experience
- [ ] **Live module editor** — edit a module's UI or code directly inside the app and hot-reload it without regenerating from scratch
- [x] **Repair with AI** — send a runtime error to the model in one tap

</details>

## License

[Apache 2.0](./LICENSE): use it, fork it, ship it, build on it.

<details>
<summary><b>Disclaimer</b></summary>

AppFromAi is an independent open-source project and is **not affiliated with, endorsed by, or officially connected to** OpenAI, Anthropic, or Ollama in any way.

"OpenAI" and "ChatGPT" are trademarks of OpenAI, LLC. "Claude" is a trademark of Anthropic, PBC. "Ollama" is a trademark of Ollama, Inc. All third-party trademarks are the property of their respective owners and are referenced here solely to describe software compatibility.

Users are responsible for complying with the terms of service of any AI provider they connect to AppFromAi.

</details>

<div align="center">

**AppFromAi 2.0**: what will you build?

</div>
