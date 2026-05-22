const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

// Use a reliably available free model
const MODEL = "meta-llama/llama-3.1-8b-instruct:free";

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
      max_tokens: 600,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenRouter ${response.status}: ${text.slice(0, 200)}`);
  }
  const data = (await response.json()) as any;
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Empty response from AI model");
  return content;
}

export async function generateSolution(
  apiKey: string,
  question: any
): Promise<string> {
  const isImageQuestion = !question.text && question.image_data;
  const questionDesc = isImageQuestion
    ? "(Visual question — image provided to student)"
    : `Question: ${question.text}`;

  const prompt = `${questionDesc}

Options:
A. ${question.option_a || "—"}
B. ${question.option_b || "—"}
C. ${question.option_c || "—"}
D. ${question.option_d || "—"}

Correct Answer: ${question.correct_answer}${question.correct_answer ? `. ${({A: question.option_a, B: question.option_b, C: question.option_c, D: question.option_d} as any)[question.correct_answer] || ""}` : ""}
Subject: ${question.subject || "Unknown"}

Provide a concise step-by-step explanation of why option ${question.correct_answer} is correct.`;

  return callOpenRouter(
    apiKey,
    "You are an expert JEE/NEET/IAT teacher. Give clear, concise step-by-step solutions. Keep answers under 200 words.",
    prompt
  );
}

export async function classifyChapter(
  apiKey: string,
  question: any
): Promise<string> {
  const isImageQuestion = !question.text && question.image_data;
  const questionDesc = isImageQuestion
    ? `(Visual question) Options: A.${question.option_a} B.${question.option_b} C.${question.option_c} D.${question.option_d}. Correct: ${question.correct_answer}`
    : question.text;

  const prompt = `Subject: ${question.subject || "Unknown"}
Question context: ${questionDesc}

Identify the chapter/topic of this ${question.subject || "exam"} question. Reply with ONLY the chapter name (2-5 words).`;

  return callOpenRouter(
    apiKey,
    "You classify JEE/NEET/IAT exam questions by chapter. Reply with only the chapter name, 2-5 words.",
    prompt
  );
}
