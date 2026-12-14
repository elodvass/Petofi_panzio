# User Story

## Jogosultságok áttekintése

| Funkció | Vendég | Konyhás | Takarító | Admin |
| --- | :---: | :---: | :---: | :---: |
| Szobák, felszerelések és napi menü megtekintése | ✅ | ✅ | ✅ | ✅ |
| Szoba és dátum kiválasztása (szabad hely keresése) | ✅ | ❌ | ❌ | ✅ |
| Étkezés és menü kiválasztása foglaláshoz (max. 5 adag / kategória / nap) | ✅ | ❌ | ❌ | ✅ |
| Szobafoglalás rögzítése | ✅ | ❌ | ❌ | ✅ |
| Saját foglalások megtekintése és lemondása | ✅ | ❌ | ❌ | ✅ |
| Aznapi étkezési igények és rendelések lekérdezése | ❌ | ✅ | ❌ | ✅ |
| Szobákhoz tartozó menük és adagok megtekintése | ❌ | ✅ | ❌ | ✅ |
| Ételek állapotának rögzítése (készülőben / elkészült / kiadva) | ❌ | ✅ | ❌ | ✅ |
| Szobák állapotának és a takarítandó szobák megtekintése | ❌ | ❌ | ✅ | ✅ |
| Takarítás elkezdésének és befejezésének rögzítése (takarítás alatt / szabad) | ❌ | ❌ | ✅ | ✅ |
| Szobák és felszereléseik hozzáadása, módosítása és törlése | ❌ | ❌ | ❌ | ✅ |
| Napi menü és étlap beállítása, módosítása, törlése | ❌ | ❌ | ❌ | ✅ |
| Összes beérkezett foglalás megtekintése, státuszkezelése és törlése | ❌ | ❌ | ❌ | ✅ |
| Felhasználók megtekintése, szerepkörük módosítása és törlése | ❌ | ❌ | ❌ | ✅ |
| Statisztikák és bevételi/kihasználtsági kimutatások lekérdezése | ❌ | ❌ | ❌ | ✅ |

---

## Vendég – profil

* A felhasználó regisztrál (publikus regisztrációval kizárólag vendég fiók jön létre)
* A felhasználó bejelentkezik
* A felhasználó belép a szobakeresésbe, és megnézi a szobákat, árakat, férőhelyeket és felszereléseket (pl. Wi-Fi, klíma, erkély, TV)
* A felhasználó kiválaszt egy szobát, megadja az érkezés és távozás pontos dátumát, valamint a vendégek számát
* A felhasználó megnézi a napi menüt, és a foglalás napjaira opcionálisan étkezést választhat (fix reggeli, A vagy B opciós ebéd, fix vacsora – kategóriánként naponta legfeljebb 5 adagig)
* A felhasználó lefoglalja a szobát (a foglalás és a rendelt étkezések elmentődnek az adatbázisba)
* A felhasználó megtekinti a saját rögzített foglalásait és szükség esetén lemondhatja azokat

---

## Konyhás – profil

* A felhasználó konyhás jogosultsággal bejelentkezik (kizárólag a konyhai funkciókhoz fér hozzá; takarítási és admin műveleteket nem végezhet)
* A felhasználó megnézi az aznapi (vagy kiválasztott napi) étkezési igényeket és rendeléseket
* A felhasználó látja a menünkénti adagösszesítőt, valamint azt, hogy melyik szobához melyik menüből hány adag kell
* A felhasználó szűrheti az étkezési rendeléseket dátum, kategória, szoba vagy elkészítési állapot szerint
* A felhasználó rögzíti az ételek állapotát: `keszuloben` → `elkeszult` → `kiadva`

---

## Takarító – profil

* A felhasználó takarító jogosultsággal bejelentkezik (kizárólag a takarítási és szobaállapot-kezelő funkciókhoz fér hozzá; konyhai rendeléseket és admin műveleteket nem kezelhet)
* A felhasználó látja az összes szoba aktuális állapotát (`szabad`, `foglalt`, `takaritas_alatt`), valamint az aznap távozó és érkező vendégek miatti takarítási teendőket
* A felhasználó lekérdezi a kifejezetten takarításra váró vagy éppen takarítás alatt álló szobák listáját
* A felhasználó bejelöli, amikor elkezdte egy szoba takarítását (`takaritas_alatt`)
* A felhasználó bejelöli, amikor befejezte a takarítást és a szoba újra kiadható (`szabad`)

---

## Admin – profil

* A felhasználó adminisztrátorként bejelentkezik
* A felhasználó új szobát ad hozzá felszerelésekkel, módosítja a meglévő szobák adatait/állapotát, vagy töröl egy szobát
* A felhasználó bővíti, módosítja vagy törli az étlap tételeit, és beállítja (vagy visszaállítja) az adott napokra érvényes napi menüt (fix reggeli, A/B ebéd, fix vacsora)
* A felhasználó megnézi az összes beérkezett foglalást, módosíthatja azok státuszát (`fuggoben`, `megerositve`, `lemondva`), vagy véglegesen törölhet egy foglalást
* A felhasználó áttekinti a regisztrált felhasználókat, módosíthatja a szerepkörüket (`vendeg`, `konyhas`, `takarito`, `admin`), vagy törölhet egy felhasználót (a fő admin fiók védelme mellett)
* A felhasználó rálát a konyhai étkezési rendelésekre és a szobák takarítási állapotára is
* A felhasználó teljes vagy időszakra szűrt kihasználtsági, népszerűségi és bevételi kimutatásokat kér le
