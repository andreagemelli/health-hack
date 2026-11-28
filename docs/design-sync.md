# Keep the world and the Companion in sync

The project has two surfaces: the 3D **world** (`src/`, web) and the **Companion** phone app (`companion/`, Expo). They show the same Hero and must look and behave like one product.
Whenever you change one, check the other in the same pull request.

| Shared thing | World | Companion |
| --- | --- | --- |
| Colour tokens (ink, accent indigo, peach stage, soft lavender, gold XP): the phone is the reference, the world HUD uses the same light theme | `:root` in `src/style.css` | `companion/theme.js` |
| Font (Nunito) | `index.html` | `companion/theme.js` (`F`) |
| Radius rule: buttons pill, cards 24, chips 14 | `src/style.css` | `companion/theme.js` |
| Hero look: KayKit model, banner colour, gear | `src/KayKitBody.jsx`, `src/gear3d.jsx` | the same 3D Hero: `/hero?code=` (`src/HeroViewer.jsx`) in a WebView (`HeroStage` in `companion/HeroHome.js`) |
| Attributes (names, icons, short codes) and gain labels | `src/HeroMenu.jsx` | `ATTR`, `gainLabels` in `companion/theme.js` |
| Bars: XP gold, Mana blue, attribute tiles | `.gauge`, `.tile` in `src/style.css` | `companion/HeroHome.js` |
| Écus (balance, `+5 Écus` gain label) | HUD unit frame, Boutique (`src/TownModals.jsx`), Hero menu | Hero tab line under XP, `gainLabels` in `companion/theme.js` |
| What each Attribute means (sport in, power in play) | `ATTRIBUTE_INFO` in `server/hero.js`, Hero menu | `ATTR.from` in `companion/theme.js`, `attributeInfo` on the sheet (Train tab) |
| Today's Quest (tier, target Attribute, suggestions) | not shown yet | Train tab, `quest` in the sheet (`todaysQuest` in `server/profile.js`) |
| Accounts: one account, one Hero. A Hero made on the phone is a real game account; logging into the game with it brings that Hero | `codeByUser` in `server/town.js` | "New Hero" on the link screen (`/api/companion/register`) |
| Rules (level, gear unlocks, XP) | `server/` (single source, imported by both) | calls the same API |

Rules of thumb:
- Rules and numbers live in `server/`, never copied into a client.
- A new attribute, gear piece, bar or colour is added to both surfaces, or the pull request says why not.
- Care rules apply to both: no shaming, rest is a valid answer, reward consistency, not volume.
