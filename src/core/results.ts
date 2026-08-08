import chalk from 'chalk';
import { logger } from '../utils/logger.js';

export interface HumanResult {
  title: string;
  summary: string;
  fields: Array<{ label: string; value: string }>;
  nextSteps: string[];
  warnings: string[];
}

function asRecord(data: unknown): Record<string, unknown> {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return {};
}

function pick(obj: Record<string, unknown>, keys: string[]): Array<{ label: string; value: string }> {
  const fields: Array<{ label: string; value: string }> = [];
  for (const key of keys) {
    const value = obj[key];
    if (value !== undefined && value !== null && value !== '') {
      fields.push({
        label: key,
        value: typeof value === 'string' ? value : JSON.stringify(value),
      });
    }
  }
  return fields;
}

export function humanizeUploadResult(data: unknown): HumanResult {
  const obj = asRecord(data);
  const state = String(
    obj.uploadState ?? obj.state ?? obj.itemStatus ?? 'UNKNOWN',
  ).toUpperCase();

  const warnings: string[] = [];
  const nextSteps: string[] = [];

  let summary = 'Upload finished.';
  if (state.includes('SUCCESS') || state === 'OK' || state === 'DONE') {
    summary = 'Package uploaded successfully to the draft item.';
    nextSteps.push('Run `cws publish` to submit for review');
    nextSteps.push('Or inspect with `cws status`');
  } else if (state.includes('IN_PROGRESS') || state.includes('PENDING')) {
    summary = 'Upload is still processing on the store side.';
    nextSteps.push('Wait a moment, then run `cws status`');
    nextSteps.push('Retry `cws publish` after processing completes');
  } else if (state.includes('FAIL') || state.includes('ERROR')) {
    summary = 'Upload reported a failure state.';
    warnings.push('Check package validation errors in the raw payload');
    nextSteps.push('Run `cws pack` and `cws preflight`');
    nextSteps.push('See `cws reject-help packaging`');
  } else {
    summary = `Upload returned state: ${state}`;
    nextSteps.push('Run `cws status` to confirm draft state');
    nextSteps.push('If draft looks good: `cws publish`');
  }

  if (obj.itemError || obj.error) {
    warnings.push('Store returned item/error details — see raw JSON below');
  }

  return {
    title: 'Upload result',
    summary,
    fields: pick(obj, [
      'id',
      'uploadState',
      'state',
      'itemStatus',
      'crxVersion',
      'version',
    ]),
    nextSteps,
    warnings,
  };
}

export function humanizePublishResult(
  data: unknown,
  publishType = 'DEFAULT_PUBLISH',
): HumanResult {
  const obj = asRecord(data);
  const status = String(
    obj.status ?? obj.publishStatus ?? obj.itemStatus ?? 'SUBMITTED',
  ).toUpperCase();

  const warnings: string[] = [];
  const nextSteps: string[] = [
    'Track progress with `cws status`',
    'If rejected, run `cws reject-help <keyword>`',
  ];

  let summary = `Publish request submitted (${publishType}).`;
  if (status.includes('OK') || status.includes('SUCCESS') || status.includes('PUBLISH')) {
    summary = `Publish accepted by the API (${publishType}). Review may still be pending.`;
  } else if (status.includes('FAIL') || status.includes('REJECT')) {
    summary = 'Publish appears to have failed or been rejected.';
    warnings.push('Open the developer dashboard for exact rejection reasons');
    nextSteps.unshift('Run `cws reject-help` with keywords from the rejection email');
  } else if (status.includes('PENDING') || status.includes('IN_REVIEW') || status.includes('REVIEW')) {
    summary = 'Item is in review (or queued for review).';
  }

  if (publishType === 'TRUSTED_TESTERS') {
    nextSteps.push('Trusted testers can install once processing completes');
  }
  if (publishType === 'STAGED_PUBLISH') {
    nextSteps.push('Increase rollout later with dashboard or API deploy percentage');
  }

  return {
    title: 'Publish result',
    summary,
    fields: [
      { label: 'publishType', value: publishType },
      ...pick(obj, ['status', 'publishStatus', 'itemStatus', 'id', 'version']),
    ],
    nextSteps,
    warnings,
  };
}

export function humanizeStatusResult(store: string, data: unknown): HumanResult {
  const obj = asRecord(data);
  const status = String(
    obj.status ??
      obj.publishStatus ??
      obj.itemStatus ??
      obj.reviewState ??
      obj.uploadState ??
      'UNKNOWN',
  );

  const nextSteps: string[] = [];
  const warnings: string[] = [];
  const upper = status.toUpperCase();

  let summary = `${store} status: ${status}`;
  if (upper.includes('REJECT') || upper.includes('FAIL')) {
    summary = `${store}: rejected or failed — remediation needed.`;
    nextSteps.push('cws reject-help');
    nextSteps.push('Fix package/listing, then cws pack && cws upload && cws publish');
  } else if (upper.includes('REVIEW') || upper.includes('PENDING')) {
    summary = `${store}: waiting on review.`;
    nextSteps.push('Re-check later with `cws status --store ' + store + '`');
  } else if (upper.includes('PUBLISH') || upper.includes('LIVE') || upper.includes('PUBLIC')) {
    summary = `${store}: published / live (or ready).`;
    nextSteps.push('Verify the store listing page');
  } else {
    nextSteps.push('Open the developer dashboard if status is unclear');
  }

  return {
    title: `${store} status`,
    summary,
    fields: pick(obj, [
      'id',
      'name',
      'status',
      'publishStatus',
      'itemStatus',
      'reviewState',
      'uploadState',
      'crxVersion',
      'version',
    ]),
    nextSteps,
    warnings,
  };
}

export function printHumanResult(
  result: HumanResult,
  options: { raw?: unknown; showRaw?: boolean } = {},
): void {
  logger.title(result.title);
  console.log(`  ${chalk.bold(result.summary)}`);
  if (result.fields.length) {
    logger.blank();
    for (const field of result.fields) {
      console.log(`  ${chalk.cyan(field.label)}: ${field.value}`);
    }
  }
  if (result.warnings.length) {
    logger.blank();
    for (const w of result.warnings) logger.warn(w);
  }
  if (result.nextSteps.length) {
    logger.blank();
    logger.info('Next steps:');
    for (const step of result.nextSteps) logger.dim(`  → ${step}`);
  }
  if (options.showRaw !== false && options.raw !== undefined) {
    logger.blank();
    logger.dim('Raw response:');
    console.log(JSON.stringify(options.raw, null, 2));
  }
}
