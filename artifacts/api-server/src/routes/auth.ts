import { Router } from "express";
import bcrypt from "bcryptjs";
import db from "../db.js";

const router = Router();

router.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "Username and password required" });

  const user = db
    .prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE")
    .get(username) as any;
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: "Invalid username or password" });

  req.session.userId = user.id;
  req.session.role = user.role;
  req.session.username = user.username;

  res.json({ id: user.id, username: user.username, role: user.role });
});

router.post("/register", (req, res) => {
  const { username, password } = req.body;
  if (!username?.trim() || !password)
    return res.status(400).json({ error: "Username and password required" });
  if (username.trim().toLowerCase() === "atharva")
    return res.status(400).json({ error: "Username not available" });
  if (password.length < 4)
    return res
      .status(400)
      .json({ error: "Password must be at least 4 characters" });

  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare(
        "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)"
      )
      .run(username.trim(), hash, "student");
    const user = db
      .prepare("SELECT id, username, role FROM users WHERE id = ?")
      .get(Number(result.lastInsertRowid)) as any;

    req.session.userId = user.id;
    req.session.role = user.role;
    req.session.username = user.username;

    res.json(user);
  } catch (err: any) {
    if (err.message?.includes("UNIQUE constraint"))
      return res.status(400).json({ error: "Username already taken" });
    throw err;
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get("/me", (req, res) => {
  if (!req.session?.userId)
    return res.status(401).json({ error: "Not logged in" });
  res.json({
    id: req.session.userId,
    username: req.session.username,
    role: req.session.role,
  });
});

router.post("/change-password", (req, res) => {
  if (!req.session?.userId)
    return res.status(401).json({ error: "Not authenticated" });
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password)
    return res.status(400).json({ error: "Both passwords required" });
  if (new_password.length < 4)
    return res
      .status(400)
      .json({ error: "New password must be at least 4 characters" });

  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(req.session.userId) as any;
  if (!user || !bcrypt.compareSync(current_password, user.password_hash))
    return res.status(401).json({ error: "Current password incorrect" });

  const hash = bcrypt.hashSync(new_password, 10);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
    hash,
    req.session.userId
  );
  res.json({ ok: true });
});

export default router;
