const db = require("../database");

// Gemeinsame Abfrage: Orte inklusive Kategorienamen
const SELECT_PLACES = `
    SELECT places.*, categories.name as category_name, categories.slug as category_slug
    FROM places
    JOIN categories ON places.category_id = categories.id
`;

const PlacesDAO = {
    findAll() {
        return db.prepare(`${SELECT_PLACES} ORDER BY places.id DESC`).all();
    },

    findById(id) {
        return db.prepare(`${SELECT_PLACES} WHERE places.id = ?`).get(id);
    },

    findByCategory(categoryId) {
        return db.prepare(`${SELECT_PLACES} WHERE places.category_id = ? ORDER BY places.id DESC`).all(categoryId);
    },

    search(term) {
        const like = `%${term}%`;
        return db.prepare(`${SELECT_PLACES} WHERE places.title LIKE ? OR places.description LIKE ? ORDER BY places.id DESC`).all(like, like);
    },

        findByTitle(title) {
        return db.prepare("SELECT id FROM places WHERE title = ? COLLATE NOCASE").get(title);
    },


    create(placeData) {
        const info = db.prepare(`
            INSERT INTO places (slug, title, category_id, description, latitude, longitude, image_url)
            VALUES (@slug, @title, @category_id, @description, @latitude, @longitude, @image_url)
        `).run(placeData);
        return { id: info.lastInsertRowid, ...placeData };
    },

    update(id, placeData) {
        const info = db.prepare(`
            UPDATE places
            SET title = @title, category_id = @category_id, description = @description,
                latitude = @latitude, longitude = @longitude, image_url = @image_url
            WHERE id = @id
        `).run({ ...placeData, id });
        return info.changes > 0;
    },

    delete(id) {
        const info = db.prepare("DELETE FROM places WHERE id = ?").run(id);
        return info.changes > 0;
    }
};

module.exports = PlacesDAO;