const db = require("../database");

const CategoriesDAO = {
    findAll() {
        return db.prepare("SELECT * FROM categories ORDER BY id ASC").all();
    },

    findById(id) {
        return db.prepare("SELECT * FROM categories WHERE id = ?").get(id);
    }
};

module.exports = CategoriesDAO;