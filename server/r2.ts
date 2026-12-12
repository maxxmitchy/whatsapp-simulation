import {
  DeleteObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createReadStream, createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

function config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET_NAME;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secretKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint = process.env.R2_S3_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  if (!bucket || !accessKey || !secretKey || !endpoint) {
    throw new Error('R2_NOT_CONFIGURED');
  }

  return {
    bucket,
    endpoint: endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint,
    accessKey,
    secretKey,
  };
}

function createClient(settings: ReturnType<typeof config>) {
  return new S3Client({
    region: 'auto',
    endpoint: settings.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: settings.accessKey,
      secretAccessKey: settings.secretKey,
    },
  });
}

export async function createR2PresignedUrl(
  method: 'GET' | 'PUT',
  key: string,
  expiresSeconds = 600,
  options?: { downloadFilename?: string },
): Promise<string> {
  const settings = config();
  const client = createClient(settings);

  try {
    const safeDownloadName = options?.downloadFilename
      ? options.downloadFilename.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 80)
      : null;

    const command = method === 'PUT'
      ? new PutObjectCommand({ Bucket: settings.bucket, Key: key })
      : new GetObjectCommand({
          Bucket: settings.bucket,
          Key: key,
          ...(safeDownloadName
            ? { ResponseContentDisposition: `attachment; filename="${safeDownloadName}"` }
            : {}),
        });

    return await getSignedUrl(client, command, {
      expiresIn: expiresSeconds,
    });
  } finally {
    client.destroy();
  }
}

export async function uploadR2Object(key: string, body: Uint8Array, contentType: string): Promise<void> {
  const settings = config();
  const client = createClient(settings);

  try {
    await client.send(new PutObjectCommand({
      Bucket: settings.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'private, max-age=3600',
    }));
  } finally {
    client.destroy();
  }
}

/**
 * Streams a file from disk directly to Cloudflare R2 without buffering the entire file in RAM.
 */
export async function uploadR2File(
  key: string,
  filePath: string,
  contentType: string,
): Promise<void> {
  const settings = config();
  const client = createClient(settings);
  const fileStat = await stat(filePath);

  try {
    await client.send(new PutObjectCommand({
      Bucket: settings.bucket,
      Key: key,
      Body: createReadStream(filePath),
      ContentLength: fileStat.size,
      ContentType: contentType,
      CacheControl: 'private, max-age=3600',
    }));
  } finally {
    client.destroy();
  }
}

/**
 * Streams an R2 object directly to a local file on disk with a strict byte ceiling.
 */
export async function downloadR2ObjectToFile(
  key: string,
  destPath: string,
  maxBytes = 50 * 1024 * 1024,
): Promise<boolean> {
  const settings = config();
  const client = createClient(settings);

  try {
    const result = await client.send(new GetObjectCommand({
      Bucket: settings.bucket,
      Key: key,
    }));
    if (!result.Body) return false;
    if (result.ContentLength && result.ContentLength > maxBytes) {
      return false;
    }
    const readable = result.Body instanceof Readable
      ? result.Body
      : Readable.from(result.Body as unknown as AsyncIterable<Uint8Array>);
    await pipeline(readable, createWriteStream(destPath));
    return true;
  } catch {
    return false;
  } finally {
    client.destroy();
  }
}

export async function inspectR2Object(key: string): Promise<Response> {
  const settings = config();
  const client = createClient(settings);

  try {
    const result = await client.send(new HeadObjectCommand({
      Bucket: settings.bucket,
      Key: key,
    }));

    const headers = new Headers();

    if (result.ContentLength !== undefined) {
      headers.set('content-length', String(result.ContentLength));
    }

    if (result.ContentType) {
      headers.set('content-type', result.ContentType);
    }

    if (result.ETag) {
      headers.set('etag', result.ETag);
    }

    return new Response(null, { status: 200, headers });
  } catch (error) {
    const failure = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };

    if (
      failure.name === 'NotFound' ||
      failure.name === 'NoSuchKey' ||
      failure.$metadata?.httpStatusCode === 404
    ) {
      return new Response(null, { status: 404 });
    }

    throw error;
  } finally {
    client.destroy();
  }
}

export async function deleteR2Object(key: string): Promise<Response> {
  const settings = config();
  const client = createClient(settings);

  try {
    await client.send(new DeleteObjectCommand({
      Bucket: settings.bucket,
      Key: key,
    }));

    // S3-compatible DELETE is idempotent: absent objects also return success.
    return new Response(null, { status: 204 });
  } finally {
    client.destroy();
  }
}
