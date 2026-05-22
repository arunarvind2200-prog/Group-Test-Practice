import { Router } from "express";
import db from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/:testId", (req, res) => {
  const testId = Number(req.params.testId);
  const userId = req.session.userId!;
  const role = req.session.role;

  const test = db
    .prepare("SELECT id, name, leaderboard_visible FROM tests WHERE id = ?")
    .get(testId) as any;
  if (!test) return res.status(404).json({ error: "Test not found" });

  if (role !== "admin") {
    // Students need to have submitted first
    const myAttempt = db
      .prepare(
        "SELECT id FROM attempts WHERE test_id = ? AND user_id = ? AND status = 'submitted'"
      )
      .get(testId, userId);
    if (!myAttempt)
      return res
        .status(403)
        .json({ error: "Submit the test first to view the leaderboard" });

    // Check leaderboard visibility toggle
    if (!test.leaderboard_visible)
      return res
        .status(403)
        .json({ error: "Leaderboard is not yet enabled for this test" });
  }

  const attempts = db
    .prepare(
      `SELECT a.id, a.user_id, u.username, a.started_at, a.submitted_at,
      (SELECT COUNT(*) FROM answers ans JOIN questions q ON ans.question_id = q.id
        WHERE ans.attempt_id = a.id AND ans.selected_answer = q.correct_answer) as correct,
      (SELECT COUNT(*) FROM answers ans JOIN questions q ON ans.question_id = q.id
        WHERE ans.attempt_id = a.id AND ans.selected_answer IS NOT NULL AND ans.selected_answer != q.correct_answer) as wrong,
      (SELECT COUNT(*) FROM questions WHERE test_id = a.test_id) as total_questions
    FROM attempts a
    JOIN users u ON a.user_id = u.id
    WHERE a.test_id = ? AND a.status = 'submitted'
    ORDER BY a.submitted_at ASC`
    )
    .all(testId) as any[];

  const leaderboard = attempts
    .map((a) => ({
      attempt_id: a.id,
      user_id: a.user_id,
      username: a.username,
      score: a.correct * 4 - a.wrong,
      correct: a.correct,
      wrong: a.wrong,
      unattempted: a.total_questions - a.correct - a.wrong,
      accuracy:
        a.total_questions > 0
          ? Math.round((a.correct / a.total_questions) * 100)
          : 0,
      submitted_at: a.submitted_at,
    }))
    .sort((a, b) => b.score - a.score || b.accuracy - a.accuracy)
    .map((a, i) => ({ ...a, rank: i + 1 }));

  res.json({
    test,
    leaderboard,
    my_user_id: userId,
  });
});

export default router;
