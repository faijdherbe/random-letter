# Woordenspel dobbelsteen

Een 3D-letterdobbelsteen met timer voor woordspelletjes, gemaakt met three.js.

Speel online: https://faijdherbe.github.io/random-letter/

- 20 vlakken, letters zijn zelf te kiezen
- Een gegooide letter komt standaard 10 beurten niet terug (instelbaar van 0 tot 25)
- De timer start bij de landing en is instelbaar van 0 tot 10 minuten
- De achtergrondkleur is instelbaar
- Installeerbaar als app en offline te gebruiken
- Geluid en volledig scherm (toets F)

## Lokaal gebruiken

Open `index.html` in een browser. Voor de 3D-weergave is internet nodig.

## Testen

```sh
npm install
npx playwright install chromium
npm test
```
