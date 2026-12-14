# Petőfi Panzió - Backend

Node.js, Express.js és Sequelize ORM (SQLite) alapú, rétegzett felépítésű backend a Petőfi Panzió projekt számára.

## Mappaszerkezet

- `server/`
  - `server.js`: Belépési pont, Express alkalmazás, globális middleware-ek és szerverindítás.
  - `db.js`: Sequelize adatbázis-kapcsolat az SQLite fájlhoz.
  - `models/`: **Models (ORM)** – Sequelize adatmodellek és kapcsolatok (`Felhasznalo`, `Szoba`, `Felszereles`, `SzobaFelszereles`, `Etel`, `NapiMenu`, `Foglalas`, `EtkezesiRendeles`, `index.js`).
  - `routes/`: **Router** – API útvonalak (`index.js`, `statusRoutes.js`, `authRoutes.js`, `felhasznaloRoutes.js`, `felszerelesRoutes.js`, `szobaRoutes.js`, `etelRoutes.js`, `napiMenuRoutes.js`, `foglalasRoutes.js`, `etkezesiRendelesRoutes.js`, `konyhaRoutes.js`, `takaritasRoutes.js`, `kimutatasRoutes.js`).
  - `middlewares/`: **Middleware** – HTTP kérésnaplózás (`requestLogger.js`), szerepkör-alapú jogosultság-ellenőrzés (`authorizeRoles.js`), kérés-validáció (`validateAuth.js`, `validateSzoba.js`, `validateEtel.js`, `validateFoglalas.js`), 404 és központi hibakezelés (`errorHandler.js`).
  - `controllers/`: **Controller** – HTTP kérések/válaszok kezelése (`statusController.js`, `authController.js`, `felhasznaloController.js`, `felszerelesController.js`, `szobaController.js`, `etelController.js`, `foglalasController.js`, `etkezesiRendelesController.js`, `takaritasController.js`, `kimutatasController.js`).
  - `services/`: **Service** – Üzleti logika (`statusService.js`, `authService.js`, `felhasznaloService.js`, `felszerelesService.js`, `szobaService.js`, `etelService.js`, `foglalasService.js`, `etkezesiRendelesService.js`, `takaritasService.js`, `kimutatasService.js`).
  - `repositories/`: **Repositories** – Adatbázis-hozzáférés Sequelize-on keresztül (`statusRepository.js`, `felhasznaloRepository.js`, `felszerelesRepository.js`, `szobaRepository.js`, `etelRepository.js`, `foglalasRepository.js`, `etkezesiRendelesRepository.js`).
  - `seeders/`: `seed.js` – Sequelize alapú sémafrissítés és mintaadat-feltöltés (külön `.sql` fájl nélkül).
- `database/`
  - `petofi_panzio.sqlite`: SQLite adatbázisfájl mind a 8 táblával és mintaadatokkal.
- `.env.example`: Környezeti változók mintája.

## Adatbázis táblák (SQLite)

1. `felhasznalok` – vendég (`vendeg`), konyhás (`konyhas`), takarító (`takarito`) és adminisztrátor (`admin`) fiókok
2. `szobak` – szobák alapadatai
3. `felszerelesek` – szobafelszerelések szótártáblája (`Wi-Fi`, `Klíma`, `Erkély`, `TV`, `Minibár`, stb.)
4. `szoba_felszerelesek` – N:M kapcsolótábla a szobák és felszerelések között
5. `etelek` – ételek kategóriával (`reggeli`, `ebed`, `vacsora`) és opcióval (`fix`, `A`, `B`)
6. `napi_menuk` – napi menübeosztás (`UNIQUE(datum, kategoria, opcio)`): naponta 1 fix reggeli, 2 ebéd opció (`A`, `B`) és 1 fix vacsora
7. `foglalasok` – pontos dátumra szóló szobafoglalások (`erkezes_datum`, `tavozas_datum`)
8. `etkezesi_rendelesek` – étkezések kapcsolótáblája a foglalásokhoz (kategóriánként és naponta max. 5 adag)

## Főbb API végpontok és jogosultságok

A védett végpontok az `Authorization: Bearer <token>` (bejelentkezéskor kapott token), az `X-User-Id` vagy az `X-User-Email` fejléccel azonosítják a felhasználót és ellenőrzik a szerepkörét (`vendeg`, `konyhas`, `takarito`, `admin`).

- `GET /api/status` – Adatbázis és Sequelize kapcsolat ellenőrzése (Publikus)
- `POST /api/auth/register`, `POST /api/auth/login` – Vendég regisztráció és bejelentkezés mind a 4 szerepkörrel (`vendeg`, `konyhas`, `takarito`, `admin`)
- `GET /api/felszerelesek` – Felszerelések listázása (Publikus)
- `GET /api/szobak`, `GET /api/szobak/:id` – Szobák és dátum szerinti elérhetőség lekérdezése (`?erkezes=...&tavozas=...&csak_szabad=true`, `?allapot=...`) (Publikus)
- `POST /api/szobak`, `PUT /api/szobak/:id`, `DELETE /api/szobak/:id` – Szobák hozzáadása, módosítása és törlése (Csak `admin`)
- `GET /api/etelek`, `GET /api/etelek/:id`, `GET /api/napi-menu` – Étlap és napi menü lekérdezése (Publikus)
- `POST /api/etelek`, `PUT /api/etelek/:id`, `DELETE /api/etelek/:id`, `PUT /api/napi-menu`, `DELETE /api/napi-menu?datum=...` – Étlap és napi menü kezelése (Csak `admin`)
- `GET /api/foglalasok`, `GET /api/foglalasok/:id`, `POST /api/foglalasok`, `PATCH /api/foglalasok/:id/statusz` – Foglalás rögzítése, saját foglalások lekérdezése és lemondása (`vendeg`, `admin`), illetve végleges törlés `DELETE /api/foglalasok/:id` (Csak `admin`)
- `GET /api/konyha/napi-igenyek`, `GET /api/konyha/szobak-szerint`, `GET /api/konyha/rendelesek`, `PATCH /api/konyha/rendelesek/:id/statusz` *(és `/api/etkezesi-rendelesek/*`)* – Konyhai napi étkezési igények, szobánkénti menüösszesítő és ételállapot (`keszuloben` / `elkeszult` / `kiadva`) kezelése (Csak `konyhas` és `admin`)
- `GET /api/takaritas/szobak`, `GET /api/takaritas/takaritando`, `PATCH /api/takaritas/szobak/:id/kezdes`, `PATCH /api/takaritas/szobak/:id/kesz`, `PATCH /api/takaritas/szobak/:id/allapot` *(és `PATCH /api/szobak/:id/allapot`)* – Szobák takarítási állapotának és takarítandó szobák áttekintése, takarítás elkezdése/befejezése (Csak `takarito` és `admin`)
- `GET /api/felhasznalok`, `GET /api/felhasznalok/:id`, `PATCH /api/felhasznalok/:id/szerepkor`, `DELETE /api/felhasznalok/:id` – Felhasználók és szerepkörök (`vendeg`, `konyhas`, `takarito`, `admin`) kezelése (Csak `admin`)
- `GET /api/kimutatasok` – Statisztikák és bevételi/kihasználtsági kimutatások (`?mettol=...&meddig=...`) (Csak `admin`)

## Telepítés és Futtatás

1. Csomagok telepítése:
   ```bash
   npm install
   ```

2. (Opcionális) `.env` fájl létrehozása a `.env.example` alapján:
   ```bash
   cp .env.example .env
   ```

3. Adatbázis:
   - Közvetlenül a `database/petofi_panzio.sqlite` fájlt használja Sequelize ORM-mel (nincs `.sql` fájl és nem kell külön MySQL szerver).
   - Mintaadatok frissítése (idempotens): `npm run seed`

4. Szerver indítása:
   ```bash
   npm run dev
   # vagy
   npm start
   ```
