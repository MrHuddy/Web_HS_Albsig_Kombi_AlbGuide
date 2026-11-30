// ==========================================
// KONFIGURATION & FAVORITEN (COOKIES)
// ==========================================
const COOKIE_NAME = "albguide_favorites";
const COOKIE_DAYS = 30;

function setCookie(name, value, days) {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
    try { localStorage.setItem(name, value); } catch (e) {}
}

function getCookie(name) {
    if (document.cookie) {
        const cookies = document.cookie.split(/;\s*/);
        for (const c of cookies) {
            const eq = c.indexOf("=");
            if (eq > -1 && c.substring(0, eq) === name) {
                return decodeURIComponent(c.substring(eq + 1));
            }
        }
    }
    try {
        const lsVal = localStorage.getItem(name);
        if (lsVal) return lsVal;
    } catch (e) {}
    return null;
}

function getFavorites() {
    const val = getCookie(COOKIE_NAME);
    if (!val) return [];
    try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function saveFavorites(favsArray) {
    setCookie(COOKIE_NAME, JSON.stringify(favsArray), COOKIE_DAYS);
}

function toggleFavorite(placeId) {
    if (!placeId) return;
    let favs = getFavorites();
    const index = favs.indexOf(placeId);

    if (index > -1) {
        favs.splice(index, 1);
    } else {
        favs.push(placeId);
    }

    saveFavorites(favs);
    updateAllFavoriteButtons();

    const categorySelect = document.getElementById("category-filter");
    if (categorySelect && categorySelect.value === "favorites") {
        filterPlaces();
    }
}

function toggleFavoriteFromDetails() {
    const details = document.getElementById("place-details");
    const currentId = details.getAttribute("data-current-place-id");
    if (currentId) {
        toggleFavorite(currentId);
    }
}

function updateAllFavoriteButtons() {
    const favs = getFavorites();

    document.querySelectorAll("#places-list article").forEach(article => {
        const placeId = article.getAttribute("data-place-id");
        const btn = article.querySelector(".favorite-btn");
        if (btn && placeId) {
            const isFav = favs.includes(placeId);
            btn.classList.toggle("active", isFav);
            btn.setAttribute("aria-label", isFav ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen");
            btn.title = isFav ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen";
        }
    });

    const details = document.getElementById("place-details");
    const currentDetailId = details.getAttribute("data-current-place-id");
    const detailFavBtn = document.getElementById("details-fav-btn");
    if (detailFavBtn && currentDetailId) {
        const isFav = favs.includes(currentDetailId);
        detailFavBtn.classList.toggle("active", isFav);
    }
}

// ==========================================
// DETAILANSICHT
// ==========================================
function openDetailsFor(placeId, title, category, description, imgSrc) {
    const details = document.getElementById("place-details");
    details.setAttribute("data-current-place-id", placeId);

    document.getElementById("details-title").textContent = title;
    document.getElementById("details-category").innerHTML = `<strong>Kategorie:</strong> ${escapeHtml(category)}`;
    document.getElementById("details-description").textContent = description;
    if (imgSrc) {
        document.getElementById("details-img").src = imgSrc;
    }

    details.classList.remove("hidden");
    updateAllFavoriteButtons();
    details.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function closeDetails() {
    document.getElementById("place-details").classList.add("hidden");
}

// ==========================================
// REST-API: DATEN LADEN & RENDERN (GET)
// ==========================================
let ladefehler = false;

// Zeigt eine Meldung über der Ortsliste an, ein leerer Text blendet sie aus
function zeigeListenMeldung(text, typ = "") {
    const message = document.getElementById("places-message");
    message.textContent = text;
    message.className = typ;
    message.hidden = text === "";
}

async function loadPlacesFromAPI() {
    try {
        const response = await fetch("/api/places");
        if (!response.ok) throw new Error("Fehler beim Abrufen");

        const places = await response.json();
        ladefehler = false;
        renderPlaces(places);
        // Eingestellte Suche und Kategorie auch nach dem Neuladen anwenden
        filterPlaces();
    } catch (err) {
        console.error("Ladefehler:", err);
        ladefehler = true;
        document.getElementById("places-list").innerHTML = "";
        zeigeListenMeldung("Die Orte konnten nicht geladen werden. Bitte lade die Seite neu.", "error");
    }
}

function renderPlaces(places) {
    const list = document.getElementById("places-list");
    list.innerHTML = "";

    const favs = getFavorites();

    places.forEach(place => {
        const isFav = favs.includes(place.slug);
        const li = document.createElement("li");

        li.innerHTML = `
            <article data-place-id="${escapeHtml(place.slug)}" data-category="${escapeHtml(place.category)}">
                <div class="place-header">
                    <h4>${escapeHtml(place.title)}</h4>
                    <button type="button" class="favorite-btn ${isFav ? 'active' : ''}" 
                            aria-label="${isFav ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}" 
                            title="${isFav ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}">
                        ★
                    </button>
                </div>
                <p><strong>Kategorie:</strong> ${escapeHtml(formatCategory(place.category))}</p>
                <p>${escapeHtml(place.description)}</p>
                <button type="button" class="show-map-btn">
                    Auf Karte anzeigen
                </button>
            </article>
        `;

        // Nur diese Texte werden von der Suche berücksichtigt (nicht die Button-Beschriftungen)
        li.querySelector("article").dataset.searchText =
            [place.title, formatCategory(place.category), place.description].join("\n").toLowerCase();

        // Klicks per addEventListener verbinden: So werden Texte aus der Datenbank
        // nie als JavaScript ausgeführt (auch nicht bei Anführungszeichen oder Zeilenumbrüchen)
        li.querySelector(".favorite-btn").addEventListener("click", () => toggleFavorite(place.slug));
        li.querySelector(".show-map-btn").addEventListener("click", () => {
            openDetailsFor(place.slug, place.title, formatCategory(place.category), place.description, place.image_url);
        });

        list.appendChild(li);
    });
}

function formatCategory(cat) {
    const map = {
        'natur': 'Natur & Wandern',
        'kultur': 'Kultur & Geschichte',
        'aussicht': 'Aussichtspunkt',
        'gastro': 'Essen & Trinken'
    };
    return map[cat] || cat;
}

function escapeHtml(text) {
    if (!text) return "";
    return String(text).replace(/[&<>"']/g, m => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[m]));
}

// ==========================================
// FILTERUNG
// ==========================================
function filterPlaces() {
    // Bei einem Ladefehler bleibt die Fehlermeldung stehen
    if (ladefehler) return;

    const query = (document.getElementById("search").value || "").toLowerCase().trim();
    const category = document.getElementById("category-filter").value;
    const favs = getFavorites();

    const entries = document.querySelectorAll("#places-list li");
    let treffer = 0;

    entries.forEach(li => {
        const article = li.querySelector("article");
        if (!article) return;

        const placeId = article.getAttribute("data-place-id");
        const placeCategory = article.getAttribute("data-category") || "";
        const text = article.dataset.searchText || "";

        const matchesQuery = query === "" || text.includes(query);
        let matchesCategory = true;

        if (category === "favorites") {
            matchesCategory = favs.includes(placeId);
        } else if (category !== "") {
            matchesCategory = (placeCategory === category);
        }

        const sichtbar = matchesQuery && matchesCategory;
        li.style.display = sichtbar ? "" : "none";
        if (sichtbar) treffer++;
    });

    if (entries.length === 0) {
        zeigeListenMeldung("Es sind noch keine Orte vorhanden.");
    } else if (treffer === 0) {
        zeigeListenMeldung("Keine passenden Orte gefunden.");
    } else {
        zeigeListenMeldung("");
    }
}

// ==========================================
// REST-API: FORMULAR ABSENDEN (POST)
// ==========================================
const addPlaceForm = document.getElementById("add-place-form");
const formMessage = document.getElementById("form-message");

// Zeigt eine Meldung unter dem Formular an
function zeigeMeldung(text, typ) {
    formMessage.textContent = text;
    formMessage.className = typ; // "success" oder "error"
}

addPlaceForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    // Werte aus dem Formular holen
    const title = document.getElementById("place-title").value.trim();
    const category = document.getElementById("place-category").value;
    const description = document.getElementById("place-description").value.trim();
    const latitude = parseFloat(document.getElementById("place-lat").value);
    const longitude = parseFloat(document.getElementById("place-lng").value);

    // Eingaben prüfen
    const fehler = [];

    if (title.length < 2) {
        fehler.push("Der Name muss mindestens 2 Zeichen lang sein.");
    }
    if (category === "") {
        fehler.push("Bitte eine Kategorie wählen.");
    }
    if (description.length < 5) {
        fehler.push("Die Beschreibung muss mindestens 5 Zeichen lang sein.");
    }
    if (isNaN(latitude) || latitude < -90 || latitude > 90) {
        fehler.push("Der Breitengrad muss eine Zahl zwischen -90 und 90 sein.");
    }
    if (isNaN(longitude) || longitude < -180 || longitude > 180) {
        fehler.push("Der Längengrad muss eine Zahl zwischen -180 und 180 sein.");
    }

    // Bei Fehlern abbrechen, die Eingaben bleiben stehen
    if (fehler.length > 0) {
        zeigeMeldung(fehler.join(" "), "error");
        return;
    }

    // Daten an den Server schicken
    const placeData = {
        title: title,
        category: category,
        description: description,
        latitude: latitude,
        longitude: longitude
    };

    try {
        const response = await fetch("/api/places", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(placeData)
        });

        const result = await response.json();

        if (response.ok) {
            zeigeMeldung("Der Ort wurde erfolgreich gespeichert!", "success");
            addPlaceForm.reset();
            loadPlacesFromAPI();
        } else if (result.errors) {
            zeigeMeldung(result.errors.join(" "), "error");
        } else {
            zeigeMeldung("Der Ort konnte nicht gespeichert werden.", "error");
        }
    } catch (error) {
        console.error(error);
        zeigeMeldung("Es ist ein Fehler aufgetreten. Ist der Server gestartet?", "error");
    }
});

// Beim Laden der Seite Daten holen
document.addEventListener("DOMContentLoaded", () => {
    loadPlacesFromAPI();
});
