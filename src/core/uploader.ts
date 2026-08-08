import { createReadStream } from 'node:fs';
import chromeWebstoreUpload from 'chrome-webstore-upload';
import type { CwsConfig, PublishType } from '../types.js';
import { requireCredentials } from './config.js';
import { pathExists } from '../utils/fs.js';
import { withRetry } from '../utils/retry.js';
import { writeAudit } from './audit.js';

export type StoreClient = ReturnType<typeof chromeWebstoreUpload>;

export function createStoreClient(config: CwsConfig): StoreClient {
  const creds = requireCredentials(config);
  return chromeWebstoreUpload({
    extensionId: creds.extensionId,
    publisherId: creds.publisherId,
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    refreshToken: creds.refreshToken,
  });
}

export async function uploadExtension(
  config: CwsConfig,
  zipPath: string,
  token?: string,
): Promise<unknown> {
  if (!(await pathExists(zipPath))) {
    throw new Error(`Zip file not found: ${zipPath}`);
  }

  try {
    const result = await withRetry(
      async () => {
        const store = createStoreClient(config);
        const stream = createReadStream(zipPath);
        return store.uploadExisting(stream, token);
      },
      { label: 'Chrome upload', retries: 3 },
    );
    await writeAudit({
      action: 'chrome.upload',
      ok: true,
      detail: { zipPath, extensionId: config.extensionId },
    });
    return result;
  } catch (err) {
    await writeAudit({
      action: 'chrome.upload',
      ok: false,
      detail: {
        zipPath,
        error: err instanceof Error ? err.message : String(err),
      },
    });
    throw err;
  }
}

export async function publishExtension(
  config: CwsConfig,
  publishType: PublishType = 'DEFAULT_PUBLISH',
  token?: string,
  deployPercentage?: number,
): Promise<unknown> {
  try {
    const result = await withRetry(
      async () => {
        const store = createStoreClient(config);
        return store.publish(publishType, token, deployPercentage);
      },
      { label: 'Chrome publish', retries: 3 },
    );
    await writeAudit({
      action: 'chrome.publish',
      ok: true,
      detail: { publishType, extensionId: config.extensionId, deployPercentage },
    });
    return result;
  } catch (err) {
    await writeAudit({
      action: 'chrome.publish',
      ok: false,
      detail: {
        publishType,
        error: err instanceof Error ? err.message : String(err),
      },
    });
    throw err;
  }
}

export async function fetchStoreToken(config: CwsConfig): Promise<string> {
  return withRetry(
    async () => {
      const store = createStoreClient(config);
      return store.fetchToken();
    },
    { label: 'Chrome auth', retries: 2 },
  );
}

export async function getExtensionStatus(
  config: CwsConfig,
  token?: string,
): Promise<unknown> {
  return withRetry(
    async () => {
      const store = createStoreClient(config);
      return store.get(token);
    },
    { label: 'Chrome status', retries: 2 },
  );
}
