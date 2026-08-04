import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, 'travel_planner.db');

let db = null;

export async function getDb() {
  if (db) return db;

  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS itineraries (
      id TEXT PRIMARY KEY,
      from_location TEXT NOT NULL DEFAULT 'Local',
      destination TEXT NOT NULL,
      travel_date TEXT NOT NULL DEFAULT '',
      duration INTEGER NOT NULL,
      budget TEXT NOT NULL,
      interests TEXT NOT NULL,
      vibes TEXT DEFAULT '[]',
      transportation TEXT NOT NULL,
      travelers INTEGER DEFAULT 1,
      status TEXT DEFAULT 'Upcoming',
      itinerary_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safe migration checks for backwards compatibility
  try {
    await db.exec(`ALTER TABLE itineraries ADD COLUMN travelers INTEGER DEFAULT 1`);
  } catch (err) {}

  try {
    await db.exec(`ALTER TABLE itineraries ADD COLUMN vibes TEXT DEFAULT '[]'`);
  } catch (err) {}

  try {
    await db.exec(`ALTER TABLE itineraries ADD COLUMN from_location TEXT DEFAULT 'Local'`);
  } catch (err) {}

  try {
    await db.exec(`ALTER TABLE itineraries ADD COLUMN travel_date TEXT DEFAULT ''`);
  } catch (err) {}

  try {
    await db.exec(`ALTER TABLE itineraries ADD COLUMN status TEXT DEFAULT 'Upcoming'`);
  } catch (err) {}

  return db;
}

export async function saveItinerary({ id, fromLocation, destination, travelDate, duration, budget, interests, vibes, transportation, travelers, status, itineraryData }) {
  const database = await getDb();
  await database.run(
    `INSERT INTO itineraries (id, from_location, destination, travel_date, duration, budget, interests, vibes, transportation, travelers, status, itinerary_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      fromLocation || 'Local',
      destination,
      travelDate || '',
      duration,
      budget,
      JSON.stringify(interests),
      JSON.stringify(vibes || []),
      transportation,
      travelers || 1,
      status || 'Upcoming',
      JSON.stringify(itineraryData)
    ]
  );
}

export async function getItineraries() {
  const database = await getDb();
  const rows = await database.all(`SELECT * FROM itineraries ORDER BY created_at DESC`);
  return rows.map(row => ({
    id: row.id,
    fromLocation: row.from_location,
    destination: row.destination,
    travelDate: row.travel_date,
    duration: row.duration,
    budget: row.budget,
    interests: JSON.parse(row.interests),
    vibes: JSON.parse(row.vibes || '[]'),
    transportation: row.transportation,
    travelers: row.travelers || 1,
    status: row.status || 'Upcoming',
    itineraryData: JSON.parse(row.itinerary_json),
    createdAt: row.created_at
  }));
}

export async function getItineraryById(id) {
  const database = await getDb();
  const row = await database.get(`SELECT * FROM itineraries WHERE id = ?`, [id]);
  if (!row) return null;
  return {
    id: row.id,
    fromLocation: row.from_location,
    destination: row.destination,
    travelDate: row.travel_date,
    duration: row.duration,
    budget: row.budget,
    interests: JSON.parse(row.interests),
    vibes: JSON.parse(row.vibes || '[]'),
    transportation: row.transportation,
    travelers: row.travelers || 1,
    status: row.status || 'Upcoming',
    itineraryData: JSON.parse(row.itinerary_json),
    createdAt: row.created_at
  };
}

export async function updateItineraryStatus(id, status) {
  const database = await getDb();
  await database.run(`UPDATE itineraries SET status = ? WHERE id = ?`, [status, id]);
}

export async function deleteItinerary(id) {
  const database = await getDb();
  await database.run(`DELETE FROM itineraries WHERE id = ?`, [id]);
}
