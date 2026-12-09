import {
  DeleteObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET_NAME;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secretKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint = process.env.R2_S3_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  if (!accountId || !bucket || !accessKey || !secretKey || !endpoint) {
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
): Promise<string> {
  const settings = config();
  const client = createClient(settings);

  try {
    const command = method === 'PUT'
      ? new PutObjectCommand({ Bucket: settings.bucket, Key: key })
      : new GetObjectCommand({ Bucket: settings.bucket, Key: key });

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
