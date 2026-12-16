# Petőfi Panzió - Backend

Node.js, Express.js és Sequelize ORM (SQLite) alapú, rétegzett felépítésű REST API backend a Petőfi Panzió projekt számára.

## Főbb architekturális jellemzők

- **Adatbázisban tárolt és ellenőrzött Bearer token hitelesítés:** Bejelentkezéskor (`POST /api/auth/login`) és regisztrációkor (`POST /api/auth/register`) a token és annak lejárati ideje (`auth_token`, `token_lejarat`) elmentődik a `felhasznalok` táblába. Minden védett végpont az `Authorization: Bearer <token>` fejlécet közvetlenül az SQLite adatbázisban ellenőrzi, kijelentkezéskor (`POST /api/auth/logout`) pedig érvényteleníti.
- **Dedikált validációs middleware-ek:** Minden bemeneti adatot (szigorú email formátum, ISO dátumok, vendégszám, pozitív egész felszerelés-ID-k, megengedett állapotok) külön Express middleware-ek ellenőriznek (`validateAuth.js`, `validateSzoba.js`, `validateEtel.js`, `validateFoglalas.js`, `validateEtkezesiRendeles.js`, `validateFelhasznalo.js`).
- **Tiszta HTTP metódusok (`PATCH` nélkül):** Lekérdezésekhez kizárólag `GET`, létrehozáshoz és auth műveletekhez `POST`, módosításokhoz egységesen **`PUT`**, törléshez `DELETE` használatos.
- **Karcsú, szerepkörre szabott `GET` válaszok:** Minden végpont csak a szükséges mezőket küldi vissza (a publikus szobalista például nem szivárogtat belső takarítási állapotot).

## Mappaszerkezet

- `server/`
  - `server.js`: Belépési pont, Express alkalmazás, globális middleware-ek és szerverindítás.
  - `db.js`: Sequelize adatbázis-kapcsolat az SQLite fájlhoz (`DB_PATH` környezeti változó támogatással).
  - `models/`: **Models (ORM)** – Sequelize adatmodellek és kapcsolatok (`Felhasznalo`, `Szoba`, `Felszereles`, `SzobaFelszereles`, `Etel`, `Foglalas`, `EtkezesiRendeles`, `index.js`).
  - `routes/`: **Router** – API útvonalak (`index.js`, `statusRoutes.js`, `authRoutes.js`, `felhasznaloRoutes.js`, `felszerelesRoutes.js`, `szobaRoutes.js`, `etelRoutes.js`, `foglalasRoutes.js`, `etkezesiRendelesRoutes.js`, `konyhaRoutes.js`, `takaritasRoutes.js`, `kimutatasRoutes.js`).
  - `middlewares/`: **Middleware** – HTTP kérésnaplózás (`requestLogger.js`), adatbázis-alapú token- és szerepkör-ellenőrzés (`authorizeRoles.js`), bemeneti validátorok (`validateAuth.js`, `validateSzoba.js`, `validateEtel.js`, `validateFoglalas.js`, `validateEtkezesiRendeles.js`, `validateFelhasznalo.js`), 404 és központi hibakezelés (`errorHandler.js`).
  - `controllers/`: **Controller** – HTTP kérések/válaszok kezelése.
  - `services/`: **Service** – Üzleti logika és karcsú DTO transzformációk.
  - `repositories/`: **Repositories** – Adatbázis-hozzáférés Sequelize-on keresztül.
  - `seeders/`: `seed.js` – Gazdag demonstrációs adatkészlet mind a 4 szerepkörhöz, 5 szobaállapothoz és 4 konyhai állapothoz.
- `database/`
  - `petofi_panzio.sqlite`: SQLite adatbázisfájl a 7 táblával és demonstrációs adatokkal.
- `test.http`: A `docs/user_story.md` minden pontjához hozzárendelt REST Client tesztgyűjtemény.

## Adatbázis táblák (7 tábla – SQLite)

1. `felhasznalok` – `vendeg`, `konyhas`, `takarito` és `admin` fiókok + `auth_token`, `token_lejarat`
2. `szobak` – szobák alapadatai 5 logikus állapottal (`szabad`, `foglalt`, `takaritast_ker`, `vendeg_elment`, `takaritas_alatt`)
3. `felszerelesek` – szobafelszerelések törzstáblája (`id`, `nev`)
4. `szoba_felszerelesek` – N:M kapcsolótábla a szobák és a kiválasztott felszerelés-ID-k között
5. `etelek` – egyszerűsített étlap (`reggeli`, `ebed`, `vacsora`)
6. `foglalasok` – pontos érkezési és távozási dátumra, valamint vendégszámra szóló szobafoglalások
7. `etkezesi_rendelesek` – operatív napi konyhai tábla (`foglalas_id`, `etel_id`, `datum`, `napszak`, `adag`, `egysegar`, `megjegyzes`, `statusz` [`leadva` | `keszuloben` | `elkeszult` | `kiadva`], `kezelo_konyhas_id`, `kiadva_ido`)

## Főbb API végpontok

- `GET /api/status` – Adatbázis és Sequelize kapcsolat ellenőrzése (Publikus)
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` – Regisztráció, bejelentkezés (DB token mentéssel), aktív munkamenet ellenőrzése és kijelentkezés (DB token törléssel)
- `GET /api/felszerelesek` – Felszerelések törzslistája (`id`, `nev`) (Publikus)
- `GET /api/szobak?erkezes=ÉÉÉÉ-HH-NN&tavozas=ÉÉÉÉ-HH-NN&vendegek_szama=N`, `GET /api/szobak/:id` – Karcsú szobalista és szabad hely szűrés dátumra + vendégszámra (Publikus)
- `POST /api/szobak`, `PUT /api/szobak/:id`, `PUT /api/szobak/:id/allapot`, `DELETE /api/szobak/:id` – Szobák kezelése `felszereles_idk: [1, 2, ...]` tömbbel (Csak `admin`, állapotmódosítás `takarito` + `admin`)
- `GET /api/etelek?kategoria=...`, `GET /api/etelek/:id` – Étlap lekérdezése (Publikus)
- `POST /api/etelek`, `PUT /api/etelek/:id`, `DELETE /api/etelek/:id` – Étlap kezelése (Csak `admin`)
- `GET /api/foglalasok`, `GET /api/foglalasok/:id`, `POST /api/foglalasok`, `PUT /api/foglalasok/:id/statusz`, `PUT /api/foglalasok/:id/szoba-allapot` – Foglalások, lemondás és vendég szobajelzések (`vendeg`, `admin`), végleges törlés `DELETE /api/foglalasok/:id` (Csak `admin`)
- `GET /api/konyha/napi-igenyek`, `GET /api/konyha/szobak-szerint`, `GET /api/konyha/rendelesek`, `PUT /api/konyha/rendelesek/:id/statusz` *(és `/api/etkezesi-rendelesek/*`)* – Napi konyhai rendelések és állapotkezelés (Csak `konyhas` és `admin`)
- `GET /api/takaritas/szobak`, `GET /api/takaritas/takaritando`, `PUT /api/takaritas/szobak/:id/allapot` – 5 szobaállapot áttekintése és takarítási állapotmódosítás (Csak `takarito` és `admin`)
- `GET /api/felhasznalok`, `GET /api/felhasznalok/:id`, `PUT /api/felhasznalok/:id/szerepkor`, `DELETE /api/felhasznalok/:id` – Felhasználók kezelése (Csak `admin`)
- `GET /api/kimutatasok?mettol=...&meddig=...` – Bevételi és kihasználtsági kimutatások (Csak `admin`)

## Telepítés és Futtatás

```bash
npm install
npm run seed
npm run dev
```
