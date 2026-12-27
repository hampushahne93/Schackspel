# Schack

Schack i 3D, mot datorn eller mot en polare via en inbjudningslänk. Andra kan titta på.

## Köra på Render
Web Service, Build Command `npm install`, Start Command `npm start`. Inga miljövariabler behövs.

## Köra på egen dator
`npm install` och `npm start`, öppna sedan http://localhost:3000

## Ändra i spelet
Klientkoden ligger i `src/`, reglerna i `server/chess.js`, bordet i `server/room.js` och datormotståndaren i `src/engine.js`. Efter en ändring: `npm install --include=dev` och `npm run bundle`. Tester: `npm test`.

## Tack till
- Schackpjäser och bräde: "A Beautiful Game" av Moeen Sayed och Mujtaba Sayed, © Academy Software Foundation, glTF-version av Ed Mackey, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Hämtad från Khronos glTF Sample Assets. Ändrad: färre polygoner, mindre texturer, andra färger och proportioner.
- Figurer och rörelser: Microsoft Rocketbox (MIT), se `LICENS-Rocketbox.txt`
- 3D-motor: three.js (MIT)
- Möbler, växter och ytmaterial: Poly Haven (CC0)
- Typsnitt: Bricolage Grotesque (SIL Open Font License)
