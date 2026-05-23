import { Router } from "express";
import db, { runTransaction } from "../db.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireAdmin);

router.get("/tests", (_req, res) => {
  const tests = db
    .prepare(
      `SELECT t.*,
      (SELECT COUNT(*) FROM questions WHERE test_id = t.id) as question_count,
      (SELECT COUNT(*) FROM attempts WHERE test_id = t.id AND status = 'submitted') as attempt_count
    FROM tests t ORDER BY t.created_at DESC`
    )
    .all();
  res.json(tests);
});

router.post("/tests", (req, res) => {
  const { name } = req.body;
  if (!name?.trim())
    return res.status(400).json({ error: "Test name required" });
  const result = db
    .prepare("INSERT INTO tests (name) VALUES (?)")
    .run(name.trim());
  const test = db
    .prepare("SELECT * FROM tests WHERE id = ?")
    .get(Number(result.lastInsertRowid));
  res.json(test);
});

router.delete("/tests/:id", (req, res) => {
  const testId = Number(req.params.id);
  runTransaction(() => {
    // ai_cache → questions (no cascade declared)
    db.prepare(
      "DELETE FROM ai_cache WHERE question_id IN (SELECT id FROM questions WHERE test_id = ?)"
    ).run(testId);
    // answers → attempts (no cascade declared on attempts.test_id)
    db.prepare(
      "DELETE FROM answers WHERE attempt_id IN (SELECT id FROM attempts WHERE test_id = ?)"
    ).run(testId);
    db.prepare("DELETE FROM attempts WHERE test_id = ?").run(testId);
    // questions cascade from test via ON DELETE CASCADE
    db.prepare("DELETE FROM tests WHERE id = ?").run(testId);
  });
  res.json({ ok: true });
});

router.get("/tests/:id", (req, res) => {
  const test = db
    .prepare("SELECT * FROM tests WHERE id = ?")
    .get(Number(req.params.id)) as any;
  if (!test) return res.status(404).json({ error: "Test not found" });
  const questions = db
    .prepare("SELECT * FROM questions WHERE test_id = ? ORDER BY number")
    .all(Number(req.params.id));
  res.json({ ...test, questions });
});

router.put("/tests/:id/questions", (req, res) => {
  const { questions } = req.body;
  if (!Array.isArray(questions))
    return res.status(400).json({ error: "Questions must be an array" });

  const upsert = db.prepare(`
    INSERT INTO questions (test_id, number, text, image_data, option_a, option_b, option_c, option_d, correct_answer, subject)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(test_id, number) DO UPDATE SET
      text = excluded.text,
      image_data = excluded.image_data,
      option_a = excluded.option_a,
      option_b = excluded.option_b,
      option_c = excluded.option_c,
      option_d = excluded.option_d,
      correct_answer = excluded.correct_answer,
      subject = excluded.subject
  `);

  runTransaction(() => {
    for (const q of questions) {
      upsert.run(
        Number(req.params.id),
        q.number,
        q.text || "",        // empty string keeps NOT NULL constraint happy on old DBs
        q.image_data || null,
        q.option_a || "",
        q.option_b || "",
        q.option_c || "",
        q.option_d || "",
        q.correct_answer || null,
        q.subject || null
      );
    }
  });

  db.prepare(
    "DELETE FROM ai_cache WHERE question_id IN (SELECT id FROM questions WHERE test_id = ?)"
  ).run(Number(req.params.id));

  res.json({ ok: true });
});

router.put("/tests/:id/status", (req, res) => {
  const { status } = req.body;
  if (!["draft", "available"].includes(status))
    return res.status(400).json({ error: "Invalid status" });
  db.prepare("UPDATE tests SET status = ? WHERE id = ?").run(
    status,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.put("/tests/:id/leaderboard", (req, res) => {
  const { visible } = req.body;
  db.prepare("UPDATE tests SET leaderboard_visible = ? WHERE id = ?").run(
    visible ? 1 : 0,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

router.get("/tests/:id/results", (req, res) => {
  const results = db
    .prepare(
      `SELECT a.id, a.user_id, u.username, a.started_at, a.submitted_at, a.status,
      (SELECT COUNT(*) FROM answers ans JOIN questions q ON ans.question_id = q.id
        WHERE ans.attempt_id = a.id AND ans.selected_answer = q.correct_answer) as correct,
      (SELECT COUNT(*) FROM answers ans JOIN questions q ON ans.question_id = q.id
        WHERE ans.attempt_id = a.id AND ans.selected_answer IS NOT NULL AND ans.selected_answer != q.correct_answer) as wrong,
      (SELECT COUNT(*) FROM questions WHERE test_id = a.test_id) as total_questions
    FROM attempts a
    JOIN users u ON a.user_id = u.id
    WHERE a.test_id = ? AND a.status = 'submitted'
    ORDER BY (correct * 4 - wrong) DESC`
    )
    .all(Number(req.params.id)) as any[];

  const mapped = results.map((r, i) => ({
    ...r,
    unattempted: r.total_questions - r.correct - r.wrong,
    score: r.correct * 4 - r.wrong,
    rank: i + 1,
  }));
  res.json(mapped);
});

router.get("/students", (_req, res) => {
  const students = db
    .prepare(
      "SELECT id, username, created_at FROM users WHERE role = 'student' ORDER BY username COLLATE NOCASE"
    )
    .all();
  res.json(students);
});

router.delete("/students/:id", (req, res) => {
  const userId = Number(req.params.id);
  runTransaction(() => {
    db.prepare(
      "DELETE FROM answers WHERE attempt_id IN (SELECT id FROM attempts WHERE user_id = ?)"
    ).run(userId);
    db.prepare("DELETE FROM attempts WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM users WHERE id = ? AND role = 'student'").run(userId);
  });
  res.json({ ok: true });
});

router.get("/settings", (_req, res) => {
  const rows = db.prepare("SELECT key, value FROM settings").all() as any[];
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  const masked = { ...settings };
  if (masked.openrouter_api_key)
    masked.openrouter_api_key =
      "sk-..." + masked.openrouter_api_key.slice(-6);
  res.json(masked);
});

router.put("/settings", (req, res) => {
  const { openrouter_api_key } = req.body;
  if (openrouter_api_key !== undefined) {
    db.prepare(
      "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)"
    ).run("openrouter_api_key", openrouter_api_key);
  }
  res.json({ ok: true });
});

export default router;
