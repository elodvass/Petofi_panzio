# vue-project

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```

## Naplózás (Böngésző → Frontend → Backend)

A frontend a backenddel megegyező stílusú naplózást használ, amely egyértelműen mutatja az adatáramlást a három réteg között:

- **`[BÖNGÉSZŐ -> FE]`** – a böngészőből érkező oldalkérések, kattintások, navigáció, modálok nyitása/zárása, keresés, menüválasztás, étkezés adagmódosítás és űrlapbeküldések.
- **`[FE]`** – a frontend saját feldolgozásai: kliensoldali validációs hibák, sikeres műveletek (bejelentkezés, regisztráció, foglalás, lemondás), mentett munkamenet, valamint Vue/JS/Promise hibák.
- **`[FE -> BE]`** – a frontend által a backend felé továbbított API kérések (`/api/*`), státuszkóddal, válaszidővel és hibaüzenettel.

### Megvalósítás

- **Böngészőoldali naplózó (`src/utils/requestLogger.js`)**: a `src/main.js`-ben aktiválódik, kiírja az eseményeket és API hívásokat a böngésző konzoljára, valamint a böngésző eseményeket a belső `/__frontend-log` végponton át továbbítja a frontend Vite terminálba (a backendet nem terhelve).
- **Vite dev / preview terminálnaplózó (`plugins/requestLogger.js`)**: a `vite.config.js`-ben regisztrált plugin ANSI-színezéssel jeleníti meg a terminálban a böngészőből érkező eseményeket, oldalbetöltéseket és a backend felé menő `/api/*` proxy kéréseket.

### Környezeti változók

- `VITE_REQUEST_LOGGING=false` – kikapcsolja a böngészőoldali és a Vite szerveroldali naplózást.
- `REQUEST_LOGGING=false` – kikapcsolja a Vite dev/preview szerver terminálnaplózását.
- `VITE_REQUEST_LOGGING_ALL=true` / `REQUEST_LOGGING_ALL=true` – a belső Vite és statikus erőforrás-kéréseket is naplózza.
