// database.js
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'database.sqlite'));

// Fremdschlüssel-Prüfung in SQLite explizit aktivieren
db.pragma('foreign_keys = ON');

function initDatabase() {
    // 1. Tabelle categories erstellen (Issue 1)
    db.exec(`
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            slug TEXT UNIQUE NOT NULL
        )
    `);

    // 2. Tabelle places erstellen mit category_id als Foreign Key (Issue 1)
    db.exec(`
        CREATE TABLE IF NOT EXISTS places (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT UNIQUE NOT NULL,
            title TEXT NOT NULL,
            category_id INTEGER NOT NULL,
            description TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            image_url TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
        )
    `);

    // 3. Kategorien einfügen, falls noch leer
    const catCount = db.prepare('SELECT COUNT(*) as count FROM categories').get().count;
    if (catCount === 0) {
        const insertCategory = db.prepare(`
            INSERT INTO categories (name, slug) VALUES (?, ?)
        `);
        insertCategory.run('Natur & Wandern', 'natur');
        insertCategory.run('Kultur & Geschichte', 'kultur');
        insertCategory.run('Aussichtspunkt', 'aussicht');
        insertCategory.run('Essen & Trinken', 'gastro');
        console.log('✓ 4 Kategorien erfolgreich angelegt.');
    }

    // 4. 25 Albstadt-Beispieldaten einfügen (Issue 2)
    const placeCount = db.prepare('SELECT COUNT(*) as count FROM places').get().count;
    if (placeCount === 0) {
        const insertPlace = db.prepare(`
            INSERT INTO places (slug, title, category_id, description, latitude, longitude, image_url)
            VALUES (@slug, @title, @category_id, @description, @latitude, @longitude, @image_url)
        `);

        // Mapping: 1=Natur, 2=Kultur, 3=Aussicht, 4=Gastro
        const placesSeed = [
            // --- Aussichtspunkte (Kategorie 3) ---
            {
                slug: 'schlossbergturm-ebingen',
                title: 'Schlossbergturm Ebingen',
                category_id: 3,
                description: 'Aussichtsturm auf dem Schlossberg mit Panoramablick über Ebingen und das Schmiechatal.',
                latitude: 48.2152,
                longitude: 9.0254,
                image_url: 'img/schlossbergturm.jpg'
            },
            {
                slug: 'raichbergturm-onstmettingen',
                title: 'Raichbergturm',
                category_id: 3,
                description: '33 Meter hoher Aussichtsturm auf dem Raichberg nahe Onstmettingen mit Weitblick bis zu den Alpen.',
                latitude: 48.3039,
                longitude: 8.9958,
                image_url: 'img/raichbergturm.jpg'
            },
            {
                slug: 'zeller-horn',
                title: 'Zeller Horn',
                category_id: 3,
                description: 'Berühmter Aussichtspunkt mit dem spektakulärsten Postkartenblick direkt auf die Burg Hohenzollern.',
                latitude: 48.3121,
                longitude: 8.9712,
                image_url: 'img/zeller_horn.jpg'
            },
            {
                slug: 'hangoender-stein',
                title: 'Hangender Stein',
                category_id: 3,
                description: 'Spektakuläre Felsformation an der Albtrauf-Kante bei Onstmettingen mit Tiefblick ins Tal.',
                latitude: 48.3015,
                longitude: 8.9882,
                image_url: 'img/hangender_stein.jpg'
            },
            {
                slug: 'hossinger-leiter',
                title: 'Aussichtspunkt Hossinger Leiter',
                category_id: 3,
                description: 'Historischer Aufstieg und Aussichtsfelsen mit Blick in das einsame Lautlingertal.',
                latitude: 48.2045,
                longitude: 8.9567,
                image_url: 'img/hossinger_leiter.jpg'
            },
            {
                slug: 'buergle-aussichtsfelsen',
                title: 'Bürgle Aussichtsfelsen',
                category_id: 3,
                description: 'Ruhiger Aussichtspunkt hoch über Pfeffingen mit Blick auf die Schwäbische Alb.',
                latitude: 48.2711,
                longitude: 8.9854,
                image_url: 'img/buergle.jpg'
            },
            {
                slug: 'schalksburg-felsen',
                title: 'Aussichtsfelsen Schalksburg',
                category_id: 3,
                description: 'Aussichtsplateau an der ehemaligen Schalksburg mit Blick auf Burgfelden und Eyachtal.',
                latitude: 48.2576,
                longitude: 8.9559,
                image_url: 'img/schalksburg.jpg'
            },

            // --- Kultur & Geschichte (Kategorie 2) ---
            {
                slug: 'stauffenberg-schloss-lautlingen',
                title: 'Stauffenberg-Schloss Lautlingen',
                category_id: 2,
                description: 'Historische Schlossanlage der Schenken von Stauffenberg mit Gedenkstätte zu Claus Schenk Graf von Stauffenberg.',
                latitude: 48.2198,
                longitude: 8.9587,
                image_url: 'img/stauffenberg_schloss.jpg'
            },
            {
                slug: 'kunststiftung-hohenkarpfen-ebingen',
                title: 'Städtische Galerie Albstadt',
                category_id: 2,
                description: 'Bedeutendes Kunstmuseum in Ebingen mit Schwerpunkten auf Grafik des 20. Jahrhunderts und Otto Dix.',
                latitude: 48.2115,
                longitude: 9.0238,
                image_url: 'img/galerie_albstadt.jpg'
            },
            {
                slug: 'maschenmuseum-tailfingen',
                title: 'Maschenmuseum Tailfingen',
                category_id: 2,
                description: 'Museum über die Geschichte der Textilindustrie und Wirker-Tradition in Albstadt.',
                latitude: 48.2612,
                longitude: 9.0145,
                image_url: 'img/maschenmuseum.jpg'
            },
            {
                slug: 'waagemuseum-balingen-onstmettingen',
                title: 'Museum für Waage und Gewicht',
                category_id: 2,
                description: 'Untergebracht im Philipp-Matthäus-Hahn-Museum, zeigt historische Waagen aus 3 Jahrhunderten.',
                latitude: 48.2865,
                longitude: 9.0012,
                image_url: 'img/waagemuseum.jpg'
            },
            {
                slug: 'nassau-gedenkstaette',
                title: 'Nähmaschinenmuseum Gebr. Mey',
                category_id: 2,
                description: 'Private Sammlung historischer Nähmaschinen und Einblicke in die Feinmechanik der Region.',
                latitude: 48.2250,
                longitude: 9.0410,
                image_url: 'img/naehmaschinen.jpg'
            },
            {
                slug: 'st-martinskirche-ebingen',
                title: 'Martinskirche Ebingen',
                category_id: 2,
                description: 'Spätgotische evangelische Hauptkirche mit sehenswertem Chor im Herzen von Ebingen.',
                latitude: 48.2128,
                longitude: 9.0272,
                image_url: 'img/martinskirche.jpg'
            },

            // --- Natur & Wandern (Kategorie 1) ---
            {
                slug: 'traufgang-zollernburg-panorama',
                title: 'Traufgang Zollernburg-Panorama',
                category_id: 1,
                description: 'Prämierter Premiumwanderweg entlang des Albtraufs mit traumhaften Aussichten.',
                latitude: 48.3080,
                longitude: 8.9810,
                image_url: 'img/traufgang_zollern.jpg'
            },
            {
                slug: 'traufgang-schlossfelsenpfad',
                title: 'Traufgang Schlossfelsenpfad',
                category_id: 1,
                description: 'Abwechslungsreiche Wanderung rund um Ebingen mit Felsenmeeren und Schlossbergturm.',
                latitude: 48.2170,
                longitude: 9.0290,
                image_url: 'img/schlossfelsenpfad.jpg'
            },
            {
                slug: 'linkenboldshoehle-onstmettingen',
                title: 'Linkenboldshöhle',
                category_id: 1,
                description: 'Über 140 m lange begehbare Schauhöhle im Karstgebiet bei Onstmettingen.',
                latitude: 48.2778,
                longitude: 8.9754,
                image_url: 'img/linkenboldshoehle.jpg'
            },
            {
                slug: 'schmiechaursprueng-naturerlebnis',
                title: 'Schmiecha-Stausee & Park',
                category_id: 1,
                description: 'Idyllisches Naherholungsgebiet entlang der Schmiecha mit Spazierwegen und Spielplätzen.',
                latitude: 48.2230,
                longitude: 9.0345,
                image_url: 'img/schmiecha_park.jpg'
            },
            {
                slug: 'traufgang-wacholderhoehen',
                title: 'Traufgang Wacholderhöhe',
                category_id: 1,
                description: 'Typische Alb-Wacholderheiden, sanfte Wiesenwege und seltene Kalkmager-Flora bei Burgfelden.',
                latitude: 48.2510,
                longitude: 8.9620,
                image_url: 'img/wacholderhoehe.jpg'
            },
            {
                slug: 'felsenmeer-albstadt',
                title: 'Ebinger Felsenmeer',
                category_id: 1,
                description: 'Eindrucksvolle Ansammlung riesiger Weißjura-Felsblöcke mitten im Wald.',
                latitude: 48.2140,
                longitude: 9.0380,
                image_url: 'img/felsenmeer.jpg'
            },

            // --- Essen & Trinken (Kategorie 4) ---
            {
                slug: 'irish-pub-ebingen',
                title: 'Irish Pub Ebingen',
                category_id: 4,
                description: 'Gemütlicher Pub in Ebingen mit frisch gezapftem Guinness, Cider und regelmäßigen Events.',
                latitude: 48.2120,
                longitude: 9.0290,
                image_url: 'img/irish_pub.png'
            },
            {
                slug: 'berghuette-zollersteighof',
                title: 'Berghütte Zollersteighof',
                category_id: 4,
                description: 'Traditioneller Albgasthof am Raichberg – ideal für Wanderer mit schwäbischer Vesperkarte.',
                latitude: 48.3010,
                longitude: 8.9910,
                image_url: 'img/zollersteighof.jpg'
            },
            {
                slug: 'brauhaus-ebingen',
                title: 'Brauhaus Zollernalb',
                category_id: 4,
                description: 'Hausgebraute Bierspezialitäten und herzhafte schwäbische Küche im Herzen von Ebingen.',
                latitude: 48.2135,
                longitude: 9.0245,
                image_url: 'img/brauhaus.jpg'
            },
            {
                slug: 'cafe-baur-ebingen',
                title: 'Café & Konditorei Baur',
                category_id: 4,
                description: 'Traditionsreiches Café in der Fußgängerzone mit hausgemachten Kuchen, Torten und Kaffeespezialitäten.',
                latitude: 48.2125,
                longitude: 9.0268,
                image_url: 'img/cafe_baur.jpg'
            },
            {
                slug: 'gasthof-linde-lautlingen',
                title: 'Landgasthof Linde',
                category_id: 4,
                description: 'Gehobene schwäbische Küche und regionale Spezialitäten nahe dem Stauffenberg-Schloss.',
                latitude: 48.2185,
                longitude: 8.9610,
                image_url: 'img/gasthof_linde.jpg'
            },
            {
                slug: 'restaurant-pizzeria-da-toni',
                title: 'Ristorante Da Toni',
                category_id: 4,
                description: 'Beliebter Italiener in Tailfingen mit Steinofenpizza und frischen Pastagerichten.',
                latitude: 48.2580,
                longitude: 9.0120,
                image_url: 'img/da_toni.jpg'
            }
        ];

        const insertMany = db.transaction((places) => {
            for (const place of places) insertPlace.run(place);
        });

        insertMany(placesSeed);
        console.log(`✓ ${placesSeed.length} Albstadt-Einträge erfolgreich in SQLite eingefügt!`);
    }
}

// Initialisierung ausführen
initDatabase();

module.exports = db;
