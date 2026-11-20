import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { join } from 'path';

// GEN-08 (Excel): JPG or PNG only, up to 5 MB each
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Allowed types and the file extension we save them with
export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

// Same folder that main.ts serves at /uploads/<file>
export const UPLOADS_DIR = join(process.cwd(), 'uploads');

// Multer calls this BEFORE saving: reject anything that is not JPG/PNG (400)
export function imageFileFilter(
  _req: unknown,
  file: { mimetype: string },
  callback: (error: Error | null, acceptFile: boolean) => void,
) {
  if (!ALLOWED_IMAGE_TYPES[file.mimetype]) {
    return callback(new BadRequestException('Only JPG and PNG images are allowed (GEN-08)'), false);
  }
  callback(null, true);
}

// Usage in a controller: @UseInterceptors(FileInterceptor('image', imageUploadOptions))
export const imageUploadOptions = {
  storage: diskStorage({
    destination: UPLOADS_DIR,
    // Random name: users cannot overwrite other files or guess names
    filename: (_req, file, callback) => {
      callback(null, `${randomUUID()}${ALLOWED_IMAGE_TYPES[file.mimetype]}`);
    },
  }),
  fileFilter: imageFileFilter,
  // Bigger files are rejected by Multer with 413 Payload Too Large
  limits: { fileSize: MAX_IMAGE_BYTES },
};
