# Contributing to AppFromAi

Thank you for helping. This page says what you can do, what you cannot do, and how a change gets in.

**The short version:** nobody pushes to `master`. Every change is a pull request, the checks must pass, and the maintainer ([BiosBrick](https://github.com/BiosBrick)) decides what is merged.

## What you can do

You can open a pull request directly for:

- **Bug fixes**, ideally with a test that fails without the fix
- **Recipes**: a new tested example in [`src/blocks/recipes.ts`](src/blocks/recipes.ts), the easiest way to make the AI better
- **Translations** and clearer texts
- **Tests**, documentation and accessibility improvements
- **iOS** fixes and test reports
- **Example apps** in `examples/`

You can also fork the project, change it and use it in your own work, under the [Apache 2.0 license](LICENSE).

## Ask first

Open an [issue](https://github.com/BiosBrick/AppFromAI/issues) and wait for an answer before you work on:

- a new dependency or an upgrade of Expo or React Native
- a new device permission or native capability
- a new AI provider
- changes to the spec format, the sandbox, the code scanner or the permission screen
- a redesign, a rename, or a large refactor
- changes to the GitHub workflows, the license, the app name or the icon

This saves you from writing something that cannot be merged.

## What you cannot do

Pull requests that do any of these are closed:

- **Push to `master`**, force-push it or try to get around its protection
- **Commit secrets**: API keys, tokens, passwords, signing keys or `.env` files
- **Commit personal data**, yours or anyone else's, including in screenshots and logs
- **Weaken safety**: skip the permission screen, bypass the sandbox or scanner, or turn on network access for generated apps by default
- **Add tracking**: analytics, telemetry, ads, or any request the user did not ask for
- **Remove or disable tests** to make the checks pass
- **Add content you have no right to share**: code, images, sounds or fonts without a compatible license
- **Mix unrelated changes** in one pull request, or reformat files you are not changing
- **Submit code you have not run.** AI tools are fine, but you must understand the change and answer for it

Harassment, insults and spam are not accepted in issues, reviews or anywhere else in the project.

## How to send a change

1. Fork the repository and create a branch from `master`:
   ```bash
   git checkout -b fix/short-description
   ```
2. Install and run the app:
   ```bash
   npm install
   npx expo start
   ```
3. Make one focused change.
4. Run the same checks that GitHub runs:
   ```bash
   npm run typecheck
   npm test
   ```
5. Open a pull request to `master`. Say what changes for the user, how you tested it and on which device. Add a screenshot if the screen changes.

The maintainer may ask for changes, or decline a pull request that does not fit the project. A good idea that does not fit here can live in your fork.

## Rules for the code

- TypeScript in strict mode, no `any` where a real type is possible.
- Every text the user sees exists in **all five languages**: Italian, English, Spanish, French and German.
- Do not use `\p{…}` in regular expressions or `Intl.Segmenter`: the phone's JavaScript engine (Hermes) does not handle them reliably.
- A new recipe must pass the tests, which build it and press its buttons.
- If you change how apps are generated, run `tools/bench-model.ts` before and after, and put both results in the pull request.

## Reporting a bug

Open an [issue](https://github.com/BiosBrick/AppFromAI/issues) with:

- the exact sentence you typed
- the AI and model you used
- phone, system version, and whether you use Expo Go
- what you expected and what happened

Remove API keys and personal data first.

**Found a security problem?** Do not publish the details in an issue. Open one that only asks for a private contact.

## License of your contribution

By opening a pull request you agree that your contribution is released under the [Apache 2.0 license](LICENSE) of this project.
