import { NextResponse } from 'next/server';
import { getProviderCapabilities } from '@/lib/ai/service';

export async function GET() {
  const caps = getProviderCapabilities();
  return NextResponse.json({
    ok: true,
    ...caps,
    hasExternalLlm: caps.gemini || caps.claude || caps.openai,
  });
}
