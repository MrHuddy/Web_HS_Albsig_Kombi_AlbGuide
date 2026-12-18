const express = require("express");
const path = require("path");
const cors = require("cors");
const db = require("./database"); // Verwendet die neue normalisierte DB aus database.js
const upload = require("./upload"); // Multer Upload für kollisionssichere Bilder

const app = express();
const PORT = 8000; // Hinweis: Port 8000 fürs Backend (Dozentenanforderung)

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Statische Ordner freigeben (für hochgeladene Bilder)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/img", express.static(path.join(__dirname, "img")));
app.use(express.static(__dirname)); // Liefert Frontend aus, falls noch nicht getrennt

// -------------------------------------------------------------
// REST-API: GET /api/categories (Alle Kategorien für Dropdowns)
// -------------------------------------------------------------
app.get("/api/categories", (req, res) => {
    try {
        const categories = db.prepare("SELECT * FROM categories ORDER BY id ASC").all();
        res.json(categories);
    } catch (error) {
        console.error("Fehler bei GET /api/categories:", error);
        res.status(500).json({ success: false, error: "Fehler beim Laden der Kategorien." });
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places (Alle Orte inkl. Kategorienamen laden)
// -------------------------------------------------------------
app.get("/api/places", (req, res) => {
    try {
        const query = `
            SELECT places.*, categories.name as category_name, categories.slug as category_slug
            FROM places
            JOIN categories ON places.category_id = categories.id
            ORDER BY places.id DESC
        `;
        const places = db.prepare(query).all();
        res.json(places);
    } catch (error) {
        console.error("Fehler bei GET /api/places:", error);
        res.status(500).json({ success: false, error: "Interner Serverfehler beim Laden der Orte." });
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places/:id (Einzelnen Ort abrufen)
// -------------------------------------------------------------
app.get("/api/places/:id", (req, res) => {
    try {
        const placeId = parseInt(req.params.id, 10);
        const place = db.prepare(`
            SELECT places.*, categories.name as category_name, categories.slug as category_slug
            FROM places
            JOIN categories ON places.category_id = categories.id
            WHERE places.id = ?
        `).get(placeId);

        if (!place) {
            return res.status(404).json({ success: false, error: "Ort nicht gefunden." });
        }
        res.json(place);
    } catch (error) {
        console.error("Fehler bei GET /api/places/:id:", error);
        res.status(500).json({ success: false, error: "Fehler beim Abrufen des Ortes." });
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places/byCategory/:categoryId (Nach Kategorie)
// -------------------------------------------------------------
app.get("/api/places/byCategory/:categoryId", (req, res) => {
    try {
        const catId = parseInt(req.params.categoryId, 10);
        const places = db.prepare(`
            SELECT places.*, categories.name as category_name, categories.slug as category_slug
            FROM places
            JOIN categories ON places.category_id = categories.id
            WHERE places.category_id = ?
            ORDER BY places.id DESC
        `).all(catId);

        res.json(places);
    } catch (error) {
        console.error("Fehler bei GET /api/places/byCategory:", error);
        res.status(500).json({ success: false, error: "Fehler beim Filtern nach Kategorie." });
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places/search/:term (Nach Suchbegriff suchen)
// -------------------------------------------------------------
app.get("/api/places/search/:term", (req, res) => {
    try {
        const term = `%${req.params.term.trim()}%`;
        const places = db.prepare(`
            SELECT places.*, categories.name as category_name, categories.slug as category_slug
            FROM places
            JOIN categories ON places.category_id = categories.id
            WHERE places.title LIKE ? OR places.description LIKE ?
            ORDER BY places.id DESC
        `).all(term, term);

        res.json(places);
    } catch (error) {
        console.error("Fehler bei GET /api/places/search:", error);
        res.status(500).json({ success: false, error: "Fehler bei der Suche." });
    }
});

// -------------------------------------------------------------
// REST-API: POST /api/places (Neuen Ort speichern mit Bildupload)
// -------------------------------------------------------------
app.post("/api/places", upload.single("image"), (req, res) => {
    try {
        const { title, category_id, description, latitude, longitude } = req.body;
        const errors = [];

        // Validierungen
        if (!title || typeof title !== "string" || title.trim().length < 2) {
            errors.push("Titel muss mindestens 2 Zeichen lang sein.");
        }

        const catIdNum = parseInt(category_id, 10);
        if (isNaN(catIdNum)) {
            errors.push("Bitte eine gültige Kategorie auswählen.");
        } else {
            const catExists = db.prepare("SELECT id FROM categories WHERE id = ?").get(catIdNum);
            if (!catExists) {
                errors.push("Ausgewählte Kategorie existiert nicht.");
            }
        }

        if (!description || typeof description !== "string" || description.trim().length < 5) {
            errors.push("Beschreibung muss mindestens 5 Zeichen lang sein.");
        }

        const latNum = parseFloat(latitude);
        const lngNum = parseFloat(longitude);

        if (isNaN(latNum) || latNum < -90 || latNum > 90) {
            errors.push("Breitengrad (Latitude) muss zwischen -90 und 90 liegen.");
        }

        if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
            errors.push("Längengrad (Longitude) muss zwischen -180 und 180 liegen.");
        }

        // Bei Validierungsfehlern abbrechen
        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                errors: errors
            });
        }

        // Generiere lesbaren, kollisionssicheren Slug
        const cleanTitle = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const slug = `${cleanTitle}-${Date.now().toString().slice(-6)}`;

        // Bildpfad: Eindeutiger Upload-Dateipfad oder Fallback
        const finalImage = req.file ? `uploads/${req.file.filename}` : "img/EbingenBspKarte.png";

        const stmt = db.prepare(`
            INSERT INTO places (slug, title, category_id, description, latitude, longitude, image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        const info = stmt.run(
            slug,
            title.trim(),
            catIdNum,
            description.trim(),
            latNum,
            lngNum,
            finalImage
        );

        res.status(201).json({
            success: true,
            message: "Ort erfolgreich gespeichert!",
            place: {
                id: info.lastInsertRowid,
                slug,
                title: title.trim(),
                category_id: catIdNum,
                description: description.trim(),
                latitude: latNum,
                longitude: lngNum,
                image_url: finalImage
            }
        });
    } catch (error) {
        console.error("Fehler bei POST /api/places:", error);
        res.status(500).json({
            success: false,
            error: "Datenbankfehler beim Speichern: " + error.message
        });
    }
});

// Server starten
app.listen(PORT, () => {
    console.log(`Server läuft auf http://localhost:${PORT}`);
});
