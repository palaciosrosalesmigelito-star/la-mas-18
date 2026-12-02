require("dotenv").config();
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const ROOT = __dirname;
const dataDir = process.env.DATA_DIR || path.join(ROOT, "data");
const uploadDir = path.join(dataDir, "uploads");
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "gallery.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 email TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL,
 display_name TEXT NOT NULL,
 is_adult INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS photos (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 title TEXT NOT NULL,
 category TEXT NOT NULL,
 filename TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
`);
const photoCols = db.prepare("PRAGMA table_info(photos)").all().map(c => c.name);
if (!photoCols.includes("mime_type")) db.exec("ALTER TABLE photos ADD COLUMN mime_type TEXT NOT NULL DEFAULT 'image/jpeg'");
if (!photoCols.includes("original_name")) db.exec("ALTER TABLE photos ADD COLUMN original_name TEXT NOT NULL DEFAULT 'archivo'");
if (!photoCols.includes("file_type")) db.exec("ALTER TABLE photos ADD COLUMN file_type TEXT NOT NULL DEFAULT 'image'");

app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "30kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
 secret: process.env.SESSION_SECRET || "CAMBIA-ESTA-CLAVE-ANTES-DE-PUBLICAR",
 resave: false,
 saveUninitialized: false,
 cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(ROOT, "public"), { etag: true, maxAge: 0 }));

const storage = multer.diskStorage({
 destination: (_req, _file, cb) => cb(null, uploadDir),
 filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase())
});
const ALLOWED_FILES = {
 ".jpg": ["image/jpeg","image"], ".jpeg": ["image/jpeg","image"], ".png": ["image/png","image"],
 ".webp": ["image/webp","image"], ".gif": ["image/gif","image"],
 ".mp4": ["video/mp4","video"], ".webm": ["video/webm","video"], ".mov": ["video/quicktime","video"],
 ".mp3": ["audio/mpeg","audio"], ".wav": ["audio/wav","audio"], ".ogg": ["audio/ogg","audio"],
 ".pdf": ["application/pdf","document"], ".doc": ["application/msword","document"],
 ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document","document"],
 ".txt": ["text/plain","document"], ".zip": ["application/zip","archive"]
};
const uploader = multer({
 storage,
 limits: { fileSize: 25 * 1024 * 1024, files: 1 },
 fileFilter: (_req, file, cb) => {
   const ext = path.extname(file.originalname).toLowerCase();
   const rule = ALLOWED_FILES[ext];
   const aliases = { ".wav": ["audio/x-wav"], ".zip": ["application/x-zip-compressed"] };
   const ok = !!rule && (file.mimetype === rule[0] || (aliases[ext] || []).includes(file.mimetype));
   cb(ok ? null : new Error("Formato no permitido. Revisa los tipos de archivo admitidos."), ok);
 }
});

function auth(req, res, next) {
 if (!req.session.user) return res.status(401).json({ error: "Inicia sesión para continuar." });
 next();
}
function admin(req, res, next) {
 if (!req.session.user || !ADMIN_EMAIL || req.session.user.email !== ADMIN_EMAIL)
   return res.status(403).json({ error: "Acceso exclusivo de administración." });
 next();
}
function safeUser(user) {
 return { id: user.id, email: user.email, displayName: user.display_name, isAdmin: !!ADMIN_EMAIL && user.email === ADMIN_EMAIL };
}
const emailIsValid = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/me", (req, res) => res.json({ user: req.session.user || null }));
app.post("/api/register", async (req, res) => {
 const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
 const password = typeof req.body?.password === "string" ? req.body.password : "";
 const displayName = typeof req.body?.displayName === "string" ? req.body.displayName.trim() : "";
 const confirmAdult = req.body?.confirmAdult === true || req.body?.confirmAdult === "true" || req.body?.confirmAdult === "on";
 if (!email || !emailIsValid(email) || password.length === 0 || !displayName || !confirmAdult) {
   return res.status(400).json({ error: "Completa el nombre y correo, ingresa una contraseña y confirma que tienes 18 años o más." });
 }
 try {
   const hash = await bcrypt.hash(password, 12);
   const info = db.prepare("INSERT INTO users (email,password_hash,display_name,is_adult) VALUES (?,?,?,1)")
     .run(email, hash, displayName.slice(0,40));
   const user = db.prepare("SELECT * FROM users WHERE id=?").get(info.lastInsertRowid);
   req.session.user = safeUser(user);
   req.session.save(err => {
     if (err) return res.status(500).json({ error: "La cuenta se creó, pero no se pudo iniciar la sesión. Intenta ingresar." });
     res.status(201).json({ user: req.session.user });
   });
 } catch (err) {
   if (String(err.message).includes("UNIQUE")) return res.status(409).json({ error: "Ese correo ya está registrado." });
   res.status(500).json({ error: "No se pudo crear la cuenta. Inténtalo nuevamente." });
 }
});
app.post("/api/login", async (req, res) => {
 const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
 const password = typeof req.body?.password === "string" ? req.body.password : "";
 const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);
 if (!user || !(await bcrypt.compare(password, user.password_hash)))
   return res.status(401).json({ error: "Correo o contraseña incorrectos." });
 if (!user.is_adult) return res.status(403).json({ error: "La cuenta no cumple el requisito de edad." });
 req.session.user = safeUser(user);
 req.session.save(err => err ? res.status(500).json({ error: "No se pudo iniciar la sesión." }) : res.json({ user: req.session.user }));
});
app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));

app.get("/api/photos", (_req, res) => {
 const rows = db.prepare(`SELECT photos.id, photos.title, photos.category, photos.mime_type, photos.original_name, photos.file_type, photos.created_at,
 users.display_name AS creator
 FROM photos JOIN users ON users.id=photos.user_id
 WHERE photos.status='approved' ORDER BY photos.created_at DESC`).all();
 res.json(rows.map(p => ({ ...p, url: "/api/files/" + p.id + "/view", downloadUrl: "/api/files/" + p.id + "/download" })));
});
app.post("/api/photos", auth, uploader.single("photo"), (req, res) => {
 if (!req.file) return res.status(400).json({ error: "Selecciona un archivo." });
 const title = String(req.body.title || "").trim().slice(0,80);
 const category = String(req.body.category || "General").trim().slice(0,30);
 if (!title) { fs.unlinkSync(req.file.path); return res.status(400).json({ error: "Escribe un título." }); }
 const ext = path.extname(req.file.originalname).toLowerCase();
 const rule = ALLOWED_FILES[ext];
 const originalName = path.basename(req.file.originalname).replace(/[\r\n"]/g, "_").slice(0,180);
 db.prepare("INSERT INTO photos (user_id,title,category,filename,status,mime_type,original_name,file_type) VALUES (?,?,?,?, 'pending',?,?,?)")
   .run(req.session.user.id, title, category, req.file.filename, rule[0], originalName, rule[1]);
 res.status(201).json({ message: "Archivo recibido. Quedó pendiente de revisión antes de publicarse." });
});
function serveFile(req, res, next, pending) {
 const statusClause = pending ? " AND status='pending'" : " AND status='approved'";
 const item = db.prepare("SELECT * FROM photos WHERE id=?" + statusClause).get(req.params.id);
 if (!item) return res.status(404).json({ error: "Archivo no encontrado." });
 const diskPath = path.join(uploadDir, path.basename(item.filename));
 if (!fs.existsSync(diskPath)) return res.status(404).json({ error: "El archivo no está disponible." });
 res.setHeader("X-Content-Type-Options", "nosniff");
 res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
 res.setHeader("Cache-Control", "private, no-store");
 if (req.params.mode === "download") return res.download(diskPath, item.original_name || "archivo", err => { if (err && !res.headersSent) next(err); });
 const previewTypes = ["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime","audio/mpeg","audio/wav","audio/ogg"];
 if (!previewTypes.includes(item.mime_type)) return res.status(415).json({ error: "Este formato se ofrece como descarga." });
 res.type(item.mime_type).sendFile(diskPath);
}
app.get("/api/files/:id/view", (req,res,next) => serveFile(req,res,next,false));
app.get("/api/files/:id/download", (req,res,next) => serveFile(req,res,next,false));
app.get("/api/admin/files/:id/view", admin, (req,res,next) => serveFile(req,res,next,true));
app.get("/api/admin/files/:id/download", admin, (req,res,next) => serveFile(req,res,next,true));
app.get("/api/admin/pending", admin, (req, res) => {
 const rows = db.prepare(`SELECT photos.id, photos.title, photos.category, photos.mime_type, photos.original_name, photos.file_type, users.email
 FROM photos JOIN users ON users.id=photos.user_id WHERE photos.status='pending' ORDER BY photos.created_at`).all();
 res.json(rows.map(p => ({ ...p, url: "/api/admin/files/" + p.id + "/view", downloadUrl: "/api/admin/files/" + p.id + "/download" })));
});
app.post("/api/admin/photos/:id/:decision", admin, (req, res) => {
 const decision = req.params.decision;
 if (!["approve", "reject"].includes(decision)) return res.status(400).json({ error: "Acción no válida." });
 const photo = db.prepare("SELECT * FROM photos WHERE id=? AND status='pending'").get(req.params.id);
 if (!photo) return res.status(404).json({ error: "Archivo no encontrado." });
 if (decision === "approve") db.prepare("UPDATE photos SET status='approved' WHERE id=?").run(photo.id);
 else {
   db.prepare("DELETE FROM photos WHERE id=?").run(photo.id);
   const file = path.join(uploadDir, photo.filename);
   if (fs.existsSync(file)) fs.unlinkSync(file);
 }
 res.json({ ok: true });
});
app.use((err, _req, res, _next) => {
 if (err instanceof multer.MulterError) return res.status(400).json({ error: "Archivo demasiado grande o inválido (máximo 25 MB)." });
 res.status(400).json({ error: err.message || "Ocurrió un error." });
});
app.listen(PORT, () => console.log(`Galería disponible en el puerto ${PORT}`));
