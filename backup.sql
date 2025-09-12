PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE BreakCollection (id INTEGER PRIMARY KEY, shop TEXT, title TEXT, name TEXT, headerText TEXT, placement TEXT DEFAULT 'selectedProducts', selectedItems TEXT, createdAt DATETIME DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME);
COMMIT;
