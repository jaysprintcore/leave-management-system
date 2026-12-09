import { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { extname } from 'path';

import { env } from '../../../common/config/env-config';
import { HttpError } from '../../../common/utils/http-error';

const fileTypes: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Math.floor(env.PROFILE_PICTURE_MAX_MB * 1024 * 1024),
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const extension = extname(file.originalname).toLowerCase();
    if (!fileTypes[extension] || fileTypes[extension] !== file.mimetype) {
      callback(new HttpError(415, 'Only JPG, JPEG, and PNG profile pictures are allowed'));
      return;
    }
    callback(null, true);
  },
});

function matchesDeclaredImageType(file: Express.Multer.File): boolean {
  const signature = file.buffer;
  if (file.mimetype === 'image/jpeg') {
    return (
      signature.length >= 3 &&
      signature[0] === 0xff &&
      signature[1] === 0xd8 &&
      signature[2] === 0xff
    );
  }

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return file.mimetype === 'image/png' && signature.subarray(0, 8).equals(pngSignature);
}

export function parseProfilePicture(req: Request, _res: Response, next: NextFunction): void {
  upload.single('picture')(req, _res, error => {
    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      next(
        new HttpError(
          status,
          error.code === 'LIMIT_FILE_SIZE'
            ? `Profile picture must be no larger than ${env.PROFILE_PICTURE_MAX_MB} MB`
            : 'Upload exactly one file using the picture field',
        ),
      );
      return;
    }
    if (error) {
      next(error);
      return;
    }
    if (!req.file) {
      next(new HttpError(400, 'A profile picture file is required'));
      return;
    }
    if (!matchesDeclaredImageType(req.file)) {
      next(new HttpError(415, 'The uploaded file content is not a valid JPG or PNG image'));
      return;
    }

    next();
  });
}
