<p align="center"><img src="app/img/logo-192.png" width="96" alt=""></p>

<h1 align="center">HUDtv</h1>

<p align="center">A game HUD for LG webOS TVs: a crosshair, a speedrun timer and live Twitch or YouTube chat, drawn over your PS5, Xbox, Switch or PC on HDMI.</p>

---

## What it does

- **Crosshair** in the exact middle of the picture: cross, dot, cross + dot, circle, T or chevron, in 6 colors, 4 sizes and 4 opacity levels, with a thin dark outline so it shows on bright and dark scenes.
- **Speedrun timer**: start/split, pause, finish, undo split and reset, with the last four splits and their segment times. Five places on screen.
- **Chat**: Twitch (anonymous, no account) or YouTube live chat (a channel `@handle`, a video link or a video ID, no API key). Emotes show as pictures, and messages can fade out after 15, 30 or 60 seconds.
- **Phone remote**: the TV shows a QR code; the page it opens controls the timer, crosshair and chat. Phone and TV must be on the same network.

Everything is set from the remote (OK opens the menu) or from the phone, and is kept on the TV.

## How it works

webOS does not let an app float over the TV's own HDMI screen (an `overlay` window is ignored on newer TVs). So HUDtv plays the HDMI input **inside the app** with `<video><source type="service/webos-external" src="ext://hdmi:N">` and draws the HUD on top of it in HTML. This is the same method [tos-subs](https://github.com/tolgakurtuluss/tos-subs) uses for its subtitles, which works on webOS 5.6.2 and webOS 26.

A small JS service keeps the timer and settings (so the TV and the phone agree), reads YouTube chat (YouTube blocks the app's own requests) and serves the phone page on port `8893`. Twitch chat is read by the app over Twitch's public WebSocket.

No screen capture is used, so HUDtv needs **no root** and no pairing: Developer Mode or the Homebrew Channel is enough.

## Install

Download `com.tk.hudtv_<version>_all.ipk` from Releases, then either:

- **Rooted TV**: copy the file to `/tmp` on the TV and run over SSH:
  `luna-send -n 1 -f luna://com.webos.appInstallService/dev/install '{"id":"com.ares.defaultName","ipkUrl":"/tmp/com.tk.hudtv_0.1.0_all.ipk","subscribe":true}'`
- **Developer Mode**: `ares-install -d tv com.tk.hudtv_0.1.0_all.ipk`

Open **HUDtv** from the app list. It picks the HDMI input that has a device on it; keys 1–4 switch inputs.

## Remote keys

| Key | Action |
|---|---|
| 🔴 Red / ▶ | Start, split, or resume |
| 🟢 Green / ❚❚ | Pause / resume |
| 🟡 Yellow (twice) | Reset the timer |
| 🔵 Blue | Chat on / off |
| 0 | Crosshair on / off |
| 1–4 | HDMI input |
| OK | Menu (all settings, phone QR code, key help) |
| Back (twice) | Leave HUDtv and go to the TV's own HDMI screen |

## Compatibility

The app and the service are plain ES5, so they run on the oldest webOS runtimes: Chromium 38 and Node.js 0.12 (webOS 3). CI checks the syntax as ES5 and runs the tests on Node.js 0.12, 8.12 (webOS 4 and 5) and 20.

| TV | Status |
|---|---|
| webOS 5.6.2 (50UN73006LA) | HDMI-in-app method works (tos-subs); HUDtv not tried on a TV yet |
| webOS 26 (55QNED7EB3C) | HDMI-in-app method works (tos-subs); HUDtv not tried on a TV yet |
| webOS 3, 4, 6–25 | Not tried |

Not measured yet: extra input lag inside the app, and whether 120 Hz, VRR and Game Mode stay on while the picture plays in an app.

## Notes and limits

- YouTube chat is read from the public pages a browser opens. YouTube can change them at any time and break it.
- The phone page has no password: the QR code carries a secret key, and anyone with the link on your network can use it. Menu › *New phone link* makes a new key and stops old links.
- The service log is `/tmp/hudtv.log`; settings are in `hudtv-settings.json` next to the service (or `/media/developer/temp/hudtv`).

## Building

```sh
npm install
npm run build      # checks, tests, then dist/com.tk.hudtv_<version>_all.ipk
```

`shared/` holds the code used by both the app and the service; `npm run sync` copies it into `app/` and `service/`. Bumping the version in `app/appinfo.json` (and `service/package.json`, `package.json`, `app/app.js`, `CHANGELOG.md`) on `main` publishes a release.

The QR code generator in `app/lib/qrcode.js` is © Kazuhiko Arase, MIT license.
