import { supabase } from './supabase';

export type PartnerRole = 'dasher' | 'merchant';
export type IdentityDocumentSide = 'front' | 'back';

const BUCKET = 'identity-documents';
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function resolveImageMimeType(uri: string, supplied?: string | null): string {
  if (supplied && ALLOWED_MIME_TYPES.includes(supplied.toLowerCase())) return supplied.toLowerCase();
  const extension = uri.split('?')[0].split('.').pop()?.toLowerCase() || '';
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  return 'image/jpeg';
}

export async function uploadPartnerIdentityImage(
  userId: string,
  role: PartnerRole,
  side: IdentityDocumentSide,
  uri: string,
  suppliedMimeType?: string | null,
): Promise<string> {
  const contentType = resolveImageMimeType(uri, suppliedMimeType);
  const response = await fetch(uri);
  if (!response.ok) throw new Error('Could not read the selected image.');
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength) throw new Error('The selected image is empty.');
  if (bytes.byteLength > 8 * 1024 * 1024) throw new Error('Each identity image must be smaller than 8 MB.');

  const extension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
  const path = userId + '/' + role + '/' + side + '-' + Date.now() + '.' + extension;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
    contentType,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw error;
  return path;
}
