# Terminológia

### Szerepkörök (Felhasználók)
* **Vendég (`vendeg`):** Regisztrál, bejelentkezik, dátumra szabad szobát keres, opcionálisan napi menüt választ (reggeli, A/B ebéd, vacsora – kategóriánként max. 5 adag/nap), szobát foglal, illetve megtekinti és lemondhatja saját foglalásait.
* **Konyhás (`konyhas`):** Kizárólag a konyhai feladatokat kezeli: látja a napi étkezési igényeket, a menünkénti és szobánkénti adagösszesítőt, valamint rögzíti az ételek állapotát (`keszuloben`, `elkeszult`, `kiadva`).
* **Takarító (`takarito`):** Kizárólag a szobák tisztasági és takarítási állapotát kezeli: látja a szobák állapotát és a napi távozások miatti takarítandó szobákat, valamint rögzíti a takarítás elkezdését (`takaritas_alatt`) és befejezését (`szabad`).
* **Adminisztrátor (`admin`):** Teljes körű jogosultsággal kezeli a szobákat és felszereléseiket, az étlapot és a napi menüt, a foglalásokat, a felhasználók szerepköreit, rálát a konyhai és takarítási folyamatokra, valamint bevételi és kihasználtsági kimutatásokat kér le.

### Szállás és Foglalás
* **Szoba (Room):** A kiadható szállásegység (szobaszám, férőhely, ár/éjszaka, leírás, állapot, felszerelések).
* **Felszerelés (Amenity):** A szobákhoz rendelhető kényelmi jellemzők (pl. Wi-Fi, Klíma, Erkély, TV, Minibár, Saját fürdőszoba).
* **Foglalás (Booking):** Pontos érkezési és távozási dátumra szóló szobafoglalás a vendégek számával és opcionális napi étkezésekkel.

### Étterem és Ellátás
* **Étlap és Napi menü (Menu):** Naponta 1 fix reggeli, 2 választható ebéd opció (`A` / `B`) és 1 fix vacsora.
* **Étkezési rendelés (Meal Order):** A szobafoglalás egyes napjaihoz kiválasztott ételek és adagszámok (kategóriánként és naponta legfeljebb 5 adag).

### Állapotok (Státuszok)
* **Szoba állapota:** `szabad` (Szabad), `foglalt` (Foglalt), `takaritas_alatt` (Takarítás alatt).
* **Foglalás státusza:** `fuggoben` (Függőben), `megerositve` (Megerősítve), `lemondva` (Lemondva).
* **Étel státusza:** `keszuloben` (Készülőben), `elkeszult` (Elkészült), `kiadva` (Kiadva).
