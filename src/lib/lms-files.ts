import { LMS_BUCKET, supabase } from './supabase';

/**
 * Where learning-module PDFs live.
 *
 * With Supabase configured they go to the private `lms-files` storage bucket
 * (created by the learning-modules migration) and are only ever read back by
 * the server, after the access check in `/api/lms/resources/[id]/file`. The
 * bucket is never public and no signed URL leaves the server.
 *
 * Without Supabase (local development, the test suite) they are kept in
 * memory, like every other record in that mode, and vanish on restart.
 */

/** 15 MB — matches the bucket's own file_size_limit. */
export const MAX_PDF_BYTES = 15 * 1024 * 1024;

const memory = ((globalThis as unknown as { __ghmpLmsFiles?: Map<string, Uint8Array> }).__ghmpLmsFiles ??=
  new Map<string, Uint8Array>());

/** A real PDF starts with `%PDF-`; the browser's claimed type is not trusted. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  const head = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  // Some writers put a few bytes of junk before the header; the spec allows 1 KB.
  const limit = Math.min(bytes.length - head.length, 1024);
  for (let start = 0; start <= limit; start++) {
    if (head.every((b, i) => bytes[start + i] === b)) return true;
  }
  return false;
}

export async function saveLmsFile(path: string, bytes: Uint8Array): Promise<void> {
  if (!supabase) {
    memory.set(path, bytes);
    return;
  }
  const { error } = await supabase.storage
    .from(LMS_BUCKET)
    .upload(path, bytes, { contentType: 'application/pdf', upsert: false });
  if (error) throw new Error(`Supabase storage ${LMS_BUCKET}: ${error.message}`);
}

export async function readLmsFile(path: string): Promise<Uint8Array | null> {
  if (!supabase) return memory.get(path) ?? null;
  const { data, error } = await supabase.storage.from(LMS_BUCKET).download(path);
  if (error || !data) return null;
  return new Uint8Array(await data.arrayBuffer());
}

export async function removeLmsFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  if (!supabase) {
    for (const p of paths) memory.delete(p);
    return;
  }
  const { error } = await supabase.storage.from(LMS_BUCKET).remove(paths);
  // A file left behind is harmless (nothing points at it); don't fail the delete.
  if (error) console.warn(`[lms] could not remove ${paths.length} file(s): ${error.message}`);
}
