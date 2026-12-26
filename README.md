<div align="center">

<img src="docs/media/icon.png" width="112" alt="AppFromAi logo: a phone and a lightning bolt" />

# AppFromAi 2.0

**Describe an app in one sentence. Check the plan. Use it on your phone.**

[![CI](https://img.shields.io/github/actions/workflow/status/BiosBrick/AppFromAI/webpack.yml?branch=master&style=flat-square&label=CI)](https://github.com/BiosBrick/AppFromAI/actions/workflows/webpack.yml)
[![Release](https://img.shields.io/github/v/release/BiosBrick/AppFromAI?style=flat-square&label=Release&color=2563eb)](https://github.com/BiosBrick/AppFromAI/releases/latest)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-2563eb?style=flat-square)](./LICENSE)
[![Expo SDK 54](https://img.shields.io/badge/Expo%20SDK-54-2563eb?style=flat-square)](https://expo.dev)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-2563eb?style=flat-square)](https://www.typescriptlang.org)

[Install](#install) · [Choose your AI](#choose-your-ai) · [How it works](#how-it-works) · [Architecture](./docs/ARCHITECTURE.md) · [Contributing](./CONTRIBUTING.md)

<a href="https://cdn.jsdelivr.net/gh/BiosBrick/AppFromAI@26d74b3/docs/media/appfromai-2-demo.mp4"><img src="docs/media/appfromai-2-preview.gif" width="760" alt="A referee app is described, planned, built and used in AppFromAi 2.0" /></a>

[Watch the full demo with sound (57 seconds)](https://cdn.jsdelivr.net/gh/BiosBrick/AppFromAI@26d74b3/docs/media/appfromai-2-demo.mp4)

</div>

## Overview

AppFromAi is an open-source mobile app that creates other apps. You type what you need, the AI proposes a plan, you confirm or correct it, and a working app opens on your phone. There is no code to write and nothing to compile.

It works with a model on your own computer, with OpenAI or with Claude. Running the model on the phone itself is available as an experiment.

<table align="center">
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/v2-create.png" width="226" alt="Create screen with a text box" /><br/>
      <b>1. Describe it</b><br/>
      <sub>In your own words</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/v2-plan.png" width="226" alt="The plan the AI proposes, as a list of points" /><br/>
      <b>2. Check the plan</b><br/>
      <sub>Remove, add or correct any point</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/v2-referee.png" width="226" alt="The finished referee app with whistle, bell, stopwatch and score" /><br/>
      <b>3. Use it</b><br/>
      <sub>Saved on your phone</sub>
    </td>
  </tr>
</table>

## Features

- **A plan before the app.** You see what the AI understood and correct it before anything is built.
- **Made for small models too.** The model describes the app and tested blocks build it, so a model on your computer can do the job.
- **Rehearsed before you see it.** The app's buttons are pressed automatically. If something fails, the exact cause goes back to the AI, for up to three attempts.
- **Access to the phone.** Camera, GPS, sound, sensors, notifications, QR codes and more. Sensitive features ask for your permission first.
- **Easy to change.** Ask for a change in words and keep your data. Go back through the last 10 versions, or share an app as text.
- **Ready-made apps.** Habits, Expenses, Focus, Split the bill, Shopping list and Neon Breakout work with no AI set up.
- **Five languages.** Italian, English, Spanish, French and German.

<table align="center">
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/v2-water.png" width="226" alt="Water tracker with a progress ring" /><br/>
      <b>Trackers</b><br/>
      <sub>Built from one sentence</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/v2-game.png" width="226" alt="Neon Breakout arcade game" /><br/>
      <b>Games</b><br/>
      <sub>Neon Breakout is included</sub>
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/screenshots/v2-settings.png" width="226" alt="Settings: choose who creates your apps" /><br/>
      <b>Your choice of AI</b><br/>
      <sub>Local or online</sub>
    </td>
  </tr>
</table>

### Example requests

```text
A referee kit: a loud whistle button, a bell button, a stopwatch and a score for two teams
```

```text
A water tracker with a goal of 8 glasses a day and a weekly chart
```

```text
A site survey app: take a photo, save the GPS position, add a note, see a list
```

### Limits

Simple and medium apps work best. Long or unusual requests may need a second message, and small models make more mistakes than large ones. The apps you create run inside AppFromAi: it does not produce an APK or an App Store package.

## Install

### Android

Download [AppFromAi-2.0.1.apk](https://github.com/BiosBrick/AppFromAI/releases/download/v2.0.1/AppFromAi-2.0.1.apk) (about 180 MB) on a 64-bit Android phone, open it and allow the installation. It is a test build, not a Play Store release: see the [release notes](https://github.com/BiosBrick/AppFromAI/releases/tag/v2.0.1).

### From source

You need [Node.js 20.19.4 or later](https://nodejs.org) and [Expo Go](https://expo.dev/go) on your phone.

```bash
git clone https://github.com/BiosBrick/AppFromAI
cd AppFromAI
npm install
npx expo start
```

Scan the QR code, then choose who creates your apps in **Settings**.

### Platform status

| Platform | Status |
|---|---|
| Android | Tested on an emulator, with Expo Go and with the installed app |
| iOS | Not tested yet. Reports and fixes are welcome |
| AI on the phone | Experimental, in the installed Android app only |

## Choose your AI

| Option | Where it runs | What you need |
|---|---|---|
| **Ollama** | Your own computer, free and private | A model such as `gemma4:e4b-mlx` (Apple Silicon, 9.5 GB) |
| **OpenAI** | Online | Your API key, or any OpenAI-compatible address |
| **Claude** | Online | Your API key |
| **On the phone** (experimental) | The phone itself, with no connection needed to create apps | Gemma 4 E2B (2.8 GB download, 6 GB of RAM) or Gemma 4 E4B (4.6 GB, 8 GB of RAM) |

Creating apps with the AI on the phone may be slow or fail, and it does not work in Expo Go. Please report your results in an [issue](https://github.com/BiosBrick/AppFromAI/issues).

<details>
<summary><b>Set up Ollama</b></summary>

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

## How it works

1. **Plan.** The AI turns your sentence into a list of points. You confirm or correct them.
2. **Spec.** The AI describes the app: sections, lists, formulas, buttons and effects.
3. **Build.** The engine creates the app from tested blocks, with no AI-written code.
4. **Rehearsal.** The app is used automatically. If something is wrong, the exact cause goes back to the AI.
5. **Ready.** The app is saved on your phone.

This is the path for local models. OpenAI and Claude, and requests that do not fit the spec, use generated JavaScript, which is checked and tried out before it is saved.

The [architecture guide](./docs/ARCHITECTURE.md) covers the module format, the full list of capabilities, the sandbox and the project structure.

## Privacy and security

- Your apps and the data you save in them are stored on your phone.
- With Ollama, requests go only to your computer. With OpenAI or Claude, your request is sent to that service.
- When you edit or repair an app, its screens and code and any error message are sent too, but not its saved data.
- API keys are stored on the device in AsyncStorage, which is **not encrypted**.
- An app must ask before it uses the camera, microphone, location, sensors or notifications.

The sandbox limits mistakes and casual misuse. It is not a boundary against deliberately hostile code: paste only apps you trust.

## Development

```bash
npm run typecheck    # TypeScript
npm test             # engine, AI client, recipes and ready-made apps
npx tsx tools/bench-model.ts gemma4:e4b-mlx   # compare models on the same requests
```

### Roadmap

- [x] Charts, rich lists, module export and import, repair with AI
- [ ] AI on the phone: tested on real devices
- [ ] Map view for positions and routes
- [ ] Actions that run on a schedule while the app is closed
- [ ] SQLite storage
- [ ] Biometric lock for single apps
- [ ] Marketplace of community apps
- [ ] Live module editor

## Contributing

Recipes, translations, fixes and iOS testing are welcome. Changes reach `master` only through pull requests: read [CONTRIBUTING.md](./CONTRIBUTING.md) first. The easiest way to start is a recipe, because one tested example in [`recipes.ts`](src/blocks/recipes.ts) improves every similar request.

## License

Released under the [Apache License 2.0](./LICENSE).

<sub>AppFromAi is an independent project, not affiliated with, endorsed by or connected to OpenAI, Anthropic, Google or Ollama. All trademarks belong to their respective owners and are used only to describe compatibility. You are responsible for following the terms of the AI provider you connect.</sub>
