const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'local.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    db.all("SELECT DISTINCT officeId FROM logs", (err, rows) => {
        if (err) {
            console.error(err.message);
            return;
        }
        console.log('Office IDs:', rows);
    });

    db.all("SELECT id, studentName, studentNumber, officeId, timeOut, status FROM logs WHERE timeOut IS NULL", (err, rows) => {
        if (err) {
            console.error(err.message);
            return;
        }
        console.log('Active Logs:', rows);
    });
});
db.close();
