const text = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.slice(start, end));

export function isValidMediaSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  if (mimeType === 'image/gif') return text(bytes, 0, 6) === 'GIF87a' || text(bytes, 0, 6) === 'GIF89a';
  if (mimeType === 'image/webp') return text(bytes, 0, 4) === 'RIFF' && text(bytes, 8, 12) === 'WEBP';
  if (mimeType === 'audio/webm') return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (mimeType === 'audio/ogg') return text(bytes, 0, 4) === 'OggS';
  if (mimeType === 'audio/wav') return text(bytes, 0, 4) === 'RIFF' && text(bytes, 8, 12) === 'WAVE';
  if (mimeType === 'audio/mpeg') return text(bytes, 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (mimeType === 'audio/mp4' || mimeType === 'video/mp4' || mimeType === 'video/quicktime') return text(bytes, 4, 8) === 'ftyp';
  if (mimeType === 'audio/aac') return (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) || text(bytes, 4, 8) === 'ftyp';
  if (mimeType === 'video/webm') return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  if (mimeType === 'video/ogg') return text(bytes, 0, 4) === 'OggS';
  if (mimeType === 'application/pdf') return text(bytes, 0, 5) === '%PDF-';
  return false;
}
