const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'local.db');
const db = new sqlite3.Database(dbPath);

console.log('Starting cleanup...');

db.serialize(() => {
    // 1. Identify duplicates based on fields that should be unique for a visit
    // studentNumber, activity, and the floor of timeIn (to ignore second differences)
    db.all(`
        SELECT studentNumber, activity, SUBSTR(timeIn, 1, 16) as timeMin, COUNT(*) as count 
        FROM logs 
        GROUP BY studentNumber, activity, timeMin 
        HAVING count > 1
    `, (err, rows) => {
        if (err) {
            console.error('Error finding duplicates:', err.message);
            return;
        }

        console.log(`Found ${rows.length} groups of duplicates.`);

        if (rows.length === 0) {
            console.log('No duplicates found.');
            return;
        }

        let deletedCount = 0;
        let processedGroups = 0;

        rows.forEach(row => {
            // Keep the one that is synced=1 or has firebaseId if possible
            db.run(`
                DELETE FROM logs 
                WHERE rowid NOT IN (
                    SELECT rowid 
                    FROM logs 
                    WHERE studentNumber = ? AND activity = ? AND SUBSTR(timeIn, 1, 16) = ?
                    ORDER BY synced DESC, firebaseId DESC
                    LIMIT 1
                )
                AND studentNumber = ? AND activity = ? AND SUBSTR(timeIn, 1, 16) = ?
            `, [row.studentNumber, row.activity, row.timeMin, row.studentNumber, row.activity, row.timeMin], function (deleteErr) {
                if (deleteErr) {
                    console.error('Delete error:', deleteErr.message);
                } else {
                    deletedCount += this.changes;
                }

                processedGroups++;
                if (processedGroups === rows.length) {
                    console.log(`Cleanup complete. Deleted ${deletedCount} duplicate rows.`);
                    db.close();
                }
            });
        });
    });
});
