import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import multer, { MulterError } from "multer";
import { Request, Response, NextFunction, RequestHandler } from "express";

export const UPLOAD_ROOT = path.resolve(__dirname, "../../uploads");

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const ALLOWED_MIME_TYPES = Object.keys(MIME_EXTENSIONS);

function ensureDirExists(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

export function createImageUploader(subfolder: string) {
  const destination = path.join(UPLOAD_ROOT, subfolder);
  ensureDirExists(destination);

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destination),
    filename: (_req, file, cb) => {
      const ext = MIME_EXTENSIONS[file.mimetype] ?? "";
      cb(null, `${randomUUID()}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: MAX_FILE_SIZE_BYTES },
    fileFilter: (_req: Request, file, cb) => {
      if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(
          new Error(
            `Unsupported file type: ${file.mimetype}. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}`,
          ),
        );
        return;
      }

      cb(null, true);
    },
  });
}

export function createVideoUploader(subfolder: string) {
  const destination = path.join(UPLOAD_ROOT, subfolder);
  ensureDirExists(destination);

  const VIDEO_MIME_EXTENSIONS: Record<string, string> = {
    "video/mp4": ".mp4",
    "video/webm": ".webm",
  };
  const ALLOWED_VIDEO_MIMES = Object.keys(VIDEO_MIME_EXTENSIONS);
  const MAX_VIDEO_SIZE_BYTES = 30 * 1024 * 1024; // 30 MB

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destination),
    filename: (_req, file, cb) => {
      const ext =
        VIDEO_MIME_EXTENSIONS[file.mimetype] ||
        (path.extname(file.originalname || "").toLowerCase() === ".webm" ? ".webm" : ".mp4");
      cb(null, `${randomUUID()}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: MAX_VIDEO_SIZE_BYTES },
    fileFilter: (_req: Request, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      if (!ALLOWED_VIDEO_MIMES.includes(file.mimetype) && ![".mp4", ".webm"].includes(ext)) {
        cb(new Error("Unsupported video format. Please upload an MP4 or WebM file (max 30 MB)."));
        return;
      }
      cb(null, true);
    },
  });
}

export function handleUploadErrors(
  uploadMiddleware: RequestHandler,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    uploadMiddleware(req, res, (err: unknown) => {
      if (!err) {
        return next();
      }

      if (err instanceof MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ message: "File exceeds the maximum allowed size limit (30 MB for videos, 5 MB for images)." });
        }
        return res
          .status(400)
          .json({ message: `Upload error: ${err.message}` });
      }

      if (err instanceof Error) {
        return res.status(400).json({ message: err.message });
      }

      return res.status(400).json({ message: "Upload failed" });
    });
  };
}
