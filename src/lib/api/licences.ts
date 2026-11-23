import { supabase } from '../supabase';
import { ensureUserId } from './session';

export const LICENCE_MAX_BYTES = 10 * 1024 * 1024;
export const LICENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

export class LicenceUploadError extends Error {
  readonly reason: 'type' | 'size' | 'failed';
  constructor(reason: 'type' | 'size' | 'failed') {
    super(`Licence upload ${reason}`);
    this.reason = reason;
  }
}

/**
 * Uploads a licence photo to the PRIVATE "licences" bucket under the user's own folder
 * ("<uid>/…"), which is the only place storage RLS lets them write.
 * Returns the storage path; nobody gets a public URL (staff use signed URLs).
 * In demo mode (no Supabase) nothing is uploaded and the path is null.
 */
export async function uploadLicence(file: File, side: 'front' | 'back'): Promise<string | null> {
  if (!LICENCE_TYPES.includes(file.type)) throw new LicenceUploadError('type');
  if (file.size > LICENCE_MAX_BYTES) throw new LicenceUploadError('size');
  if (!supabase) return null;

  const userId = await ensureUserId();
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : 'jpg';
  const path = `${userId}/${crypto.randomUUID()}-${side}.${ext || 'jpg'}`;
  const { error } = await supabase.storage.from('licences').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new LicenceUploadError('failed');
  return path;
}
