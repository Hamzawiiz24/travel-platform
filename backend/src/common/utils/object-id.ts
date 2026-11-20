import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';

/** Invalid id -> 404 "<what> not found" (instead of a 500 CastError) */
export function parseObjectId(id: string, what = 'Resource'): Types.ObjectId {
  if (typeof id !== 'string' || !/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new NotFoundException(`${what} not found`);
  }
  return new Types.ObjectId(id);
}

/** Makes user text safe to use inside a RegExp (search) */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
