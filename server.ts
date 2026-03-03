import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("entities.db");

// Initialize Database Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS entites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vards TEXT NOT NULL,
    pareizi TEXT
  );

  CREATE TABLE IF NOT EXISTS svesvardi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    versija TEXT NOT NULL,
    pareizi TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS izdzest (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    blacklist TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS correct_spelling_pronunciations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pronunciation TEXT NOT NULL,
    name TEXT NOT NULL
  );

  -- Materialized view equivalent in SQLite (using a regular view or table)
  CREATE VIEW IF NOT EXISTS entites_skaits AS
  SELECT vards, COUNT(*) as skaits
  FROM entites
  GROUP BY vards;
`);

// Seed some initial data if empty for demo purposes
const count = db.prepare("SELECT COUNT(*) as count FROM entites").get() as { count: number };
if (count.count === 0) {
  const insert = db.prepare("INSERT INTO entites (vards, pareizi) VALUES (?, ?)");
  const words = ["apple", "banana", "cherry", "date", "elderberry", "fig", "grape"];
  words.forEach(w => {
    for(let i=0; i < Math.floor(Math.random() * 50) + 10; i++) {
        insert.run(w, null);
    }
  });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/stats", (req, res) => {
    const totalUnique = db.prepare("SELECT COUNT(DISTINCT vards) as count FROM entites").get();
    const totalMentions = db.prepare("SELECT COUNT(*) as count FROM entites").get();
    res.json({ totalUnique, totalMentions });
  });

  app.get("/api/entities", (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = 50;
    const offset = (page - 1) * perPage;

    const list = db.prepare(`
      SELECT vards 
      FROM entites 
      WHERE (pareizi IS NULL OR pareizi = '') 
      AND vards NOT IN (SELECT blacklist FROM izdzest)
      GROUP BY vards 
      ORDER BY MAX(id) DESC 
      LIMIT ? OFFSET ?
    `).all(perPage, offset);

    const totalRows = db.prepare(`
      SELECT COUNT(DISTINCT vards) as count 
      FROM entites 
      WHERE (pareizi IS NULL OR pareizi = '') 
      AND vards NOT IN (SELECT blacklist FROM izdzest)
    `).get() as { count: number };

    res.json({
      list,
      totalPages: Math.ceil(totalRows.count / perPage),
      currentPage: page
    });
  });

  app.get("/api/counts", (req, res) => {
    const sort = req.query.sort === "vards" ? "vards" : "skaits";
    const dir = req.query.dir === "asc" ? "ASC" : "DESC";
    const counts = db.prepare(`SELECT * FROM entites_skaits ORDER BY ${sort} ${dir} LIMIT 100`).all();
    res.json(counts);
  });

  app.get("/api/search", (req, res) => {
    const q = req.query.q as string;
    const results = db.prepare("SELECT vards, skaits FROM entites_skaits WHERE vards LIKE ? LIMIT 10").all(`%${q}%`);
    res.json(results);
  });

  app.post("/api/action", (req, res) => {
    const { action, ...data } = req.body;

    try {
      if (action === "dictionary") {
        const { original_word, latvian_word } = data;
        const transaction = db.transaction(() => {
          db.prepare("INSERT INTO svesvardi (versija, pareizi) VALUES (?, ?)").run(original_word, latvian_word);
          db.prepare("UPDATE entites SET pareizi = ? WHERE vards = ? AND (pareizi IS NULL OR pareizi = '')").run(latvian_word, original_word);
        });
        transaction();
        return res.json({ status: "success" });
      }

      if (action === "invalid") {
        const { word } = data;
        db.prepare("INSERT OR IGNORE INTO izdzest (blacklist) VALUES (?)").run(word);
        return res.json({ status: "success" });
      }

      if (action === "cleanup") {
        const deleted = db.prepare(`
          DELETE FROM entites 
          WHERE vards IN (SELECT blacklist FROM izdzest)
          RETURNING vards
        `).all() as { vards: string }[];
        
        const report = `Cleanup Report\nDate: ${new Date().toISOString()}\nDeleted: ${deleted.length}\n\nItems:\n${deleted.map(d => `- ${d.vards}`).join("\n")}`;
        return res.json({ status: "success", count: deleted.length, report });
      }

      if (action === "correct") {
        const { original_word, correct_word } = data;
        db.prepare("UPDATE entites SET pareizi = ? WHERE vards = ?").run(correct_word, original_word);
        return res.json({ status: "success" });
      }

      if (action === "sync_corrections") {
        const transaction = db.transaction(() => {
          const updated1 = db.prepare(`
            UPDATE entites
            SET pareizi = (SELECT pareizi FROM svesvardi WHERE svesvardi.versija = entites.vards)
            WHERE EXISTS (SELECT 1 FROM svesvardi WHERE svesvardi.versija = entites.vards)
            RETURNING vards, pareizi
          `).all() as any[];

          const updated2 = db.prepare(`
            UPDATE entites
            SET pareizi = (SELECT name FROM correct_spelling_pronunciations WHERE correct_spelling_pronunciations.pronunciation = entites.vards)
            WHERE EXISTS (SELECT 1 FROM correct_spelling_pronunciations WHERE correct_spelling_pronunciations.pronunciation = entites.vards)
            RETURNING vards, pareizi
          `).all() as any[];

          return [...updated1, ...updated2];
        });

        const updatedRows = transaction();
        const report = `Sync Report\nDate: ${new Date().toISOString()}\nUpdated: ${updatedRows.length}\n\nChanges:\n${updatedRows.map(r => `- ${r.vards} => ${r.pareizi}`).join("\n")}`;
        return res.json({ status: "success", message: `Updated ${updatedRows.length} records.`, report });
      }

      res.status(400).json({ status: "error", message: "Unknown action" });
    } catch (e: any) {
      res.status(500).json({ status: "error", message: e.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
