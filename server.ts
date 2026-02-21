import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("transport.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS routes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE
  );

  CREATE TABLE IF NOT EXISTS buses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bus_id TEXT,
    route_name TEXT,
    UNIQUE(bus_id, route_name)
  );

  CREATE TABLE IF NOT EXISTS stops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stop_id TEXT,
    route_name TEXT,
    is_kudai BOOLEAN,
    UNIQUE(stop_id, route_name)
  );

  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    route_name TEXT,
    bus_id TEXT,
    stop_id TEXT,
    status TEXT,
    user TEXT,
    log TEXT
  );

  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bus_id TEXT,
    start_stop TEXT,
    start_time DATETIME,
    end_stop TEXT,
    end_time DATETIME,
    duration REAL,
    route_name TEXT
  );
`);

// Seed initial data if empty
const routeCount = db.prepare("SELECT COUNT(*) as count FROM routes").get() as { count: number };
if (routeCount.count === 0) {
  const insertRoute = db.prepare("INSERT INTO routes (name) VALUES (?)");
  const insertBus = db.prepare("INSERT INTO buses (bus_id, route_name) VALUES (?, ?)");
  const insertStop = db.prepare("INSERT INTO stops (stop_id, route_name, is_kudai) VALUES (?, ?, ?)");

  const routes = ["Route A", "Route B", "Route C"];
  routes.forEach(r => insertRoute.run(r));

  // Sample Buses
  insertBus.run("BUS-101", "Route A");
  insertBus.run("BUS-102", "Route A");
  insertBus.run("BUS-201", "Route B");
  insertBus.run("BUS-301", "Route C");

  // Sample Stops
  insertStop.run("Stop 1", "Route A", 0);
  insertStop.run("Stop 2", "Route A", 0);
  insertStop.run("KUDAI-A", "Route A", 1);
  
  insertStop.run("Stop 3", "Route B", 0);
  insertStop.run("KUDAI-B", "Route B", 1);
}

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // API Routes
  app.get("/api/config", (req, res) => {
    const routes = db.prepare("SELECT name FROM routes").all();
    const buses = db.prepare("SELECT bus_id, route_name FROM buses").all();
    const stops = db.prepare("SELECT stop_id, route_name, is_kudai FROM stops").all();
    res.json({ routes, buses, stops });
  });

  app.get("/api/entries", (req, res) => {
    const entries = db.prepare("SELECT * FROM entries ORDER BY timestamp DESC LIMIT 100").all();
    res.json(entries);
  });

  app.post("/api/entries", (req, res) => {
    const { route_name, bus_id, stop_id, status, user } = req.body;
    const info = db.prepare(`
      INSERT INTO entries (route_name, bus_id, stop_id, status, user)
      VALUES (?, ?, ?, ?, ?)
    `).run(route_name, bus_id, stop_id, status, user || "Web User");
    res.json({ id: info.lastInsertRowid });
  });

  app.post("/api/generate-trips", (req, res) => {
    // Logic from GAS generateTrips
    const entries = db.prepare("SELECT * FROM entries ORDER BY bus_id, timestamp ASC").all() as any[];
    const stops = db.prepare("SELECT * FROM stops").all() as any[];
    
    const kudaiStops: Record<string, string[]> = {};
    stops.forEach(s => {
      if (s.is_kudai) {
        if (!kudaiStops[s.route_name]) kudaiStops[s.route_name] = [];
        kudaiStops[s.route_name].push(s.stop_id);
      }
    });

    db.prepare("DELETE FROM trips").run();
    const insertTrip = db.prepare(`
      INSERT INTO trips (bus_id, start_stop, start_time, end_stop, end_time, duration, route_name)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    let currentBus: string | null = null;
    let tripStart: { stop: string, time: number } | null = null;
    let busRoute: string | null = null;

    entries.forEach(entry => {
      const bus = entry.bus_id;
      const ts = new Date(entry.timestamp).getTime();
      const stop = entry.stop_id;
      const status = entry.status;
      const route = entry.route_name;

      if (bus !== currentBus) {
        currentBus = bus;
        busRoute = route;
        tripStart = null;
      }

      const kudaiForRoute = kudaiStops[busRoute || ""] || [];

      if (!kudaiForRoute.includes(stop)) {
        tripStart = { stop, time: ts };
      } else {
        if (status === "Arrival" && tripStart) {
          const duration = Math.round((ts - tripStart.time) / 60000 * 10) / 10;
          insertTrip.run(
            bus,
            tripStart.stop,
            new Date(tripStart.time).toISOString(),
            stop,
            new Date(ts).toISOString(),
            duration,
            busRoute
          );
          tripStart = null;
        }
      }
    });

    res.json({ success: true });
  });

  app.get("/api/dashboard", (req, res) => {
    const totalTrips = db.prepare("SELECT COUNT(*) as count FROM trips").get() as any;
    const tripsToday = db.prepare("SELECT COUNT(*) as count FROM trips WHERE date(start_time) = date('now')").get() as any;
    const avgDuration = db.prepare("SELECT AVG(duration) as avg FROM trips").get() as any;
    const activeBuses = db.prepare("SELECT COUNT(DISTINCT bus_id) as count FROM entries WHERE date(timestamp) = date('now')").get() as any;
    const activeRoutes = db.prepare("SELECT COUNT(DISTINCT route_name) as count FROM entries WHERE date(timestamp) = date('now')").get() as any;

    const busSummary = db.prepare(`
      SELECT 
        bus_id, 
        route_name, 
        COUNT(*) as total_trips, 
        AVG(duration) as avg_dur,
        MIN(duration) as min_dur,
        MAX(duration) as max_dur,
        MAX(start_time) as last_depart,
        MAX(end_time) as last_arrive
      FROM trips
      GROUP BY bus_id
    `).all();

    const routeSummary = db.prepare(`
      SELECT 
        route_name, 
        COUNT(DISTINCT bus_id) as buses, 
        COUNT(*) as total_trips, 
        AVG(duration) as avg_dur,
        MIN(duration) as min_dur,
        MAX(duration) as max_dur
      FROM trips
      GROUP BY route_name
    `).all();

    res.json({
      kpis: {
        totalTrips: totalTrips.count,
        tripsToday: tripsToday.count,
        avgDuration: Math.round(avgDuration.avg * 10) / 10 || 0,
        activeBuses: activeBuses.count,
        activeRoutes: activeRoutes.count
      },
      busSummary,
      routeSummary
    });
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
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
