import { BadRequestException, Injectable } from '@nestjs/common';
import { closeSync, openSync, readSync } from 'fs';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { UPLOADS_DIR } from './upload-options';

// An id is exactly the random file name we generated, e.g. "3f2a...-9c1d.jpg".
// Anything else (like "../.env") is refused, so nobody can delete files outside /uploads.
const SAFE_ID = /^[a-f0-9-]{36}\.(jpg|png)$/;

@Injectable()
export class UploadsService {
  // GEN-08: called by controllers after Multer saved the file
  async saveImage(file: Express.Multer.File): Promise<{ id: string; url: string }> {
    if (!file) {
      throw new BadRequestException('No image file was sent (form field name: "image")');
    }
    // The browser-sent type can be faked, so also check the first bytes of the file
    if (!this.looksLikeJpgOrPng(file.path)) {
      await unlink(file.path).catch(() => undefined);
      throw new BadRequestException('The file is not a real JPG or PNG image');
    }
    return { id: file.filename, url: `/uploads/${file.filename}` };
  }

  // Removes the file. Deleting an already-missing file is not an error.
  async deleteImage(id: string): Promise<void> {
    if (!SAFE_ID.test(id)) {
      throw new BadRequestException('Invalid image id');
    }
    await unlink(join(UPLOADS_DIR, id)).catch((err: any) => {
      if (err?.code !== 'ENOENT') throw err;
    });
  }

  // JPG files start with FF D8 FF, PNG files with 89 50 4E 47 ("magic numbers")
  private looksLikeJpgOrPng(path: string): boolean {
    const header = Buffer.alloc(4);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, header, 0, 4, 0);
    } finally {
      closeSync(fd);
    }
    const isJpg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isPng = header.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    return isJpg || isPng;
  }
}
