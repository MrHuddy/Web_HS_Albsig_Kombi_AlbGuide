// upload.js
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Zielordner sicherstellen
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Speicher-Konfiguration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Kollisionssicherer Dateiname: place-<timestamp>-<random-hex>.<ext>
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `place-${uniqueSuffix}${ext}`);
    }
});

// Dateifilter: Nur gängige Bildformate zulassen
const fileFilter = (req, file, cb) => {
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
                const error = new Error('Ungültiger Dateityp! Es sind nur JPEG, PNG, WEBP und GIF erlaubt.');
        error.code = 'INVALID_FILE_TYPE';
        cb(error, false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // Maximal 5 MB
    }
});

module.exports = upload;
