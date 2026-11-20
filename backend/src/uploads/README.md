# Uploads module (GEN-08) - Person 3

Shared image upload service. Files are saved in `backend/uploads/` with a random name
and served by `main.ts` at `http://localhost:3000/uploads/<file>`.

## Rules (Excel GEN-08)
- JPG or PNG only (webp is NOT allowed by the Excel sheet). Anything else -> 400.
- Max 5 MB per file. Bigger -> 413 Payload Too Large.
- The first bytes of the file are checked too, so a renamed non-image is rejected (400).
- Max images per post/activity/hotel (5) and per airline (1 logo) is checked by the module that owns them.

## How to use it in your module
1. Add `UploadsModule` to your module's `imports`.
2. Inject `UploadsService` in your service.
3. In your controller:

```ts
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { imageUploadOptions } from '../uploads/upload-options';

@Post(':id/images')
@UseInterceptors(FileInterceptor('image', imageUploadOptions))
@ApiConsumes('multipart/form-data')
@ApiBody({
  schema: {
    type: 'object',
    properties: { image: { type: 'string', format: 'binary' } },
    required: ['image'],
  },
})
addImage(@UploadedFile() file: Express.Multer.File) {
  return this.uploadsService.saveImage(file); // -> { id, url }
}
```

- `saveImage(file)` returns `{ id, url }`. Store both on your document.
- `deleteImage(id)` removes the file (ids that are not our generated names are refused).

## Design decisions
- Random UUID file names: nobody can overwrite or guess another file.
- "Magic number" check: the browser-sent type can be faked, the file content cannot.
- `deleteImage` only accepts our own generated names, so `../` path tricks are impossible.

## Tests
`npm test -- uploads` (filter, 5 MB limit, fake image, path traversal).
