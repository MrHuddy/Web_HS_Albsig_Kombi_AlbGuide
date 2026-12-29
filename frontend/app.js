// ==========================================
// KONFIGURATION & FAVORITEN (COOKIES)
// ==========================================
const API_URL = "http://localhost:8000";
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

function toggleFavorite(placeSlug) {
    if (!placeSlug) return;
    let favs = getFavorites();
    const index = favs.indexOf(placeSlug);

    if (index > -1) {
        favs.splice(index, 1);
    } else {
        favs.push(placeSlug);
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
    const currentSlug = details.getAttribute("data-current-place-id");
    if (currentSlug) {
        toggleFavorite(currentSlug);
    }
}

function updateAllFavoriteButtons() {
    const favs = getFavorites();

    document.querySelectorAll("#places-list article").forEach(article => {
        const placeSlug = article.getAttribute("data-place-id");
        const btn = article.querySelector(".favorite-btn");
        if (btn && placeSlug) {
            const isFav = favs.includes(placeSlug);
            btn.classList.toggle("active", isFav);
            btn.setAttribute("aria-label", isFav ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen");
            btn.title = isFav ? "Aus Favoriten entfernen" : "Zu Favoriten hinzufügen";
        }
    });

    const details = document.getElementById("place-details");
    const currentDetailSlug = details.getAttribute("data-current-place-id");
    const detailFavBtn = document.getElementById("details-fav-btn");
    if (detailFavBtn && currentDetailSlug) {
        const isFav = favs.includes(currentDetailSlug);
        detailFavBtn.classList.toggle("active", isFav);
    }
}

// ==========================================
// DETAILANSICHT
// ==========================================
function openDetailsFor(placeSlug, title, categoryName, description, imgSrc) {
    const details = document.getElementById("place-details");
    details.setAttribute("data-current-place-id", placeSlug);

    document.getElementById("details-title").textContent = title;
    document.getElementById("details-category").innerHTML = `<strong>Kategorie:</strong> ${escapeHtml(categoryName)}`;
    document.getElementById("details-description").textContent = description;
    if (imgSrc) {
        document.getElementById("details-img").src =
    imgSrc.startsWith("uploads/") ? `${API_URL}/${imgSrc}` : imgSrc;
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

function zeigeListenMeldung(text, typ = "") {
    const message = document.getElementById("places-message");
    if (!message) return;
    message.textContent = text;
    message.className = typ;
    message.hidden = text === "";
}

// Liest die Fehlermeldung des Servers aus der Antwort
async function fehlerAusAntwort(response, ersatztext) {
    try {
        const result = await response.json();
        return result.error || ersatztext;
    } catch (e) {
        return ersatztext;
    }
}

async function loadCategoriesFromAPI() {
    try {
        const response = await fetch(`${API_URL}/api/categories`);
        if (!response.ok) {
            zeigeMeldung(await fehlerAusAntwort(response, "Die Kategorien konnten nicht geladen werden."), "error");
            return;
        }
        const categories = await response.json();

        // 1. Formular-Dropdown befüllen
        const formCategorySelect = document.getElementById("place-category");
        if (formCategorySelect) {
            formCategorySelect.innerHTML = '<option value="">Bitte wählen...</option>';
            categories.forEach(cat => {
                const opt = document.createElement("option");
                opt.value = cat.id; // Sendet category_id (1, 2, 3...)
                opt.textContent = cat.name;
                formCategorySelect.appendChild(opt);
            });
        }
    } catch (err) {
        console.error("Fehler beim Laden der Kategorien:", err);
        zeigeMeldung("Die Kategorien konnten nicht geladen werden. Ist der Server gestartet?", "error");
    }
}

async function loadPlacesFromAPI() {
    try {
        const response = await fetch(`${API_URL}/api/places`);
                if (!response.ok) {
            ladefehler = true;
            document.getElementById("places-list").innerHTML = "";
            zeigeListenMeldung(await fehlerAusAntwort(response, "Die Orte konnten nicht geladen werden."), "error");
            return;
        }

        const places = await response.json();
        ladefehler = false;
        renderPlaces(places);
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
        const categorySlug = place.category_slug || "";
        const categoryName = place.category_name || "Unbekannt";
        const li = document.createElement("li");

        li.innerHTML = `
            <article data-place-id="${escapeHtml(place.slug)}" data-category="${escapeHtml(categorySlug)}">
                <div class="place-header">
                    <h4>${escapeHtml(place.title)}</h4>
                    <button type="button" class="favorite-btn ${isFav ? 'active' : ''}" 
                            aria-label="${isFav ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}" 
                            title="${isFav ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}">
                        ★
                    </button>
                </div>
                <p><strong>Kategorie:</strong> ${escapeHtml(categoryName)}</p>
                <p>${escapeHtml(place.description)}</p>
                <button type="button" class="show-map-btn">
                    Auf Karte anzeigen
                </button>
            </article>
        `;

        li.querySelector("article").dataset.searchText =
            [place.title, categoryName, place.description].join("\n").toLowerCase();

        li.querySelector(".favorite-btn").addEventListener("click", () => toggleFavorite(place.slug));
        li.querySelector(".show-map-btn").addEventListener("click", () => {
            openDetailsFor(place.slug, place.title, categoryName, place.description, place.image_url);
        });

        list.appendChild(li);
    });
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

function zeigeMeldung(text, typ) {
    if (!formMessage) {
        alert(text);
        return;
    }
    formMessage.textContent = text;
    formMessage.className = typ;
}

if (addPlaceForm) {
    addPlaceForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const formData = new FormData(addPlaceForm);
        const categoryId = document.getElementById("place-category").value;
        formData.set("category_id", categoryId);

        try {
            const response = await fetch(`${API_URL}/api/places`, {
                method: "POST",
                body: formData // Sendet Multipart-Formdata inkl. Bilddatei
            });

            const result = await response.json();

            if (response.ok && result.success) {
                zeigeMeldung("Der Ort wurde erfolgreich gespeichert!", "success");
                addPlaceForm.reset();
                loadPlacesFromAPI();
            } else if (result.errors) {
                zeigeMeldung(result.errors.join(" "), "error");
            } else {
                zeigeMeldung(result.error || "Der Ort konnte nicht gespeichert werden.", "error");
            }
        } catch (error) {
            console.error(error);
            zeigeMeldung("Es ist ein Fehler aufgetreten. Ist der Server gestartet?", "error");
        }
    });
}

// Beim Laden der Seite Daten holen
document.addEventListener("DOMContentLoaded", () => {
    loadCategoriesFromAPI();
    loadPlacesFromAPI();
});
