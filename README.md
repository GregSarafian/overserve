[![OverServe](https://raw.githubusercontent.com/GregSarafian/overserve/e58fe35b28a86619e22098fac5441445a24f3d72/assets/header.png)](https://sarafian.me/overserve/)

**Make websites go edge to edge in Safari on iPhone Duo.** OverServe teaches your coding agent how to extend backgrounds behind Safari’s side toolbar while keeping text and buttons within reach.

Many of the foundations of OverServe come from [SkyWT’s rounded-drawer](https://github.com/Skywt2003/rounded-drawer), especially its work on drawing web content behind Safari’s controls.

## Install

Open a terminal in your website’s project folder. With Node.js 22.20 or newer, run

```sh
npx overserve
```

If npm asks to download the installer, press **Y** and **Enter**. Pick your coding agent with the arrow keys and press **Enter**. Choose **Other** to search the full list. The default install applies to this project.

## Try it

Start a new chat in your coding agent, then paste this prompt.

> Use OverServe to extend my background behind Safari’s side toolbar on iPhone Duo. Keep text and buttons clear of the controls. Check that opening and closing a menu doesn’t bring the blank strip back.

Installing OverServe gives your agent instructions. Your website changes when you ask the agent to apply them.

**No Xcode, simulator or physical device is required.** OverServe uses available browser checks and project tests by default. It only uses a simulator when you explicitly ask for simulator testing.

![Two screenshots of the same meditation page in Safari. The blank strip on the right becomes a continuous landscape behind the controls. The title and button stay in place.](https://raw.githubusercontent.com/GregSarafian/overserve/e58fe35b28a86619e22098fac5441445a24f3d72/assets/safari.png)

*Safari on iPhone Duo, iOS 27.2 simulator. The default page leaves a white strip. With OverServe, the landscape continues behind the controls.*

## Choose an agent directly

| Agent | Project install |
| --- | --- |
| Codex | `npx overserve -a codex` |
| Claude Code | `npx overserve -a claude-code` |
| Cursor | `npx overserve -a cursor` |

Add `-g` for a user-wide install. Repeat `-a` to select multiple agents. OverServe uses the [Skills API](https://github.com/vercel-labs/skills) for [agent locations](https://github.com/vercel-labs/skills/blob/main/docs/agents.md) and lock files.

## Update or remove

| Command | What it does |
| --- | --- |
| `npx overserve update` | Refresh the skill for this project |
| `npx overserve uninstall` | Remove the skill from this project after confirmation |
| `npx overserve --version` | Print the installer version |
| `npx overserve --help` | Show commands and options |

For a user-wide install, add `-g` to update or uninstall. Uninstalling leaves your website code intact.

**Coming from 1.0?** Run `npx overserve@latest update` in the original project. The installer verifies the new skill before removing the tracked `duo-safari-side-toolbar` installation. If you installed by hand, back up any edits and move the old folder outside your agent’s skills directory before installing.

## How it works

OverServe fetches the [current instructions](https://sarafian.me/overserve/SKILL.md) on install and update. Review them before use. Changes to the instructions can ship independently of the npm installer. A project install can create a shared `.agents/skills/overserve` folder, agent-specific links and a `skills-lock.json` entry. No website runtime dependency is required.

The skill covers carousels, marquees, maps, loading screens and overlays that clip at the toolbar. It targets Safari on the cover display in portrait and landscape. Browser checks can catch clipping and layout shifts. Confirming exactly how Safari paints behind the controls takes an optional device or simulator check. The inner display, Split View and other browsers keep their normal layout.

## Credits

Created by [Greg Sarafian](https://gregsarafian.com/) · [X](https://x.com/GregSarafian) · [Website](https://sarafian.me/overserve/) · [Source](https://github.com/GregSarafian/overserve) · [Report an issue](https://github.com/GregSarafian/overserve/issues) · [MIT license](https://github.com/GregSarafian/overserve/blob/main/LICENSE)

Special thanks to [SkyWT](https://github.com/Skywt2003) for [rounded-drawer](https://github.com/Skywt2003/rounded-drawer) and its [iphone-geometry](https://www.npmjs.com/package/iphone-geometry) package. OverServe builds on their display measurements, scroll layout and handling of the toolbar when it moves to the left.
