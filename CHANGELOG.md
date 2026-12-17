# Changelog

## [0.1.0] - 2026-12-17

First version.

- The HDMI picture (PS5, Xbox, Switch, PC) plays inside the app, and the HUD is drawn over it.
- Crosshair: 6 styles, 6 colors, 4 sizes, 4 opacity levels.
- Speedrun timer: start/split, pause, finish, undo split, reset; last 4 splits with segment times; 5 positions.
- Chat: Twitch (anonymous, no account) or YouTube live chat (channel @handle, video link or ID; no API key).
- Phone remote: QR code on the TV opens a control page for the timer, crosshair and chat.
- Remote keys: Red start/split, Green pause, Yellow reset (twice), Blue chat, 0 crosshair, 1–4 HDMI, OK menu.
- Runs on webOS 3 and later as plain ES5 (Chromium 38, Node.js 0.12). Only built and tested off the TV so far.
