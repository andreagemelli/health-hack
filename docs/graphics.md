# Graphics: Heroes, the town and the Companion

Where the visuals stand, how they are built, what we have tried, and what is still open.

> **Status (28 Nov, afternoon):** the direction below was taken. Heroes in town are rigged KayKit Adventurers characters (#42, `src/KayKitBody.jsx`, `public/heroes/`), and the Companion shows the same 3D Hero through `/hero?code=` in a WebView. The sections below record how we got there. Terms follow `GLOSSARY.md`; the stack decision is `docs/adr/0002-3d-web-world-and-native-companion.md`.

## How a Hero gets its look

One profile per Companion code holds the look, and every place that draws the Hero reads from it:

1. **Profile** (`server/profile.js`): tunic colour, skin, hair colour and style, boots, eye colour, glasses, beard, plus the gear loadout (weapon, shield, head, cape). `setLook()` only accepts values from fixed palettes (`SKINS`, `HAIRS`, `HAIR_STYLES`, `BOOTS`, `EYES`, `GLASSES`, `BEARDS`, `TUNICS` in `server/gear.js`). Gear is unlocked by real-life Attributes (`server/gear.js`), never bought.
2. **Town state** (`server/town.js`): `refresh(code)` copies the profile onto the Hero in the Colyseus state, so every browser in town sees the change live.
3. **3D Hero in town** (`src/Hero.jsx`): built from three.js primitives (spheres, capsules, rounded boxes). Gear meshes come from `src/gear3d.jsx`, made for a smaller head and scaled onto the current one.
4. **Phone Hero**: the Companion shows the same KayKit model through the server's `/hero?code=` page (`src/HeroViewer.jsx`) in a WebView, so phone and town cannot drift. The old SVG avatar is gone.

## What we have tried

| Step | PR | Look | Outcome |
| --- | --- | --- | --- |
| 1 | #1, #13 | Capsule figure, then a simple blocky Hero | Readable but amateur |
| 2 | #28 | Same Hero, plus look customisation and gear on the model | Customisation works end to end |
| 3 | #34 | Chibi: big head, toon shading (3-band ramp), ink outlines | Merged; outlines needed a hand-written inverted hull because drei `Outlines` draws nothing with three 0.187 |
| 4 | #37 | Brawler-game style: sculpted quiff/mane/bun/crest, thick angled brows, white eyes with pupils, lopsided grin, broad torso, big fists, smooth shading; glasses, beard, eye colour | Open. Closer to the brief, still visibly "made of spheres" |

Previews were checked by rendering the Hero in headless Chrome (WebGL through SwiftShader) and the SVG through a react-native-svg shim. Nothing has been checked on a real phone yet.

## Constraints

- **Phones first**: the audience joins from a QR code. Up to ~40 Heroes in town at once.
- **Licences**: only assets we may use in a public demo (CC0 preferred). Style inspiration from games and Memoji is fine; copying their characters, names or art is not.
- **Customisation must survive**: whatever replaces the primitives has to support the look palettes and gear slots above, or we change the palettes on purpose.
- **Time**: demo at 18:00 on 28 Nov 2026.

## Doubts and open questions

- **Primitives have a ceiling.** Spheres and capsules will not reach a professional, Brawl-Stars-like finish however long we tune them. A real modelled character (a rigged glTF) is the step change; see "Direction" below.
- **Two renderers drift.** The phone SVG and the 3D Hero are drawn separately and will never match exactly. Options: render the same 3D model on the phone (expo-gl / R3F native, or a WebView of a hero-viewer page), or render a picture of the 3D Hero for the phone.
- **Performance is unmeasured.** #37 adds meshes per Hero (hair pieces, face parts, beard). Measure town FPS with 40 Heroes on a mid-range phone before the demo; cheapest fallback is a simpler Hero for Synthetic Heroes.
- **Headgear fit.** `gear3d.jsx` was made for an older head; it is scaled, and the laurel mostly disappears under the quiff.
- **Look palette vs a real model.** A bought or generated model may not have five hair styles, beards and glasses as separate meshes. We may need to trim the options to what the model supports.
- **Alan-inspired UI vs game art.** The Companion UI borrows alan.com's warm peach, lavender and indigo; the Heroes are saturated game art. Worth one look together on the phone to check they sit well side by side.

## Direction (research, 28 Nov 14:55)

**Recommendation:** replace the primitive Hero with **KayKit Adventurers 2.0** (CC0, Kay Lousberg). It is rigged, animated and chunky, with a big head, which is the closest free match to the brawler look. Keep our look palette where the model allows it.

- **Skills for agents:** `cloudai-x/threejs-skills`, MIT, about 4.5k stars, 13 skills covering loaders, animation, R3F 9 and drei, postprocessing, performance, and a gltf-transform pipeline. It targets almost exactly our stack. Install: `npx skills add cloudai-x/threejs-skills`. Blender MCP (`mcp-for-blender`) is powerful, but it needs Blender open with someone watching it, so we skip it today.
- **Character packs:**
  - **KayKit Adventurers 2.0** (https://kaylousberg.itch.io/kaykit-adventurers) plus **KayKit Character Animations** (Rig_Medium, 133 clips). Weapons attach to hand bones (`handslot.l/r`, to confirm). Colour comes from one shared atlas texture, so recolouring means repainting atlas cells, not setting a material colour. Hair is mostly built into heads and hats.
  - **Quaternius Universal Base Characters** (CC0) has 20 hairstyles but about 13k triangles and realistic proportions: too heavy for 40 Heroes on a phone and off-style.
  - **Kenney Mini/Blocky Characters** (CC0) are light but toy-like.
  - **Synty** isn't CC0 (own EULA). Skip.
- **AI 3D** (TRELLIS.2, Hunyuan3D-2.1, Meshy, Tripo) produces one fused, unrigged mesh. Hair, beard and glasses can't be toggled, and the licences need care: the Hunyuan licence excludes the EU, and free-plan outputs from Meshy and Tripo are CC BY or non-commercial. At most a statue or prop.
- **Building one customisable Hero in R3F:**
  - Load once with `useGLTF`; per player, `SkeletonUtils.clone` and `useGraph`.
  - Play `useAnimations` clips (idle, walk, run, jump) with crossfades.
  - Clone materials per player, plus a small per-player atlas copy for skin, hair and tunic colours.
  - Toggle `visible` on meshes for variants.
  - Attach gear to hand and head bones.
  - Throttle animation for distant Heroes.
  - Compress with meshopt (`npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt`).
- **Town polish:** hemisphere light, one directional key light with tight shadows, and a weak rim light from behind. Neutral or AgX tone mapping for saturated colours. Blob shadows under Heroes. Bloom/SMAA on desktop only. On phones, `dpr={[1,2]}` with drei `PerformanceMonitor`. Self-host any HDR environment rather than relying on the venue wifi.
- **Phone:** showing the same 3D Hero in Expo Go is safest through a `react-native-webview` pointed at a `/hero?code=` viewer page on our server. `@react-three/fiber/native` with GLTF is fragile.

### Fastest path (about 3 h, no slack)
1. Install `threejs-skills`. A person downloads KayKit Adventurers 2.0 and Character Animations from itch.io, which blocks automated downloads. They are CC0, so they can be committed. (15 min)
2. `npx gltfjsx --types` and `gltf-transform inspect` for mesh and bone names; optimise with meshopt. (20 min)
3. Rewrite `src/Hero.jsx`: clone per player, per-player colours, gear on bones, one body per class. Keep our primitive glasses and beard on the head bone, or drop those options. (45 min)
4. Animations with crossfades; throttle distant Heroes. (30 min)
5. Lighting, tone mapping, blob shadows, mobile postprocessing gate. (20 min)
6. `/hero` viewer page plus a WebView in the Companion. (25 min, first to cut)
7. Test 40 Heroes on a real phone; deploy. (20 min)
