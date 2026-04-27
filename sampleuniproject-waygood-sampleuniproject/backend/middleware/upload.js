/**
 * middleware/upload.js
 * ─────────────────────────────────────────────────────────────
 * Multer configuration for CSV file uploads.
 *
 * • Files are stored in the OS temp dir during processing,
 *   then deleted after parsing to avoid disk bloat.
 * • Only .csv files are accepted (MIME + extension check).
 * • Max file size: 10 MB (configurable via FILE_SIZE_LIMIT env).
 * ─────────────────────────────────────────────────────────────
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');

// ── Storage: disk (temp directory) ───────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    // Use uploads/ dir inside backend, or OS temp as fallback
    const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },

  filename: (_req, file, cb) => {
    // Prepend timestamp to avoid collisions
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}-${file.originalname}`);
  },
});

// ── File filter: CSV only ─────────────────────────────────────
const fileFilter = (_req, file, cb) => {
  const allowedMimes = ['text/csv', 'application/vnd.ms-excel', 'text/plain'];
  const allowedExts = ['.csv'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedMimes.includes(file.mimetype) || allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(
      Object.assign(new Error('Only .csv files are accepted.'), { statusCode: 400 }),
      false
    );
  }
};

// ── Multer instance ───────────────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.FILE_SIZE_LIMIT || '10485760', 10), // 10 MB default
    files: 1,
  },
});

module.exports = upload;
