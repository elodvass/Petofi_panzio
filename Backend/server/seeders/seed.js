const { DataTypes } = require('sequelize');
const {
    sequelize,
    Felhasznalo,
    Szoba,
    Felszereles,
    SzobaFelszereles,
    Etel,
    NapiMenu,
    Foglalas,
    EtkezesiRendeles
} = require('../models');
const { hashPassword } = require('../services/authService');

const ALAP_FELHASZNALOK = [
    {
        nev: 'Adminisztrátor',
        email: 'admin@petofi.hu',
        jelszo: 'admin123',
        szerepkor: 'admin'
    },
    {
        nev: 'Konyhás Munkatárs',
        email: 'konyhas@petofi.hu',
        jelszo: 'konyhas123',
        szerepkor: 'konyhas'
    },
    {
        nev: 'Takarító Munkatárs',
        email: 'takarito@petofi.hu',
        jelszo: 'takarito123',
        szerepkor: 'takarito'
    },
    {
        nev: 'Minta Vendég',
        email: 'vendeg@petofi.hu',
        jelszo: 'vendeg123',
        szerepkor: 'vendeg'
    }
];

const ALAP_FELSZERELESEK = [
    'Wi-Fi',
    'Klíma',
    'Erkély',
    'TV',
    'Minibár',
    'Saját fürdőszoba',
    'Panorámás kilátás'
];

const SZOBA_FELSZERELES_HOZZARENDELES = {
    '101': ['Wi-Fi', 'TV', 'Saját fürdőszoba'],
    '102': ['Wi-Fi', 'Klíma', 'Erkély', 'TV', 'Saját fürdőszoba'],
    '201': ['Wi-Fi', 'Klíma', 'Erkély', 'TV', 'Minibár', 'Saját fürdőszoba', 'Panorámás kilátás']
};

const EXTRA_ETELEK = [
    {
        nev: 'Magyaros reggeli',
        kategoria: 'reggeli',
        opcio: 'fix',
        leiras: 'Rántotta, házi kolbász, friss zöldségek, kenyér, tea/kávé',
        ar: 2700
    },
    {
        nev: 'A menü - Babgulyás, Ízes palacsinta',
        kategoria: 'ebed',
        opcio: 'A',
        leiras: 'Tartalmas magyaros ebéd menü',
        ar: 3900
    },
    {
        nev: 'B menü - Zöldségkrémleves, Grillezett csirkemell salátával',
        kategoria: 'ebed',
        opcio: 'B',
        leiras: 'Könnyed ebéd menü',
        ar: 3600
    },
    {
        nev: 'Meleg vacsora - Brassói aprópecsenye',
        kategoria: 'vacsora',
        opcio: 'fix',
        leiras: 'Frissen sült sertéshús fokhagymás burgonyával és savanyúsággal',
        ar: 3400
    }
];

function formatDateISO(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

async function ensureSchemaAndSeed() {
    await sequelize.authenticate();

    const queryInterface = sequelize.getQueryInterface();

    // 1. Etelek tábla bővítése az 'opcio' oszloppal, ha még nem létezik
    const etelekColumns = await queryInterface.describeTable('etelek');
    if (!etelekColumns.opcio) {
        await queryInterface.addColumn('etelek', 'opcio', {
            type: DataTypes.STRING(10),
            allowNull: false,
            defaultValue: 'fix'
        });
    }

    // 2. Új táblák létrehozása (CREATE TABLE IF NOT EXISTS - a meglévő táblákat érintetlenül hagyja)
    await Felszereles.sync();
    await SzobaFelszereles.sync();
    await NapiMenu.sync();

    // 2/a. Felhasznalok tábla CHECK megszorításának migrációja ('dolgozo' -> 'konyhas', 'takarito')
    // Egyetlen dedikált SQLite kapcsolaton futtatjuk kikapcsolt foreign_keys mellett,
    // hogy a foglalasok ON DELETE CASCADE szabálya ne törölje a meglévő foglalásokat.
    const [felhasznalokMaster] = await sequelize.query(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'felhasznalok'"
    );
    const felhasznalokSql = felhasznalokMaster?.[0]?.sql || '';
    if (
        felhasznalokSql &&
        (!felhasznalokSql.includes("'konyhas'") ||
            !felhasznalokSql.includes("'takarito'") ||
            felhasznalokSql.includes("'dolgozo'"))
    ) {
        const rawConn = await sequelize.connectionManager.getConnection({ type: 'write' });
        const runRaw = (sql) =>
            new Promise((resolve, reject) => {
                rawConn.run(sql, (err) => (err ? reject(err) : resolve()));
            });

        try {
            await runRaw('PRAGMA foreign_keys = OFF;');
            await runRaw('BEGIN TRANSACTION;');
            try {
                await runRaw('DROP TABLE IF EXISTS felhasznalok_new;');
                await runRaw(`
                    CREATE TABLE felhasznalok_new (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        nev TEXT NOT NULL,
                        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                        jelszo TEXT NOT NULL,
                        szerepkor TEXT NOT NULL DEFAULT 'vendeg' CHECK (szerepkor IN ('vendeg', 'konyhas', 'takarito', 'admin')),
                        letrehozva DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                    );
                `);
                await runRaw(`
                    INSERT INTO felhasznalok_new (id, nev, email, jelszo, szerepkor, letrehozva)
                    SELECT
                        id,
                        nev,
                        email,
                        jelszo,
                        CASE
                            WHEN szerepkor = 'dolgozo' THEN 'konyhas'
                            WHEN szerepkor IN ('vendeg', 'konyhas', 'takarito', 'admin') THEN szerepkor
                            ELSE 'vendeg'
                        END,
                        letrehozva
                    FROM felhasznalok;
                `);
                await runRaw('DROP TABLE felhasznalok;');
                await runRaw('ALTER TABLE felhasznalok_new RENAME TO felhasznalok;');
                await runRaw('COMMIT;');
            } catch (migrationErr) {
                await runRaw('ROLLBACK;').catch(() => {});
                throw migrationErr;
            } finally {
                await runRaw('PRAGMA foreign_keys = ON;');
            }
        } finally {
            sequelize.connectionManager.releaseConnection(rawConn);
        }
    }

    // Korábbi 'dolgozo@petofi.hu' alap tesztfiók átalakítása 'konyhas@petofi.hu'-ra (ha még nincs konyhas@petofi.hu)
    const legacyStaff = await Felhasznalo.findOne({ where: { email: 'dolgozo@petofi.hu' } });
    const existingKitchen = await Felhasznalo.findOne({ where: { email: 'konyhas@petofi.hu' } });
    if (legacyStaff && !existingKitchen) {
        await legacyStaff.update({
            nev: 'Konyhás Munkatárs',
            email: 'konyhas@petofi.hu',
            jelszo: hashPassword('konyhas123'),
            szerepkor: 'konyhas'
        });
    }

    // 2/b. Teszt fiókok (admin, konyhás, takarító, vendég) biztosítása meglévő fiókok felülírása nélkül
    for (const acc of ALAP_FELHASZNALOK) {
        await Felhasznalo.findOrCreate({
            where: { email: acc.email },
            defaults: {
                nev: acc.nev,
                email: acc.email,
                jelszo: hashPassword(acc.jelszo),
                szerepkor: acc.szerepkor
            }
        });
    }

    // 3. Meglévő ételek opcióinak pontos beállítása (reggeli/vacsora = fix, ebéd = A vagy B)
    const existingFoods = await Etel.findAll({ order: [['id', 'ASC']] });
    let ebedIndex = 0;
    for (const etel of existingFoods) {
        let targetOpcio = 'fix';
        if (etel.kategoria === 'ebed') {
            if (etel.nev.startsWith('B ') || etel.nev.includes('B menü')) {
                targetOpcio = 'B';
            } else if (etel.nev.startsWith('A ') || etel.nev.includes('A menü')) {
                targetOpcio = 'A';
            } else {
                targetOpcio = ebedIndex % 2 === 0 ? 'A' : 'B';
            }
            ebedIndex += 1;
        }
        if (etel.opcio !== targetOpcio) {
            await etel.update({ opcio: targetOpcio });
        }
    }

    // 4. Extra ételek hozzáadása (hogy naponta váltakozó napi menü is legyen)
    for (const food of EXTRA_ETELEK) {
        await Etel.findOrCreate({
            where: { nev: food.nev },
            defaults: food
        });
    }

    // 5. Felszerelések létrehozása
    const felszerelesMap = new Map();
    for (const nev of ALAP_FELSZERELESEK) {
        const [item] = await Felszereles.findOrCreate({
            where: { nev },
            defaults: { nev }
        });
        felszerelesMap.set(nev, item);
    }

    // 6. Szobák <-> Felszerelések összerendelése
    const szobak = await Szoba.findAll();
    for (const szoba of szobak) {
        const targetNames = SZOBA_FELSZERELES_HOZZARENDELES[szoba.szobaszam] || ['Wi-Fi', 'Saját fürdőszoba'];
        for (const nev of targetNames) {
            const felszereles = felszerelesMap.get(nev);
            if (felszereles) {
                await SzobaFelszereles.findOrCreate({
                    where: {
                        szoba_id: szoba.id,
                        felszereles_id: felszereles.id
                    },
                    defaults: {
                        szoba_id: szoba.id,
                        felszereles_id: felszereles.id
                    }
                });
            }
        }
    }

    // 7. Napi menük feltöltése 14 napra (fix reggeli, A és B ebéd, fix vacsora)
    const allFoods = await Etel.findAll({ order: [['id', 'ASC']] });
    const reggelik = allFoods.filter((e) => e.kategoria === 'reggeli' && e.opcio === 'fix');
    const ebedekA = allFoods.filter((e) => e.kategoria === 'ebed' && e.opcio === 'A');
    const ebedekB = allFoods.filter((e) => e.kategoria === 'ebed' && e.opcio === 'B');
    const vacsorak = allFoods.filter((e) => e.kategoria === 'vacsora' && e.opcio === 'fix');

    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);

    for (let offset = 0; offset < 21; offset += 1) {
        const current = new Date(startDate);
        current.setDate(startDate.getDate() + offset);
        const datum = formatDateISO(current);

        const daySlots = [
            { kategoria: 'reggeli', opcio: 'fix', etel: reggelik[offset % reggelik.length] },
            { kategoria: 'ebed', opcio: 'A', etel: ebedekA[offset % ebedekA.length] },
            { kategoria: 'ebed', opcio: 'B', etel: ebedekB[offset % ebedekB.length] },
            { kategoria: 'vacsora', opcio: 'fix', etel: vacsorak[offset % vacsorak.length] }
        ];

        for (const slot of daySlots) {
            if (!slot.etel) continue;
            await NapiMenu.findOrCreate({
                where: {
                    datum,
                    kategoria: slot.kategoria,
                    opcio: slot.opcio
                },
                defaults: {
                    datum,
                    kategoria: slot.kategoria,
                    opcio: slot.opcio,
                    etel_id: slot.etel.id
                }
            });
        }
    }

    // 8. Minta foglalás + napi étkezési rendelések létrehozása, ha még nincs egyetlen foglalás sem
    const existingBookingCount = await Foglalas.count();
    if (existingBookingCount === 0) {
        const sampleGuest = await Felhasznalo.findOne({ where: { email: 'vendeg@petofi.hu' } });
        const room101 = await Szoba.findOne({ where: { szobaszam: '101' } });
        const todayStr = formatDateISO(startDate);
        const depDate = new Date(startDate);
        depDate.setDate(startDate.getDate() + 2);
        const departureStr = formatDateISO(depDate);

        if (sampleGuest && room101) {
            const booking = await Foglalas.create({
                felhasznalo_id: sampleGuest.id,
                szoba_id: room101.id,
                erkezes_datum: todayStr,
                tavozas_datum: departureStr,
                vendegek_szama: 2,
                statusz: 'megerositve'
            });

            const todayMenus = await NapiMenu.findAll({ where: { datum: todayStr } });
            const mealOrders = todayMenus
                .filter((m) => !(m.kategoria === 'ebed' && m.opcio === 'B'))
                .map((m) => ({
                    foglalas_id: booking.id,
                    datum: todayStr,
                    etel_id: m.etel_id,
                    adag: 2,
                    statusz: 'keszuloben'
                }));

            if (mealOrders.length > 0) {
                await EtkezesiRendeles.bulkCreate(mealOrders);
            }
        }
    }

    // 9. SQLite AUTOINCREMENT számlálók szinkronizálása az aktuális MAX(id) értékekhez
    const sequencedTables = [
        'felhasznalok',
        'szobak',
        'felszerelesek',
        'etelek',
        'napi_menuk',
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

    console.log('✅ SQLite adatbázis séma és mintaadatok sikeresen frissítve Sequelize-szal!');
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
    ensureSchemaAndSeed
};
