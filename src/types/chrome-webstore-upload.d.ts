declare module 'chrome-webstore-upload' {
  export interface ChromeWebstoreUploadOptions {
    extensionId: string;
    publisherId?: string;
    clientId: string;
    clientSecret: string;
    refreshToken: string;
  }

  export interface ChromeWebstoreUploadClient {
    uploadExisting(
      readStream: NodeJS.ReadableStream,
      token?: string,
      maxAwaitInProgressResponseSeconds?: number,
    ): Promise<unknown>;
    publish(
      publishType?: string,
      token?: string,
      deployPercentage?: number,
    ): Promise<unknown>;
    get(token?: string): Promise<unknown>;
    fetchToken(): Promise<string>;
    setDeployPercentage(
      deployPercentage: number,
      token?: string,
    ): Promise<unknown>;
  }

  export default function chromeWebstoreUpload(
    options: ChromeWebstoreUploadOptions,
  ): ChromeWebstoreUploadClient;
}
