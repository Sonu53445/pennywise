import { NextRequest, NextResponse } from 'next/server';
import { generateGroundTruthFinancialAdvice } from '@/lib/ai/assistant';
import { DashboardSummary, Profile, Transaction } from '@/lib/types/models';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message, summary, profile, transactions } = body as {
      message: string;
      summary: DashboardSummary;
      profile: Profile;
      transactions: Transaction[];
    };

    if (!message || message.trim().length === 0) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const claudeKey = process.env.CLAUDE_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    // Check if an external LLM key is configured
    if (geminiKey && geminiKey.trim().length > 5) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `You are PennyWise Student AI, an empathetic, smart financial advisor for college students in India.
Use INR (₹) for all currency figures. Current month financial facts of this student:
- Total Income: ₹${summary.totalIncome}
- Total Expenses: ₹${summary.totalExpenses}
- Monthly Budget: ₹${summary.totalBudget} (Utilization: ${summary.budgetUtilization}%)
- Remaining Budget: ₹${summary.remainingBudget}
- Recommended Daily Allowance: ₹${summary.dailyAllowance}/day (Days left: ${summary.daysRemainingInMonth})
- Current Total Savings in Goals: ₹${summary.currentSavings}
- Net Balance: ₹${summary.availableBalance}
- Top Categories: ${JSON.stringify(summary.topCategories.map(c => `${c.name}: ₹${c.amount} (${c.percentage}%)`))}

Rules:
1. Always base your response strictly on these facts. Never invent different figures or transactions.
2. Be practical, friendly, encouraging, and student-focused.
3. Keep advice clear, concise, and structured with bullet points.
4. If asked about predictions, clearly state they are estimates.

Student's question: "${message}"`,
                    },
                  ],
                },
              ],
            }),
          }
        );

        if (response.ok) {
          const data = await response.json();
          const generatedText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (generatedText) {
            return NextResponse.json({
              message: generatedText,
              isAiGenerated: true,
              provider: 'Google Gemini',
            });
          }
        }
      } catch (err) {
        console.warn('Gemini API call failed, falling back to deterministic student engine:', err);
      }
    }

    // Deterministic factual student advisor engine (always works, zero latency, guaranteed ground truth)
    const result = generateGroundTruthFinancialAdvice(message, summary, profile, transactions || []);
    return NextResponse.json(result);
  } catch (error) {
    console.error('AI chat endpoint error:', error);
    return NextResponse.json(
      { error: 'Failed to process financial assistant query' },
      { status: 500 }
    );
  }
}
