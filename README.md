<p align="center"><img src="app/img/logo-192.png" width="96" alt=""></p>

<h1 align="center">HUDtv</h1>

<p align="center">A game HUD for LG webOS TVs: a crosshair, a speedrun timer and live Twitch or YouTube chat, drawn over your PS5, Xbox, Switch or PC on HDMI.</p>

---

<p align="center"><img src="docs/img/hero.png" width="860" alt="HUDtv over a game: crosshair in the middle, speedrun timer top right, Twitch chat bottom left"></p>

## What it does

### Crosshair

<img src="docs/img/crosshair.png" width="720" alt="The six crosshair styles in the six colors">

A crosshair in the exact middle of the picture: cross, dot, cross + dot, circle, T or chevron, in 6 colors, 4 sizes and 4 opacity levels. A thin dark outline keeps it visible on bright and dark scenes. **0** on the remote turns it on and off.

### Speedrun timer

<img src="docs/img/timer.png" width="720" alt="The speedrun timer running, with three splits and their segment times">

Start/split, pause, finish, undo split and reset, from the remote's color keys, the menu or the phone. It shows the last four splits with their segment times, can sit in five places on screen, and turns green while running, orange when paused and blue when finished.

### Live chat

<img src="docs/img/chat.png" width="720" alt="Twitch chat in the bottom left corner over the game">

Twitch (anonymous, no account needed) or YouTube live chat (a channel `@handle`, a video link or a video ID, no API key). Names keep their colors, and emotes and paid messages show in the chat. Chat can sit in any corner, in three text sizes, on four background levels, and messages can fade out after 15, 30 or 60 seconds. **Blue** turns it on and off.

### Menu

<img src="docs/img/menu.png" width="720" alt="The HUDtv settings menu on the right side of the screen">

**OK** opens every setting, grouped by crosshair, timer, chat and TV. ▲▼ choose a row, ◀▶ change it. The Magic Remote pointer works too. Settings are kept on the TV.

### Phone remote

<img src="docs/img/phone.png" width="720" alt="The phone remote QR code on the TV and the phone page that it opens">

Menu › *Phone remote* shows a QR code. The page it opens on your phone has a big split button and the timer, crosshair, chat and HDMI settings. Phone and TV must be on the same network.

The pictures are drawn from the app's own layout, colors and sizes over a made-up game scene (`tools/img/draw.py`); they are not photos of a TV.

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

To redraw the README pictures: `node tools/img/qr.js app/lib/qrcode.js` (writes `qr.txt`), then `python3 tools/img/draw.py docs/img qr.txt` (needs Pillow and the Inter and DejaVu fonts).

The QR code generator in `app/lib/qrcode.js` is © Kazuhiko Arase, MIT license.
