const express = require("express");
const path = require("path");
const cors = require("cors");
const PlacesDAO = require("./dao/PlacesDAO");
const CategoriesDAO = require("./dao/CategoriesDAO");
const { sendError, handleError, errorMiddleware } = require("./errors");
const upload = require("./upload"); // Multer Upload für kollisionssichere Bilder

const app = express();
const PORT = 8000; // Hinweis: Port 8000 fürs Backend (Dozentenanforderung)

// Middlewares
app.use(cors({ origin: "http://localhost:3000" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Statische Ordner freigeben (für hochgeladene Bilder)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));


// -------------------------------------------------------------
// REST-API: GET /api/categories (Alle Kategorien für Dropdowns)
// -------------------------------------------------------------
app.get("/api/categories", (req, res) => {
    try {
        const categories = CategoriesDAO.findAll();
        res.json(categories);
        } catch (error) {
        handleError(res, error, "Fehler beim Laden der Kategorien.");
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places (Alle Orte inkl. Kategorienamen laden)
// -------------------------------------------------------------
app.get("/api/places", (req, res) => {
    try {
        const places = PlacesDAO.findAll();
        res.json(places);
    } catch (error) {
        handleError(res, error, "Fehler beim Laden der Orte.");
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places/:id (Einzelnen Ort abrufen)
// -------------------------------------------------------------
app.get("/api/places/:id", (req, res) => {
    try {
        const placeId = parseInt(req.params.id, 10);
        const place = PlacesDAO.findById(placeId);

        if (!place) {
            return sendError(res, 404, "NOT_FOUND", "Ort nicht gefunden.");
        }
        res.json(place);
    } catch (error) {
        handleError(res, error, "Fehler beim Abrufen des Ortes.");
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places/byCategory/:categoryId (Nach Kategorie)
// -------------------------------------------------------------
app.get("/api/places/byCategory/:categoryId", (req, res) => {
    try {
        const catId = parseInt(req.params.categoryId, 10);
        const places = PlacesDAO.findByCategory(catId);

        res.json(places);
    } catch (error) {
        handleError(res, error, "Fehler beim Filtern nach Kategorie.");
    }
});

// -------------------------------------------------------------
// REST-API: GET /api/places/search/:term (Nach Suchbegriff suchen)
// -------------------------------------------------------------
app.get("/api/places/search/:term", (req, res) => {
    try {
        const places = PlacesDAO.search(req.params.term.trim());

        res.json(places);
    } catch (error) {
        handleError(res, error, "Fehler bei der Suche.");
    }
});

// -------------------------------------------------------------
// Gemeinsame Validierung für POST und PUT
// -------------------------------------------------------------
function validatePlace(body) {
    const { title, category_id, description, latitude, longitude } = body || {};
    const errors = [];

    if (!title || typeof title !== "string" || title.trim().length < 2) {
        errors.push("Titel muss mindestens 2 Zeichen lang sein.");
    }

    const catIdNum = parseInt(category_id, 10);
    if (isNaN(catIdNum)) {
        errors.push("Bitte eine gültige Kategorie auswählen.");
    } else if (!CategoriesDAO.findById(catIdNum)) {
        errors.push("Ausgewählte Kategorie existiert nicht.");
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

    if (errors.length > 0) {
        return { errors };
    }

    return {
        errors,
        data: {
            title: title.trim(),
            category_id: catIdNum,
            description: description.trim(),
            latitude: latNum,
            longitude: lngNum
        }
    };
}

// -------------------------------------------------------------
// REST-API: POST /api/places (Neuen Ort speichern mit Bildupload)
// -------------------------------------------------------------
app.post("/api/places", upload.single("image"), (req, res) => {
    try {
        const { errors, data } = validatePlace(req.body);

        // Bei Validierungsfehlern abbrechen
        if (errors.length > 0) {
            return sendError(res, 400, "VALIDATION_ERROR", errors.join(" "), errors);
        }

        if (PlacesDAO.findByTitle(data.title)) {
            return sendError(res, 409, "DUPLICATE_ENTRY", "Ein Ort mit diesem Namen existiert bereits.");
        }

        // Generiere lesbaren, kollisionssicheren Slug
        const cleanTitle = data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const slug = `${cleanTitle}-${Date.now().toString().slice(-6)}`;

        // Bildpfad: Eindeutiger Upload-Dateipfad oder Fallback
        const finalImage = req.file ? `uploads/${req.file.filename}` : "img/EbingenBspKarte.png";

        const place = PlacesDAO.create({
            slug,
            ...data,
            image_url: finalImage
        });

        res.status(201).json({
            success: true,
            message: "Ort erfolgreich gespeichert!",
            place
        });
    } catch (error) {
        handleError(res, error, "Fehler beim Speichern des Ortes.");
    }
});

// -------------------------------------------------------------
// REST-API: PUT /api/places/:id (Ort aktualisieren)
// -------------------------------------------------------------
app.put("/api/places/:id", upload.single("image"), (req, res) => {
    try {
        const placeId = parseInt(req.params.id, 10);
        const existing = PlacesDAO.findById(placeId);

        if (!existing) {
            return sendError(res, 404, "NOT_FOUND", "Ort nicht gefunden.");
        }

        const { errors, data } = validatePlace(req.body);
        if (errors.length > 0) {
            return sendError(res, 400, "VALIDATION_ERROR", errors.join(" "), errors);
        }

        const sameTitle = PlacesDAO.findByTitle(data.title);
        if (sameTitle && sameTitle.id !== placeId) {
            return sendError(res, 409, "DUPLICATE_ENTRY", "Ein Ort mit diesem Namen existiert bereits.");
        }

        // Ohne neues Foto bleibt das bisherige Bild erhalten
        const image_url = req.file ? `uploads/${req.file.filename}` : existing.image_url;

        PlacesDAO.update(placeId, { ...data, image_url });
        res.json({
            success: true,
            message: "Ort erfolgreich aktualisiert!",
            place: PlacesDAO.findById(placeId)
        });
    } catch (error) {
        handleError(res, error, "Fehler beim Aktualisieren des Ortes.");
    }
});

// -------------------------------------------------------------
// REST-API: DELETE /api/places/:id (Ort löschen)
// -------------------------------------------------------------
app.delete("/api/places/:id", (req, res) => {
    try {
        const placeId = parseInt(req.params.id, 10);

        if (!PlacesDAO.delete(placeId)) {
            return sendError(res, 404, "NOT_FOUND", "Ort nicht gefunden.");
        }
        res.json({ success: true, message: "Ort erfolgreich gelöscht!" });
    } catch (error) {
        handleError(res, error, "Fehler beim Löschen des Ortes.");
    }
});

// Unbekannte API-Adressen und alle übrigen Fehler
app.use("/api", (req, res) => sendError(res, 404, "NOT_FOUND", "Diese API-Adresse gibt es nicht."));
app.use(errorMiddleware);

// Server starten
app.listen(PORT, () => {
    console.log(`Server läuft auf http://localhost:${PORT}`);
});
