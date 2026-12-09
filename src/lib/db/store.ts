import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Database } from "./types";
import { buildSeed, SEED_VERSION } from "./seed";

/**
 * Adaptador de persistencia LOCAL (modo demostración).
 *
 * - Mantiene la base de datos en memoria y la persiste en DATA_DIR/db.json
 *   con escritura atómica (archivo temporal + rename).
 * - Pensado para un único proceso (desarrollo, demo, instancias pequeñas).
 *   En Vercel el sistema de archivos es efímero: para producción se debe usar
 *   Supabase (ver supabase/migrations y README).
 */

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), ".data"));
const DB_FILE = path.join(DATA_DIR, "db.json");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

type GlobalWithDb = typeof globalThis & { __realizeDb?: Database };
const g = globalThis as GlobalWithDb;

function load(): Database {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Database;
      if (parsed.version === SEED_VERSION) return parsed;
      console.warn(`[realize] Versión de datos ${parsed.version} ≠ ${SEED_VERSION}; se regenera la demo.`);
    } catch (err) {
      console.error("[realize] db.json ilegible; se regenera la demo.", err);
    }
  }
  const fresh = buildSeed();
  writeFile(fresh);
  return fresh;
}

function writeFile(data: Database) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, DB_FILE);
}

export function db(): Database {
  if (!g.__realizeDb) g.__realizeDb = load();
  return g.__realizeDb;
}

/**
 * Ejecuta una mutación y persiste. Las operaciones son síncronas dentro de un
 * único proceso, por lo que cada mutación es atómica respecto a las demás.
 */
export async function mutate<T>(fn: (d: Database) => T): Promise<T> {
  const d = db();
  const result = fn(d);
  writeFile(d);
  return result;
}

/** Solo para pruebas. */
export function __resetForTests(data?: Database) {
  g.__realizeDb = data ?? buildSeed();
}
