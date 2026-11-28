# ADR 0002: 3D web world on Qovery, native Companion on the phone

Date: 2026-11-28 · Status: accepted

The world is a shared, real-time 3D game in the browser: three.js through React Three Fiber, with HTML/CSS menus in React, Colyseus for multiplayer, and the Node server running in one Qovery container. The art is CC0 low-poly packs (KayKit, Quaternius) with a soft pastel toon look. We picked it because the audience has to be able to join from their phones through a QR code, and because a 2D Phaser prototype looked too cheap for the visuals we want. Health data comes from a native Companion on the player's phone. A web page cannot read Apple Health or Health Connect, Fitbit's web API is shut, and the Alan app has no API, so the Companion reads the phone's health store and sends daily summaries to the world.

## Considered options
- **Phaser 2D:** fastest to build, rejected on looks.
- **Godot web export:** a large download, an editor-heavy workflow that coding agents handle poorly, and awkward communication between the game and the page.
- **Thryve web connection only:** today it reaches only Garmin, Withings, Polar and Oura, and none of the team's devices.

## Consequences
- The world's server keeps WebSocket connections open, so reconnection has to work from the start: phones lock their screens mid-pitch.
- The audience joins on the web. Only players who can install the Companion bring real data; everyone else starts from a Starter Hero.
