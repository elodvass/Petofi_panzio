# Terminológia

### Szerepkörök és Hitelesítés
* **Vendég (`vendeg`):** Érvényes email címmel regisztrál, bejelentkezik, érkezési/távozási dátumra és vendégszámra szabad szobát keres, opcionálisan reggelit, ebédet vagy vacsorát választ megjegyzéssel, szobát foglal, lemondhatja saját foglalásait, valamint takarítást kérhet (`takaritast_ker`) vagy jelezheti távozását (`vendeg_elment`).
* **Konyhás (`konyhas`):** Kizárólag a napi konyhai feladatokat kezeli az `etkezesi_rendelesek` táblából: látja a napszakonkénti (`reggeli`, `ebed`, `vacsora`) és szobánkénti adagösszesítőt, az étrendi megjegyzéseket, valamint rögzíti az ételek állapotát (`leadva` → `keszuloben` → `elkeszult` → `kiadva`).
* **Takarító (`takarito`):** Kizárólag a szobák tisztasági és takarítási állapotát kezeli az 5 logikus szobaállapot mentén (`szabad`, `foglalt`, `takaritast_ker`, `vendeg_elment`, `takaritas_alatt`).
* **Adminisztrátor (`admin`):** Teljes körű jogosultsággal kezeli a szobákat (a felszereléseket a listából azonosítók – `felszereles_idk` – alapján kiválasztva), az étlapot, a foglalásokat, a felhasználók szerepköreit, rálát a konyhai és takarítási folyamatokra, valamint kimutatásokat kér le.
* **Adatbázis-alapú Token (`auth_token`, `token_lejarat`):** Bejelentkezéskor és regisztrációkor a szerver kriptográfiai tokent ment a `felhasznalok` táblába lejárati idővel, és minden védett végponton az `Authorization: Bearer <token>` fejlécet az SQLite adatbázis alapján ellenőrzi. Kijelentkezéskor (`POST /api/auth/logout`) a token törlődik az adatbázisból.

### Szállás és Foglalás
* **Szoba (Room):** A kiadható szállásegység. A publikus lekérdezés kizárólag a vendég számára szükséges adatokat (`id`, `szobaszam`, `ferohely`, `ar_per_ej`, `leiras`, `felszerelesek`) adja vissza, belső takarítási állapot nélkül.
* **Felszerelés (Amenity):** A szobákhoz rendelhető kényelmi jellemzők törzslistája (`id`, `nev` – pl. `#1 Wi-Fi`, `#2 Klíma`, `#4 Erkély`). Szoba felvételekor és szerkesztésekor az admin az `id`-kat küldi be (`felszereles_idk: [1, 2, 4]`), amelyek a `szoba_felszerelesek` kapcsolótáblába kerülnek.
* **Foglalás (Booking):** Pontos érkezési és távozási dátumra, valamint a vendégek számára (`vendegek_szama`) szóló szobafoglalás opcionális étkezésekkel.

### Étterem és Napi Konyha
* **Étlap (`etelek`):** Egyszerűsített ételkínálat három kategóriában: `reggeli`, `ebed`, `vacsora` (külön menürendszer és A/B opciók nélkül).
* **Étkezési rendelés (`etkezesi_rendelesek`):** Gazdagított operatív konyhai tábla, amely a foglaláshoz (`foglalas_id`) és ételhez (`etel_id`) rendelve tárolja a dátumot (`datum`), napszakot (`napszak`), adagszámot (`adag`), egységárat (`egysegar`), étrendi megjegyzést (`megjegyzes`), konyhai státuszt (`statusz`), a rendelést kezelő konyhást (`kezelo_konyhas_id`) és a kiadás pontos idejét (`kiadva_ido`).

### Állapotok (Státuszok)
* **Szoba 5 logikus állapota:**
  1. `szabad` – Tiszta, azonnal kiadható szoba
  2. `foglalt` – Jelenleg vendég lakik benne (nem kért takarítást)
  3. `takaritast_ker` – Lakott szoba, amelyhez a vendég napi takarítást kért
  4. `vendeg_elment` – A vendég kijelentkezett, végtakarításra vár
  5. `takaritas_alatt` – A takarító megkezdte a szoba takarítását
* **Foglalás státusza:** `fuggoben` (Függőben), `megerositve` (Megerősítve), `lemondva` (Lemondva).
* **Étkezési rendelés státusza:** `leadva` (Leadva), `keszuloben` (Készülőben), `elkeszult` (Elkészült), `kiadva` (Kiadva).
