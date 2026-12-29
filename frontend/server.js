const express = require("express");

const app = express();
const PORT = 3000;

app.use(express.static(__dirname)); // Liefert nur die statischen Dateien aus

app.listen(PORT, () => {
    console.log(`Frontend läuft auf http://localhost:${PORT}`);
});