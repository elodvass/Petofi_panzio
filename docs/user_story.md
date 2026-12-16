# User Story

## Jogosultságok áttekintése

| Funkció | Vendég | Konyhás | Takarító | Admin |
| --- | :---: | :---: | :---: | :---: |
| Szobák, felszerelések és étlap (reggeli, ebéd, vacsora) megtekintése | ✅ | ✅ | ✅ | ✅ |
| Szabad szobák keresése érkezés, távozás dátuma és vendégek száma alapján | ✅ | ✅ | ✅ | ✅ |
| Opcionális étkezés (reggeli, ebéd, vacsora) és megjegyzés választása foglaláshoz | ✅ | ❌ | ❌ | ✅ |
| Szobafoglalás rögzítése | ✅ | ❌ | ❌ | ✅ |
| Saját foglalások megtekintése, lemondása és szobaállapot-jelzés (`takaritast_ker`, `vendeg_elment`) | ✅ | ❌ | ❌ | ✅ |
| Napi étkezési igények, napszakos adagösszesítő és megjegyzések lekérdezése | ❌ | ✅ | ❌ | ✅ |
| Étkezési rendelések állapotának rögzítése (`leadva` → `keszuloben` → `elkeszult` → `kiadva`) | ❌ | ✅ | ❌ | ✅ |
| Szobák 5 állapotának és a takarítandó szobák prioritásos listájának megtekintése | ❌ | ❌ | ✅ | ✅ |
| Takarítási folyamat rögzítése (`takaritas_alatt` / `szabad` / `foglalt`) | ❌ | ❌ | ✅ | ✅ |
| Szobák kezelése a listából kiválasztott felszerelés-azonosítókkal (`felszereles_idk`) | ❌ | ❌ | ❌ | ✅ |
| Étlap tételeinek (`reggeli`, `ebed`, `vacsora`) hozzáadása, módosítása és törlése | ❌ | ❌ | ❌ | ✅ |
| Összes beérkezett foglalás megtekintése, státuszkezelése és törlése | ❌ | ❌ | ❌ | ✅ |
| Felhasználók megtekintése, szerepkörük módosítása és törlése | ❌ | ❌ | ❌ | ✅ |
| Statisztikák és bevételi/kihasználtsági kimutatások lekérdezése | ❌ | ❌ | ❌ | ✅ |

---

## Vendég – profil

* **1. pont:** A felhasználó regisztrál érvényes email címmel (middleware validációval; publikus regisztrációval kizárólag vendég fiók jön létre, és a hitelesítési token elmentődik az adatbázisba)
* **2. pont:** A felhasználó bejelentkezik és kijelentkezhet (a bejelentkezési token az adatbázisban tárolódik és ellenőrződik, kijelentkezéskor pedig törlődik az adatbázisból)
* **3. pont:** A felhasználó belép a szobakeresésbe, és megnézi a szobákat, árakat, férőhelyeket és felszereléseket (felesleges belső takarítási állapotadatok nélkül)
* **4. pont:** A felhasználó kiválaszt egy szobát, megadja az érkezés és távozás pontos dátumát, valamint a vendégek számát
* **5. pont:** A felhasználó megnézi az egyszerűsített étlapot (`reggeli`, `ebed`, `vacsora`), és a foglalás napjaira opcionálisan étkezést és egyedi megjegyzést választhat
* **6. pont:** A felhasználó lefoglalja a szobát (a foglalás és a rendelt étkezések elmentődnek az adatbázisba)
* **7. pont:** A felhasználó megtekinti a saját rögzített foglalásait és szükség esetén lemondhatja azokat
* **8. pont:** A felhasználó az aktív foglalásához tartozó szobára takarítást kérhet (`takaritast_ker`) vagy kijelentkezéskor jelezheti, hogy elhagyta a szobát (`vendeg_elment`)

---

## Konyhás – profil

* **1. pont:** A felhasználó konyhás jogosultsággal bejelentkezik (adatbázisban ellenőrzött tokennel; takarítási és admin műveleteket nem végezhet)
* **2. pont:** A felhasználó megnézi az aznapi (vagy kiválasztott napi) étkezési igényeket és rendeléseket karcsú, áttekinthető formában
* **3. pont:** A felhasználó látja az ételenkénti és napszakonkénti (`reggeli`, `ebed`, `vacsora`) adagösszesítőt, valamint a szobákhoz tartozó rendeléseket és étrendi megjegyzéseket
* **4. pont:** A felhasználó szűrheti az étkezési rendeléseket dátum, napszak, szoba vagy elkészítési állapot szerint
* **5. pont:** A felhasználó rögzíti az étkezési rendelések állapotát: `leadva` → `keszuloben` → `elkeszult` → `kiadva` (a rendszer elmenti a kezelő konyhást és a kiadás időpontját)

---

## Takarító – profil

* **1. pont:** A felhasználó takarító jogosultsággal bejelentkezik (adatbázisban ellenőrzött tokennel; konyhai rendeléseket és admin műveleteket nem kezelhet)
* **2. pont:** A felhasználó látja az összes szoba aktuális állapotát az 5 logikus állapot szerint (`szabad`, `foglalt`, `takaritast_ker`, `vendeg_elment`, `takaritas_alatt`)
* **3. pont:** A felhasználó lekérdezi a kifejezetten takarításra váró szobák prioritásos listáját (`vendeg_elment` → `takaritast_ker` → `takaritas_alatt`)
* **4. pont:** A felhasználó módosítja a szoba takarítási állapotát: takarítás indításakor `takaritas_alatt`, végtakarítás befejezésekor `szabad`, lakott szoba napi takarítása után `foglalt`

---

## Admin – profil

* **1. pont:** A felhasználó adminisztrátorként bejelentkezik (adatbázisban tárolt és ellenőrzött tokennel)
* **2. pont:** A felhasználó új szobát ad hozzá vagy módosítja a meglévő szobákat úgy, hogy a szoba felszereléseit a törzslistából választja ki azonosítók (`felszereles_idk`) alapján, illetve törölhet egy szobát
* **3. pont:** A felhasználó bővíti, módosítja vagy törli az étlap tételeit (`reggeli`, `ebed`, `vacsora`)
* **4. pont:** A felhasználó megnézi az összes beérkezett foglalást, módosíthatja azok státuszát (`fuggoben`, `megerositve`, `lemondva`), vagy véglegesen törölhet egy foglalást
* **5. pont:** A felhasználó áttekinti a regisztrált felhasználókat, módosíthatja a szerepkörüket (`vendeg`, `konyhas`, `takarito`, `admin`), vagy törölhet egy felhasználót (a fő admin fiók védelme mellett)
* **6. pont:** A felhasználó rálát a konyhai étkezési rendelésekre és a szobák takarítási állapotára is
* **7. pont:** A felhasználó teljes vagy időszakra szűrt kihasználtsági, népszerűségi és bevételi kimutatásokat kér le
