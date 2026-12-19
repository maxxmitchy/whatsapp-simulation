import { randomUUID } from 'node:crypto';
import { createR2PresignedUrl, uploadR2Object } from './r2';
import { fsSaveServerRecordCAS } from './exportFirestoreStore';

export interface StoredCreativeMedia {
  id: string;
  userId: string;
  objectKey: string;
  mimeType: string;
  byteLength: number;
  sha256: string;
  createdAt: string;
  expiresAt: string;
  provider: string;
  model: string;
  modality: 'image' | 'video' | 'audio';
}

export async function persistCreativeMedia(input: {
  userId: string;
  buffer: Buffer;
  mimeType: string;
  sha256: string;
  provider: string;
  model: string;
  modality: StoredCreativeMedia['modality'];
}): Promise<{ media: StoredCreativeMedia; downloadUrl: string }> {
  if (!input.userId || input.buffer.length === 0 || input.buffer.length > 100 * 1024 * 1024) {
    throw new Error('CREATIVE_MEDIA_SIZE_INVALID');
  }
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString();
  const extension = input.mimeType === 'audio/wav' ? 'wav'
    : input.mimeType === 'image/png' ? 'png'
      : input.mimeType === 'image/jpeg' ? 'jpg'
        : input.mimeType === 'image/webp' ? 'webp'
          : input.mimeType === 'video/webm' ? 'webm' : 'mp4';
  const objectKey = `users/${input.userId}/creative/${id}.${extension}`;
  await uploadR2Object(objectKey, input.buffer, input.mimeType);
  const media: StoredCreativeMedia = {
    id, userId: input.userId, objectKey, mimeType: input.mimeType,
    byteLength: input.buffer.length, sha256: input.sha256, createdAt, expiresAt,
    provider: input.provider, model: input.model, modality: input.modality,
  };
  const saved = await fsSaveServerRecordCAS('serverCreativeMedia', id, media as unknown as Record<string, unknown>, null);
  if (!saved) throw new Error('CREATIVE_MEDIA_METADATA_CONFLICT');
  const downloadUrl = await createR2PresignedUrl('GET', objectKey, 600);
  return { media, downloadUrl };
}
