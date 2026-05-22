const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const MODEL = "google/gemma-3-27b-it:free";

async function callOpenRouter(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const response = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://mocktest.app",
      "X-Title": "Mock Test Platform",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 800,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenRouter API error ${response.status}: ${text}`);
  }
  const data = (await response.json()) as any;
  return data.choices?.[0]?.message?.content?.trim() || "";
}

export async function generateSolution(
  apiKey: string,
  question: any
): Promise<string> {
  const optMap: Record<string, string> = {
    A: question.option_a,
    B: question.option_b,
    C: question.option_c,
    D: question.option_d,
  };
  const correctText = optMap[question.correct_answer] || "";
  const prompt = `Question: ${question.text}

Options:
A. ${question.option_a}
B. ${question.option_b}
C. ${question.option_c}
D. ${question.option_d}

Correct Answer: ${question.correct_answer}. ${correctText}

Provide a clear, step-by-step solution explaining why ${question.correct_answer} is correct.`;

  return callOpenRouter(
    apiKey,
    "You are an expert JEE/NEET teacher. Provide concise, clear step-by-step solutions to exam questions. Use LaTeX notation for math where helpful.",
    prompt
  );
}

export async function classifyChapter(
  apiKey: string,
  question: any
): Promise<string> {
  const prompt = `Subject: ${question.subject}
Question: ${question.text}

Based on this ${question.subject} question, identify the specific chapter or topic it belongs to. Respond with ONLY the chapter/topic name (2-5 words), nothing else.`;

  return callOpenRouter(
    apiKey,
    "You are an expert at classifying JEE/NEET exam questions by chapter. Respond with only the chapter name, 2-5 words max.",
    prompt
  );
}
