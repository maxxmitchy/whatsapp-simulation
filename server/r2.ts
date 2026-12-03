import { createHash, createHmac } from 'node:crypto';

function config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET_NAME;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secretKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint = process.env.R2_S3_ENDPOINT || (accountId ? 'https://' + accountId + '.r2.cloudflarestorage.com' : '');
  if (!accountId || !bucket || !accessKey || !secretKey || !endpoint) throw new Error('R2_NOT_CONFIGURED');
  const normalizedEndpoint = endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint;
  return { bucket, accessKey, secretKey, endpoint: normalizedEndpoint, host: new URL(normalizedEndpoint).host };
}

function encode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character => '%' + character.charCodeAt(0).toString(16).toUpperCase());
}

function objectPath(bucket: string, key: string) {
  return '/' + encode(bucket) + '/' + key.split('/').map(encode).join('/');
}

function hash(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function hmac(key: Buffer | string, value: string) {
  return createHmac('sha256', key).update(value).digest();
}

function signingKey(secret: string, date: string) {
  const dateKey = hmac('AWS4' + secret, date);
  const regionKey = hmac(dateKey, 'auto');
  const serviceKey = hmac(regionKey, 's3');
  return hmac(serviceKey, 'aws4_request');
}

export function createR2PresignedUrl(method: 'GET' | 'PUT', key: string, expiresSeconds = 600) {
  const settings = config();
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const shortDate = amzDate.slice(0, 8);
  const scope = shortDate + '/auto/s3/aws4_request';
  const uri = objectPath(settings.bucket, key);
  const parameters: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': settings.accessKey + '/' + scope,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresSeconds),
    'X-Amz-SignedHeaders': 'host',
  };
  const query = Object.entries(parameters)
    .map(([name, value]) => [encode(name), encode(value)] as const)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, value]) => name + '=' + value)
    .join('&');
  const canonicalRequest = method + '\n' + uri + '\n' + query + '\nhost:' + settings.host + '\n\nhost\nUNSIGNED-PAYLOAD';
  const stringToSign = 'AWS4-HMAC-SHA256\n' + amzDate + '\n' + scope + '\n' + hash(canonicalRequest);
  const signature = createHmac('sha256', signingKey(settings.secretKey, shortDate)).update(stringToSign).digest('hex');
  return settings.endpoint + uri + '?' + query + '&X-Amz-Signature=' + signature;
}

async function signedR2Request(method: 'HEAD' | 'DELETE', key: string) {
  const settings = config();
  const amzDate = new Date().toISOString().replace(/[:-]|\\.\\d{3}/g, '');
  const shortDate = amzDate.slice(0, 8);
  const scope = shortDate + '/auto/s3/aws4_request';
  const uri = objectPath(settings.bucket, key);
  const payloadHash = 'UNSIGNED-PAYLOAD';
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalHeaders = 'host:' + settings.host + '\\nx-amz-content-sha256:' + payloadHash + '\\nx-amz-date:' + amzDate + '\\n';
  const canonicalRequest = method + '\\n' + uri + '\\n\\n' + canonicalHeaders + signedHeaders + '\\n' + payloadHash;
  const stringToSign = 'AWS4-HMAC-SHA256\\n' + amzDate + '\\n' + scope + '\\n' + hash(canonicalRequest);
  const signature = createHmac('sha256', signingKey(settings.secretKey, shortDate)).update(stringToSign).digest('hex');
  const authorization = 'AWS4-HMAC-SHA256 Credential=' + settings.accessKey + '/' + scope + ', SignedHeaders=' + signedHeaders + ', Signature=' + signature;
  return fetch(settings.endpoint + uri, {
    method,
    headers: {
      Authorization: authorization,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    },
  });
}

export async function inspectR2Object(key: string) {
  return signedR2Request('HEAD', key);
}

export async function deleteR2Object(key: string) {
  return signedR2Request('DELETE', key);
}
