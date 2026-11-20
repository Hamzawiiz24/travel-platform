import { BadRequestException } from '@nestjs/common';
import { existsSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { imageFileFilter, imageUploadOptions } from './upload-options';
import { UploadsService } from './uploads.service';

describe('Uploads (GEN-08)', () => {
  const service = new UploadsService();
  const dir = mkdtempSync(join(tmpdir(), 'uploads-test-'));

  it('rejects a file that is not JPG or PNG (400)', () => {
    const callback = jest.fn();
    imageFileFilter({}, { mimetype: 'application/pdf' }, callback);
    expect(callback.mock.calls[0][0]).toBeInstanceOf(BadRequestException);
    expect(callback.mock.calls[0][1]).toBe(false);
  });

  it('rejects webp because the Excel sheet allows only JPG and PNG', () => {
    const callback = jest.fn();
    imageFileFilter({}, { mimetype: 'image/webp' }, callback);
    expect(callback.mock.calls[0][1]).toBe(false);
  });

  it('accepts JPG and PNG', () => {
    for (const mimetype of ['image/jpeg', 'image/png']) {
      const callback = jest.fn();
      imageFileFilter({}, { mimetype }, callback);
      expect(callback).toHaveBeenCalledWith(null, true);
    }
  });

  it('limits each file to 5 MB', () => {
    expect(imageUploadOptions.limits.fileSize).toBe(5 * 1024 * 1024);
  });

  it('rejects a fake image (text renamed to .png) and deletes it', async () => {
    const path = join(dir, 'fake.png');
    writeFileSync(path, 'hello, I am not an image');
    await expect(service.saveImage({ path, filename: 'fake.png' } as any)).rejects.toThrow(BadRequestException);
    expect(existsSync(path)).toBe(false);
  });

  it('accepts a real PNG and returns its public URL', async () => {
    const path = join(dir, 'real.png');
    writeFileSync(path, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    await expect(service.saveImage({ path, filename: 'real.png' } as any)).resolves.toEqual({
      id: 'real.png',
      url: '/uploads/real.png',
    });
  });

  it('refuses ids that try to leave the uploads folder', async () => {
    await expect(service.deleteImage('../.env')).rejects.toThrow(BadRequestException);
  });
});
