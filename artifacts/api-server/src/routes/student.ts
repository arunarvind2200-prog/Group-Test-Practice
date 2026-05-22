import { Router } from "express";
import db, { runTransaction } from "../db.js";
import { requireStudent } from "../middleware/auth.js";

const router = Router();
router.use(requireStudent);

router.get("/tests", (req, res) => {
  const tests = db
    .prepare(
      `SELECT t.id, t.name, t.status, t.leaderboard_visible,
      (SELECT COUNT(*) FROM questions WHERE test_id = t.id) as question_count,
      (SELECT id FROM attempts WHERE test_id = t.id AND user_id = ? AND status = 'submitted') as submitted_attempt_id,
      (SELECT id FROM attempts WHERE test_id = t.id AND user_id = ? AND status = 'in_progress') as active_attempt_id
    FROM tests t
    WHERE t.status = 'available'
    ORDER BY t.created_at DESC`
    )
    .all(req.session.userId, req.session.userId);
  res.json(tests);
});

router.post("/tests/:id/start", (req, res) => {
  const testId = Number(req.params.id);
  const userId = req.session.userId!;

  const existing = db
    .prepare("SELECT * FROM attempts WHERE test_id = ? AND user_id = ?")
    .get(testId, userId) as any;

  if (existing?.status === "submitted")
    return res
      .status(400)
      .json({ error: "Already submitted", attempt_id: existing.id });

  if (existing) return res.json({ attempt_id: existing.id, resumed: true });

  const test = db
    .prepare("SELECT * FROM tests WHERE id = ? AND status = 'available'")
    .get(testId);
  if (!test) return res.status(404).json({ error: "Test not available" });

  const result = db
    .prepare("INSERT INTO attempts (test_id, user_id) VALUES (?, ?)")
    .run(testId, userId);
  res.json({ attempt_id: Number(result.lastInsertRowid), resumed: false });
});

router.get("/attempts/:id", (req, res) => {
  const attempt = db
    .prepare("SELECT * FROM attempts WHERE id = ? AND user_id = ?")
    .get(Number(req.params.id), req.session.userId) as any;
  if (!attempt) return res.status(404).json({ error: "Attempt not found" });

  const test = db
    .prepare("SELECT id, name FROM tests WHERE id = ?")
    .get(attempt.test_id);

  // Convert SQLite datetime "YYYY-MM-DD HH:MM:SS" → ISO string so JS can parse it
  const startedAtRaw: string = attempt.started_at || "";
  const startedAtIso = startedAtRaw.includes("T")
    ? startedAtRaw
    : startedAtRaw.replace(" ", "T") + "Z";

  const questions = db
    .prepare(
      "SELECT id, number, text, image_data, option_a, option_b, option_c, option_d, subject FROM questions WHERE test_id = ? ORDER BY number"
    )
    .all(attempt.test_id);
  const answers = db
    .prepare(
      "SELECT question_id, selected_answer, time_spent, flagged FROM answers WHERE attempt_id = ?"
    )
    .all(Number(req.params.id));

  res.json({
    attempt: { ...attempt, started_at: startedAtIso },
    test,
    questions,
    answers,
  });
});

router.put("/attempts/:id/answer", (req, res) => {
  const attempt = db
    .prepare("SELECT * FROM attempts WHERE id = ? AND user_id = ?")
    .get(Number(req.params.id), req.session.userId) as any;
  if (!attempt) return res.status(404).json({ error: "Attempt not found" });
  if (attempt.status === "submitted")
    return res.status(400).json({ error: "Already submitted" });

  const { question_id, selected_answer, time_spent, flagged } = req.body;

  db.prepare(`
    INSERT INTO answers (attempt_id, question_id, selected_answer, time_spent, flagged)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(attempt_id, question_id) DO UPDATE SET
      selected_answer = excluded.selected_answer,
      time_spent = excluded.time_spent,
      flagged = excluded.flagged
  `).run(
    Number(req.params.id),
    question_id,
    selected_answer || null,
    time_spent || 0,
    flagged ? 1 : 0
  );

  res.json({ ok: true });
});

router.post("/attempts/:id/submit", (req, res) => {
  const attempt = db
    .prepare("SELECT * FROM attempts WHERE id = ? AND user_id = ?")
    .get(Number(req.params.id), req.session.userId) as any;
  if (!attempt) return res.status(404).json({ error: "Attempt not found" });
  if (attempt.status === "submitted")
    return res.json({ ok: true, already: true });

  const { answers: finalAnswers } = req.body;
  if (Array.isArray(finalAnswers) && finalAnswers.length > 0) {
    const upsert = db.prepare(`
      INSERT INTO answers (attempt_id, question_id, selected_answer, time_spent, flagged)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(attempt_id, question_id) DO UPDATE SET
        selected_answer = excluded.selected_answer,
        time_spent = excluded.time_spent,
        flagged = excluded.flagged
    `);
    runTransaction(() => {
      for (const a of finalAnswers) {
        upsert.run(
          Number(req.params.id),
          a.question_id,
          a.selected_answer || null,
          a.time_spent || 0,
          a.flagged ? 1 : 0
        );
      }
    });
  }

  db.prepare(
    "UPDATE attempts SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
