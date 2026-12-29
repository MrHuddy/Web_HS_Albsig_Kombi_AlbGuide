// Einheitliches Format für alle Fehlerantworten
function sendError(res, status, code, message, errors) {
    const body = { success: false, error: message, code };
    if (errors) body.errors = errors;
    return res.status(status).json(body);
}

// Fehler aus try/catch auswerten (inkl. SQLite-Fehlercodes)
function handleError(res, error, fallback) {
    console.error(fallback, error);

    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return sendError(res, 409, "DUPLICATE_ENTRY", "Ein Ort mit diesem Namen existiert bereits.");
    }
    if (error.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
        return sendError(res, 400, "INVALID_REFERENCE", "Die ausgewählte Kategorie ist ungültig.");
    }
    return sendError(res, 500, "INTERNAL_ERROR", fallback);
}

// Fängt Fehler ab, die vor den Routen entstehen (Upload, kaputtes JSON)
function errorMiddleware(err, req, res, next) {
    if (err.code === "LIMIT_FILE_SIZE") {
        return sendError(res, 413, "FILE_TOO_LARGE", "Das Foto ist zu groß (maximal 5 MB).");
    }
    if (err.code === "INVALID_FILE_TYPE") {
        return sendError(res, 415, "INVALID_FILE_TYPE", err.message);
    }
    if (err.type === "entity.parse.failed") {
        return sendError(res, 400, "INVALID_JSON", "Die Anfrage enthält ungültiges JSON.");
    }
    return handleError(res, err, "Interner Serverfehler.");
}

module.exports = { sendError, handleError, errorMiddleware };