const {
    sequelize,
    Felhasznalo,
    Szoba,
    Felszereles,
    SzobaFelszereles,
    Etel,
    Foglalas,
    EtkezesiRendeles
} = require('../models');
const { hashPassword } = require('../services/authService');

const DEMO_TOKENS = {
    admin: 'tok_admin_petofi_2026_demo_9f8e7d6c5b4a3210',
    konyhas: 'tok_konyhas_petofi_2026_demo_1a2b3c4d5e6f7890',
    takarito: 'tok_takarito_petofi_2026_demo_5f4e3d2c1b0a9876',
    vendeg: 'tok_vendeg_petofi_2026_demo_7c8d9e0f1a2b3456',
    kijelentkezo: 'tok_eszter_logout_demo_2026_3e4r5t6y7u8i9o0p'
};

function formatDateISO(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function addDays(baseDate, offsetDays) {
    const dt = new Date(baseDate);
    dt.setDate(baseDate.getDate() + offsetDays);
    return formatDateISO(dt);
}

async function ensureSchemaAndSeed() {
    await sequelize.authenticate();

    // Elavult napi_menuk tábla eltávolítása és tiszta séma újraépítése
    await sequelize.query('PRAGMA foreign_keys = OFF;');
    try {
        await sequelize.query('DROP TABLE IF EXISTS napi_menuk;');
        await sequelize.sync({ force: true });
    } finally {
        await sequelize.query('PRAGMA foreign_keys = ON;');
    }

    const tokenExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // +30 nap demóhoz

    // 1. Felhasználók (8 db: 1 admin, 2 konyhás, 1 takarító, 4 vendég)
    await Felhasznalo.bulkCreate([
        {
            nev: 'Adminisztrátor',
            email: 'admin@petofi.hu',
            jelszo: hashPassword('admin123'),
            szerepkor: 'admin',
            auth_token: DEMO_TOKENS.admin,
            token_lejarat: tokenExpiry
        },
        {
            nev: 'Konyhás Munkatárs',
            email: 'konyhas@petofi.hu',
            jelszo: hashPassword('konyhas123'),
            szerepkor: 'konyhas',
            auth_token: DEMO_TOKENS.konyhas,
            token_lejarat: tokenExpiry
        },
        {
            nev: 'Kiss Péter (Konyhás)',
            email: 'kiss.peter@petofi.hu',
            jelszo: hashPassword('konyhas123'),
            szerepkor: 'konyhas',
            auth_token: null,
            token_lejarat: null
        },
        {
            nev: 'Takarító Munkatárs',
            email: 'takarito@petofi.hu',
            jelszo: hashPassword('takarito123'),
            szerepkor: 'takarito',
            auth_token: DEMO_TOKENS.takarito,
            token_lejarat: tokenExpiry
        },
        {
            nev: 'Minta Vendég',
            email: 'vendeg@petofi.hu',
            jelszo: hashPassword('vendeg123'),
            szerepkor: 'vendeg',
            auth_token: DEMO_TOKENS.vendeg,
            token_lejarat: tokenExpiry
        },
        {
            nev: 'Kovács Anna',
            email: 'kovacs.anna@example.com',
            jelszo: hashPassword('vendeg123'),
            szerepkor: 'vendeg'
        },
        {
            nev: 'Nagy Gábor',
            email: 'nagy.gabor@example.com',
            jelszo: hashPassword('vendeg123'),
            szerepkor: 'vendeg'
        },
        {
            nev: 'Szabó Eszter',
            email: 'szabo.eszter@example.com',
            jelszo: hashPassword('vendeg123'),
            szerepkor: 'vendeg',
            auth_token: DEMO_TOKENS.kijelentkezo,
            token_lejarat: tokenExpiry
        }
    ]);

    // 2. Felszerelések szótártábla (ID: 1..8)
    await Felszereles.bulkCreate([
        { nev: 'Wi-Fi' },              // 1
        { nev: 'Klíma' },              // 2
        { nev: 'Erkély' },             // 3
        { nev: 'TV' },                 // 4
        { nev: 'Minibár' },            // 5
        { nev: 'Saját fürdőszoba' },   // 6
        { nev: 'Panorámás kilátás' },  // 7
        { nev: 'Széf' }                // 8
    ]);

    // 3. Szobák (6 db – mind az 5 logikus szobaállapot demonstrálva!)
    await Szoba.bulkCreate([
        {
            szobaszam: '101',
            ferohely: 2,
            ar_per_ej: 18000,
            leiras: 'Kétágyas standard szoba csendes udvari kilátással',
            allapot: 'foglalt'
        },
        {
            szobaszam: '102',
            ferohely: 2,
            ar_per_ej: 21000,
            leiras: 'Kétágyas komfort szoba klímával',
            allapot: 'takaritast_ker'
        },
        {
            szobaszam: '103',
            ferohely: 3,
            ar_per_ej: 25000,
            leiras: 'Háromágyas tágas szoba erkéllyel',
            allapot: 'vendeg_elment'
        },
        {
            szobaszam: '201',
            ferohely: 4,
            ar_per_ej: 32000,
            leiras: 'Négyfős családi szoba minibárral',
            allapot: 'takaritas_alatt'
        },
        {
            szobaszam: '202',
            ferohely: 2,
            ar_per_ej: 23000,
            leiras: 'Emeleti erkélyes kétágyas szoba széffel',
            allapot: 'szabad'
        },
        {
            szobaszam: '203',
            ferohely: 4,
            ar_per_ej: 36000,
            leiras: 'Bakonyi panorámás prémium lakosztály',
            allapot: 'szabad'
        }
    ]);

    // 4. Szoba <-> Felszerelés kapcsolatok (ID-k alapján!)
    const roomAmenityPairs = [
        [1, [1, 4, 6]],
        [2, [1, 2, 4, 6]],
        [3, [1, 2, 3, 4, 6]],
        [4, [1, 2, 3, 4, 5, 6]],
        [5, [1, 2, 3, 6, 8]],
        [6, [1, 2, 3, 4, 5, 6, 7, 8]]
    ];
    const szobaFelszRows = [];
    for (const [szobaId, felszIds] of roomAmenityPairs) {
        for (const felszId of felszIds) {
            szobaFelszRows.push({ szoba_id: szobaId, felszereles_id: felszId });
        }
    }
    await SzobaFelszereles.bulkCreate(szobaFelszRows);

    // 5. Egyszerűsített Ételek (9 db: 3 reggeli, 3 ebéd, 3 vacsora – menük nélkül!)
    await Etel.bulkCreate([
        {
            nev: 'Kontinentális reggeli',
            kategoria: 'reggeli',
            leiras: 'Friss pékáru, vaj, házi lekvár, felvágott, sajt, kávé vagy tea',
            ar: 2400
        },
        {
            nev: 'Magyaros falusi reggeli',
            kategoria: 'reggeli',
            leiras: 'Házi tojásrántotta füstölt kolbásszal, friss zöldségekkel és kovászos kenyérrel',
            ar: 2800
        },
        {
            nev: 'Zabkása erdei gyümölcsökkel',
            kategoria: 'reggeli',
            leiras: 'Meleg zabkása mézzel, pirított magvakkal és bogyós gyümölcsökkel',
            ar: 2200
        },
        {
            nev: 'Újházi tyúkhúsleves és rántott szelet',
            kategoria: 'ebed',
            leiras: 'Gazdag tyúkhúsleves csigatésztával, frissen sült rántott szelet jázminrizzsel',
            ar: 3800
        },
        {
            nev: 'Bográcsgulyás túrógombóccal',
            kategoria: 'ebed',
            leiras: 'Marhagulyás házi csipetkével, utána tejfölös-fahéjas túrógombóc',
            ar: 3600
        },
        {
            nev: 'Grillezett csirkemell kerti salátával',
            kategoria: 'ebed',
            leiras: 'Zöldfűszeres csirkemell friss kevert salátával és joghurtos öntettel',
            ar: 3500
        },
        {
            nev: 'Brassói aprópecsenye savanyúsággal',
            kategoria: 'vacsora',
            leiras: 'Fokhagymás sertésszűz pirított kockaburgonyával és házi csemegeuborkával',
            ar: 3400
        },
        {
            nev: 'Bakonyi sertésborda galuskával',
            kategoria: 'vacsora',
            leiras: 'Erdei gombás-tejfölös raguval készült sertésborda házi galuskával',
            ar: 3700
        },
        {
            nev: 'Kézműves hidegtál helyi sajtokkal',
            kategoria: 'vacsora',
            leiras: 'Bakonyi érlelt sajtok, füstölt sonka, friss zöldségek és rozskenyér',
            ar: 3100
        }
    ]);

    // 6. Foglalások (6 db: jelenleg lakott, ma kijelentkezett, jövőbeli megerősített/függő, lemondott)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dMinus3 = addDays(today, -3);
    const dMinus1 = addDays(today, -1);
    const dToday = addDays(today, 0);
    const dPlus1 = addDays(today, 1);
    const dPlus2 = addDays(today, 2);
    const dPlus4 = addDays(today, 4);
    const dPlus6 = addDays(today, 6);
    const dPlus7 = addDays(today, 7);
    const dPlus9 = addDays(today, 9);

    await Foglalas.bulkCreate([
        {
            // ID 1: 101-es szoba, Minta Vendég – jelenleg itt lakik (szoba: foglalt)
            felhasznalo_id: 5,
            szoba_id: 1,
            erkezes_datum: dMinus1,
            tavozas_datum: dPlus1,
            vendegek_szama: 2,
            statusz: 'megerositve'
        },
        {
            // ID 2: 102-es szoba, Kovács Anna – jelenleg itt lakik, takarítást kért (szoba: takaritast_ker)
            felhasznalo_id: 6,
            szoba_id: 2,
            erkezes_datum: dMinus1,
            tavozas_datum: dPlus2,
            vendegek_szama: 2,
            statusz: 'megerositve'
        },
        {
            // ID 3: 103-as szoba, Nagy Gábor – ma kijelentkezett (szoba: vendeg_elment)
            felhasznalo_id: 7,
            szoba_id: 3,
            erkezes_datum: dMinus3,
            tavozas_datum: dToday,
            vendegek_szama: 3,
            statusz: 'megerositve'
        },
        {
            // ID 4: 202-es szoba, Szabó Eszter – jövőbeli megerősített foglalás
            felhasznalo_id: 8,
            szoba_id: 5,
            erkezes_datum: dPlus4,
            tavozas_datum: dPlus6,
            vendegek_szama: 2,
            statusz: 'megerositve'
        },
        {
            // ID 5: 203-as szoba, Kovács Anna – jövőbeli függőben lévő foglalás
            felhasznalo_id: 6,
            szoba_id: 6,
            erkezes_datum: dPlus7,
            tavozas_datum: dPlus9,
            vendegek_szama: 4,
            statusz: 'fuggoben'
        },
        {
            // ID 6: 201-es szoba, Nagy Gábor – lemondott foglalás minta
            felhasznalo_id: 7,
            szoba_id: 4,
            erkezes_datum: dPlus4,
            tavozas_datum: dPlus7,
            vendegek_szama: 3,
            statusz: 'lemondva'
        }
    ]);

    // 7. Étkezési rendelések (14 db – aznapi konyhai munkafolyamat minden állapottal + megjegyzésekkel!)
    const morningServedAt = new Date(today);
    morningServedAt.setHours(8, 35, 0, 0);

    await EtkezesiRendeles.bulkCreate([
        // --- Aznapi (dToday) konyhai tételek ---
        {
            // ID 1: 101. szoba reggeli – már kiadva
            foglalas_id: 1,
            etel_id: 2,
            datum: dToday,
            napszak: 'reggeli',
            adag: 2,
            egysegar: 2800,
            megjegyzes: null,
            statusz: 'kiadva',
            kezelo_konyhas_id: 2,
            kiadva_ido: morningServedAt
        },
        {
            // ID 2: 102. szoba reggeli – elkészült, kiadásra vár
            foglalas_id: 2,
            etel_id: 3,
            datum: dToday,
            napszak: 'reggeli',
            adag: 2,
            egysegar: 2200,
            megjegyzes: 'Laktózmentes tejjel kérjük',
            statusz: 'elkeszult',
            kezelo_konyhas_id: 2,
            kiadva_ido: null
        },
        {
            // ID 3: 103. szoba reggeli kijelentkezés előtt – kiadva
            foglalas_id: 3,
            etel_id: 1,
            datum: dToday,
            napszak: 'reggeli',
            adag: 3,
            egysegar: 2400,
            megjegyzes: null,
            statusz: 'kiadva',
            kezelo_konyhas_id: 3,
            kiadva_ido: morningServedAt
        },
        {
            // ID 4: 101. szoba ebéd – éppen készül a konyhán
            foglalas_id: 1,
            etel_id: 5,
            datum: dToday,
            napszak: 'ebed',
            adag: 2,
            egysegar: 3600,
            megjegyzes: 'Kevésbé csípősen',
            statusz: 'keszuloben',
            kezelo_konyhas_id: 2,
            kiadva_ido: null
        },
        {
            // ID 5: 102. szoba ebéd – éppen készül
            foglalas_id: 2,
            etel_id: 6,
            datum: dToday,
            napszak: 'ebed',
            adag: 2,
            egysegar: 3500,
            megjegyzes: 'Öntet külön tálkában',
            statusz: 'keszuloben',
            kezelo_konyhas_id: 3,
            kiadva_ido: null
        },
        {
            // ID 6: 101. szoba vacsora – leadva estére
            foglalas_id: 1,
            etel_id: 8,
            datum: dToday,
            napszak: 'vacsora',
            adag: 2,
            egysegar: 3700,
            megjegyzes: null,
            statusz: 'leadva',
            kezelo_konyhas_id: null,
            kiadva_ido: null
        },
        {
            // ID 7: 102. szoba vacsora – leadva estére
            foglalas_id: 2,
            etel_id: 9,
            datum: dToday,
            napszak: 'vacsora',
            adag: 2,
            egysegar: 3100,
            megjegyzes: 'Gluténmentes kenyérrel',
            statusz: 'leadva',
            kezelo_konyhas_id: null,
            kiadva_ido: null
        },
        // --- Holnapi (dPlus1) előre leadott tételek ---
        {
            // ID 8
            foglalas_id: 1,
            etel_id: 1,
            datum: dPlus1,
            napszak: 'reggeli',
            adag: 2,
            egysegar: 2400,
            megjegyzes: null,
            statusz: 'leadva'
        },
        {
            // ID 9
            foglalas_id: 2,
            etel_id: 2,
            datum: dPlus1,
            napszak: 'reggeli',
            adag: 2,
            egysegar: 2800,
            megjegyzes: null,
            statusz: 'leadva'
        },
        {
            // ID 10
            foglalas_id: 2,
            etel_id: 4,
            datum: dPlus1,
            napszak: 'ebed',
            adag: 2,
            egysegar: 3800,
            megjegyzes: null,
            statusz: 'leadva'
        },
        // --- Jövőbeli foglalásokhoz (#4 és #5) előre leadott rendelések ---
        {
            // ID 11
            foglalas_id: 4,
            etel_id: 1,
            datum: dPlus4,
            napszak: 'reggeli',
            adag: 2,
            egysegar: 2400,
            megjegyzes: null,
            statusz: 'leadva'
        },
        {
            // ID 12
            foglalas_id: 4,
            etel_id: 7,
            datum: dPlus4,
            napszak: 'vacsora',
            adag: 2,
            egysegar: 3400,
            megjegyzes: null,
            statusz: 'leadva'
        },
        {
            // ID 13
            foglalas_id: 5,
            etel_id: 2,
            datum: dPlus7,
            napszak: 'reggeli',
            adag: 4,
            egysegar: 2800,
            megjegyzes: '2 gyerek adag',
            statusz: 'leadva'
        },
        {
            // ID 14
            foglalas_id: 5,
            etel_id: 4,
            datum: dPlus7,
            napszak: 'ebed',
            adag: 4,
            egysegar: 3800,
            megjegyzes: null,
            statusz: 'leadva'
        }
    ]);

    // 8. SQLite AUTOINCREMENT számlálók szinkronizálása az aktuális MAX(id)-hoz
    const sequencedTables = [
        'felhasznalok',
        'szobak',
        'felszerelesek',
        'etelek',
        'foglalasok',
        'etkezesi_rendelesek'
    ];
    for (const table of sequencedTables) {
        await sequelize
            .query(
                `UPDATE sqlite_sequence SET seq = (SELECT COALESCE(MAX(id), 0) FROM ${table}) WHERE name = '${table}'`
            )
            .catch(() => {});
    }

    console.log('✅ SQLite adatbázis tiszta sémával és bőséges demonstrációs adatokkal feltöltve!');
}

if (require.main === module) {
    ensureSchemaAndSeed()
        .then(() => sequelize.close())
        .catch(async (err) => {
            console.error('❌ Hiba a seeder futtatása közben:', err);
            await sequelize.close().catch(() => {});
            process.exit(1);
        });
}

module.exports = {
    DEMO_TOKENS,
    ensureSchemaAndSeed
};
