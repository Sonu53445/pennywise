import { NextResponse } from 'next/server';
import { getResendConfigStatus } from '@/lib/email/resend-service';
import { getOcrSpaceConfigStatus } from '@/lib/ocr/ocr-space';

export async function GET() {
  return NextResponse.json({
    ok: true,
    resend: getResendConfigStatus(),
    ocrSpace: getOcrSpaceConfigStatus(),
  });
}
