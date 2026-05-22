import { Router } from "express";
import db from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { generateSolution, classifyChapter } from "../services/ai.js";

const router = Router();
router.use(requireAuth);

router.get("/attempts/:id/results", (req, res) => {
  const userId = req.session.userId!;
  const role = req.session.role;

  let attempt: any;
  if (role === "admin") {
    attempt = db
      .prepare("SELECT * FROM attempts WHERE id = ?")
      .get(Number(req.params.id));
  } else {
    attempt = db
      .prepare(
        "SELECT * FROM attempts WHERE id = ? AND user_id = ? AND status = 'submitted'"
      )
      .get(Number(req.params.id), userId);
  }
  if (!attempt)
    return res
      .status(404)
      .json({ error: "Results not found or not submitted" });

  const test = db
    .prepare("SELECT id, name FROM tests WHERE id = ?")
    .get(attempt.test_id) as any;
  const questions = db
    .prepare("SELECT * FROM questions WHERE test_id = ? ORDER BY number")
    .all(attempt.test_id) as any[];
  const answers = db
    .prepare("SELECT * FROM answers WHERE attempt_id = ?")
    .all(Number(req.params.id)) as any[];

  const answersMap: Record<number, any> = {};
  for (const a of answers) answersMap[a.question_id] = a;

  const subjects = ["Physics", "Chemistry", "Mathematics", "Biology"];
  const subjectStats: Record<
    string,
    {
      correct: number;
      wrong: number;
      unattempted: number;
      score: number;
    }
  > = {};
  for (const s of subjects)
    subjectStats[s] = { correct: 0, wrong: 0, unattempted: 0, score: 0 };

  let totalScore = 0;
  const questionResults = [];

  for (const q of questions) {
    const answer = answersMap[q.id];
    const selected = answer?.selected_answer || null;
    const correct = q.correct_answer;
    let status: "correct" | "wrong" | "unattempted";
    let points: number;

    if (!selected) {
      status = "unattempted";
      points = 0;
    } else if (selected === correct) {
      status = "correct";
      points = 4;
    } else {
      status = "wrong";
      points = -1;
    }

    totalScore += points;
    const sub = q.subject || "Unknown";
    if (subjectStats[sub]) {
      subjectStats[sub][status]++;
      subjectStats[sub].score += points;
    }

    const aiCached = db
      .prepare(
        "SELECT solution, chapter FROM ai_cache WHERE question_id = ?"
      )
      .get(q.id) as any;

    questionResults.push({
      id: q.id,
      number: q.number,
      text: q.text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_answer: q.correct_answer,
      subject: q.subject,
      selected_answer: selected,
      status,
      points,
      time_spent: answer?.time_spent || 0,
      flagged: answer?.flagged || 0,
      ai_solution: aiCached?.solution || null,
      chapter: aiCached?.chapter || null,
    });
  }

  res.json({
    attempt,
    test,
    total_score: totalScore,
    max_score: questions.length * 4,
    total_questions: questions.length,
    subject_stats: subjectStats,
    questions: questionResults,
  });
});

router.post("/attempts/:id/ai-enrich", async (req, res) => {
  const { question_ids } = req.body;
  if (!Array.isArray(question_ids) || question_ids.length === 0)
    return res.json({});

  const settingRow = db
    .prepare("SELECT value FROM settings WHERE key = 'openrouter_api_key'")
    .get() as any;
  const apiKey = settingRow?.value;
  if (!apiKey)
    return res
      .status(400)
      .json({ error: "OpenRouter API key not configured by admin" });

  const results: Record<number, any> = {};

  for (const qid of question_ids) {
    const cached = db
      .prepare(
        "SELECT solution, chapter FROM ai_cache WHERE question_id = ?"
      )
      .get(Number(qid)) as any;
    if (cached) {
      results[qid] = { solution: cached.solution, chapter: cached.chapter };
      continue;
    }

    const q = db
      .prepare("SELECT * FROM questions WHERE id = ?")
      .get(Number(qid)) as any;
    if (!q) continue;

    try {
      const [solution, chapter] = await Promise.all([
        generateSolution(apiKey, q),
        classifyChapter(apiKey, q),
      ]);

      db.prepare(
        "INSERT OR REPLACE INTO ai_cache (question_id, solution, chapter) VALUES (?, ?, ?)"
      ).run(Number(qid), solution, chapter);
      results[qid] = { solution, chapter };
    } catch {
      results[qid] = {
        solution:
          "Unable to generate solution. Check API key configuration.",
        chapter: "Unknown",
      };
    }
  }

  res.json(results);
});

export default router;
