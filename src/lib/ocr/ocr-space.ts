import type { OcrScanLog, OcrScanStatus, ParsedReceiptFields } from '@/lib/types/integrations';
import { parseReceiptTextDeterministically, validateReceiptBuffer } from './receipt-parser';

export interface OcrSpaceExtractionResult {
  success: boolean;
  status: OcrScanStatus;
  parsed: ParsedReceiptFields;
  rawTextLength: number;
  errorMessage?: string;
  telemetryLog: OcrScanLog;
  tempPurged: true;
}

export interface OcrFetchResponse {
  ok: boolean;
  status: number;
  json: () => Promise<Record<string, unknown>>;
}

export function getOcrSpaceConfigStatus() {
  const rawKey = process.env.OCR_SPACE_API_KEY?.trim() || '';
  return {
    configured: rawKey.length >= 6,
    endpoint: 'https://api.ocr.space/parse/image',
    maxFreeFileSizeKB: 1024,
  };
}

function isQuotaExceededMessage(msg: string, httpStatus: number): boolean {
  const l = msg.toLowerCase();
  return (
    httpStatus === 429 ||
    l.includes('quota') ||
    l.includes('limit reached') ||
    l.includes('maximum number of requests') ||
    l.includes('e216') ||
    l.includes('exhausted')
  );
}

function sanitizeOcrError(msg: string): string {
  return msg.replace(/K\d{10,}/g, 'K***').slice(0, 280);
}

/**
 * Extracts text cleanly from a validated receipt JPG/PNG/PDF via OCR.space backend API,
 * runs deterministic receipt parsing, handles retries/quota/empty OCR results,
 * and purges buffer references immediately without logging sensitive receipt contents.
 */
export async function extractReceiptWithOcrSpace(params: {
  userId: string;
  fileName: string;
  mimeType: string;
  buffer: Uint8Array;
  apiKeyOverride?: string;
  fetchOverride?: (url: string, init: RequestInit) => Promise<OcrFetchResponse>;
}): Promise<OcrSpaceExtractionResult> {
  const makeLog = (
    status: OcrScanStatus,
    confidence: number | null,
    errorMessage?: string
  ): OcrScanLog => ({
    id: `ocr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    user_id: params.userId,
    file_name: params.fileName,
    mime_type: params.mimeType,
    file_size: params.buffer?.byteLength || 0,
    provider: 'ocr.space',
    ocr_engine: 2,
    status,
    confidence,
    error_message: errorMessage || null,
    temp_purged: true,
    created_at: new Date().toISOString(),
  });

  const emptyParsed: ParsedReceiptFields = {
    merchant: '',
    amount: null,
    date: '',
    currency: 'INR',
    category: 'Other Expenses',
    items: [],
    payment_method: '',
    confidence: null,
    candidateAmounts: [],
    uncertainFields: ['merchant', 'amount', 'date', 'category'],
    warnings: [],
  };

  // 1. Validate MIME, extension, size & binary magic bytes
  const validation = validateReceiptBuffer(params.fileName, params.mimeType, params.buffer);
  if (!validation.valid) {
    return {
      success: false,
      status: 'invalid_file',
      parsed: { ...emptyParsed, warnings: [validation.error || 'Invalid receipt file.'] },
      rawTextLength: 0,
      errorMessage: validation.error,
      telemetryLog: makeLog('invalid_file', null, validation.error),
      tempPurged: true,
    };
  }

  const apiKey = (params.apiKeyOverride ?? process.env.OCR_SPACE_API_KEY ?? '').trim();
  if (!apiKey || apiKey.length < 6) {
    const msg = 'OCR_SPACE_API_KEY is missing on the server.';
    return {
      success: false,
      status: 'failed',
      parsed: { ...emptyParsed, warnings: [msg] },
      rawTextLength: 0,
      errorMessage: msg,
      telemetryLog: makeLog('failed', null, msg),
      tempPurged: true,
    };
  }

  // Build volatile base64 payload for OCR.space (never written to disk)
  const base64Str = Buffer.from(params.buffer).toString('base64');
  const dataUri = `data:${params.mimeType};base64,${base64Str}`;

  const attemptCall = async (): Promise<{
    httpStatus: number;
    ok: boolean;
    json: Record<string, unknown>;
  }> => {
    const form = new FormData();
    form.append('base64Image', dataUri);
    form.append('language', 'eng');
    form.append('OCREngine', '2');
    form.append('isTable', 'true');
    form.append('scale', 'true');
    form.append('detectOrientation', 'true');
    form.append('filetype', validation.extension);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const fetchFn = params.fetchOverride || fetch;
      const response = await fetchFn('https://api.ocr.space/parse/image', {
        method: 'POST',
        headers: {
          apikey: apiKey,
        },
        body: form,
        signal: controller.signal,
      });

      const json = (await response.json()) as Record<string, unknown>;
      return { httpStatus: response.status, ok: response.ok, json };
    } finally {
      clearTimeout(timer);
    }
  };

  let apiResult: { httpStatus: number; ok: boolean; json: Record<string, unknown> } | null = null;
  let lastError = '';

  // Single retry on transient 5xx / timeout (never retry 4xx / quota errors)
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await attemptCall();
      apiResult = res;
      if (res.ok || (res.httpStatus >= 400 && res.httpStatus < 500)) {
        break;
      }
      lastError = `OCR.space HTTP ${res.httpStatus}`;
    } catch (err) {
      lastError = sanitizeOcrError(err instanceof Error ? err.message : String(err));
    }
  }

  if (!apiResult) {
    return {
      success: false,
      status: 'failed',
      parsed: {
        ...emptyParsed,
        warnings: [lastError || 'Failed to connect to OCR.space API.'],
      },
      rawTextLength: 0,
      errorMessage: lastError || 'OCR network error',
      telemetryLog: makeLog('failed', null, lastError || 'OCR network error'),
      tempPurged: true,
    };
  }

  const body = apiResult.json;
  const rawErrMsg = Array.isArray(body.ErrorMessage)
    ? body.ErrorMessage.join('; ')
    : String(body.ErrorMessage || body.ErrorDetails || '');

  if (!apiResult.ok || body.IsErroredOnProcessing === true) {
    const errText = sanitizeOcrError(
      rawErrMsg || `OCR.space processing error (HTTP ${apiResult.httpStatus})`
    );
    const isQuota = isQuotaExceededMessage(errText, apiResult.httpStatus);
    const status: OcrScanStatus = isQuota ? 'quota_exceeded' : 'failed';

    return {
      success: false,
      status,
      parsed: {
        ...emptyParsed,
        warnings: [
          isQuota
            ? 'OCR.space API quota or rate limit exceeded. Try again later or enter details manually.'
            : errText,
        ],
      },
      rawTextLength: 0,
      errorMessage: errText,
      telemetryLog: makeLog(status, null, errText),
      tempPurged: true,
    };
  }

  const parsedResults = Array.isArray(body.ParsedResults)
    ? (body.ParsedResults as Array<{ ParsedText?: string; ErrorMessage?: string }>)
    : [];
  const extractedText = parsedResults.map((r) => r.ParsedText || '').join('\n').trim();

  if (!extractedText || extractedText.replace(/[^a-zA-Z0-9]/g, '').length < 4) {
    const msg = 'OCR returned empty or unreadable text. Please verify and enter details manually.';
    return {
      success: true,
      status: 'empty',
      parsed: {
        ...emptyParsed,
        warnings: validation.warning ? [validation.warning, msg] : [msg],
      },
      rawTextLength: 0,
      errorMessage: msg,
      telemetryLog: makeLog('empty', 0, msg),
      tempPurged: true,
    };
  }

  const parsedFields = parseReceiptTextDeterministically(extractedText);
  if (validation.warning) {
    parsedFields.warnings.unshift(validation.warning);
  }

  const isUncertain =
    parsedFields.amount === null ||
    (parsedFields.confidence !== null && parsedFields.confidence < 0.65) ||
    parsedFields.uncertainFields.length >= 2;

  const finalStatus: OcrScanStatus = isUncertain ? 'uncertain' : 'extracted';

  return {
    success: true,
    status: finalStatus,
    parsed: parsedFields,
    rawTextLength: extractedText.length,
    telemetryLog: makeLog(finalStatus, parsedFields.confidence),
    tempPurged: true,
  };
}
