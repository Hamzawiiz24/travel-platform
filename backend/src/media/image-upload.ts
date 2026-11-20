import { BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import { diskStorage } from 'multer';
import { basename, extname, join } from 'path';

// GEN-08: JPG or PNG, max 5 MB, stored on the server and served by URL (main.ts serves /uploads)
export const UPLOADS_DIR = join(process.cwd(), 'uploads');
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'];

export interface ImageRecord {
  url: string;
  filename: string;
}

function newFileName(extension: string): string {
  return `${Date.now()}-${randomBytes(8).toString('hex')}${extension}`;
}

// Usage: @UseInterceptors(FileInterceptor('file', imageUploadOptions))
export const imageUploadOptions = {
  storage: diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, callback) => callback(null, newFileName(extname(file.originalname).toLowerCase())),
  }),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 }, // too big -> 413 Payload Too Large
  fileFilter: (
    _req: unknown,
    file: { mimetype: string; originalname: string },
    callback: (error: Error | null, accept: boolean) => void,
  ) => {
    const extension = extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype) || !ALLOWED_EXTENSIONS.includes(extension)) {
      return callback(new BadRequestException('Only JPG or PNG images are allowed'), false);
    }
    callback(null, true);
  },
};

/** Checks the saved file really is a JPG/PNG (first bytes) and returns its public URL */
export async function toImageRecord(file: Express.Multer.File | undefined): Promise<ImageRecord> {
  if (!file) throw new BadRequestException('Send an image in the "file" field (JPG or PNG, max 5 MB)');
  const header = Buffer.alloc(8);
  const handle = await fs.open(file.path, 'r');
  try {
    await handle.read(header, 0, 8, 0);
  } finally {
    await handle.close();
  }
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const isPng = header.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!isJpeg && !isPng) {
    await deleteImageFile(file.filename);
    throw new BadRequestException('The file is not a valid JPG or PNG image');
  }
  return { url: `/uploads/${file.filename}`, filename: file.filename };
}

export async function deleteImageFile(filename: string): Promise<void> {
  await fs.unlink(join(UPLOADS_DIR, basename(filename))).catch(() => undefined);
}

/** Used when cloning: the clone gets its OWN copy, so it stays independent */
export async function copyImageFile(filename: string): Promise<ImageRecord | null> {
  const copyName = newFileName(extname(filename).toLowerCase());
  try {
    await fs.copyFile(join(UPLOADS_DIR, basename(filename)), join(UPLOADS_DIR, copyName));
    return { url: `/uploads/${copyName}`, filename: copyName };
  } catch {
    return null;
  }
}
