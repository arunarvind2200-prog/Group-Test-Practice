import { defineConfig } from "vite";
import path from "path";

const rawPort = process.env.PORT;
if (!rawPort) throw new Error("PORT environment variable is required but was not provided.");
const port = Number(rawPort);
if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT value: "${rawPort}"`);

export default defineConfig({
  base: "/",
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, "index.html"),
        admin: path.resolve(import.meta.dirname, "admin.html"),
        "admin-upload": path.resolve(import.meta.dirname, "admin-upload.html"),
        "admin-settings": path.resolve(import.meta.dirname, "admin-settings.html"),
        student: path.resolve(import.meta.dirname, "student.html"),
        exam: path.resolve(import.meta.dirname, "exam.html"),
        results: path.resolve(import.meta.dirname, "results.html"),
        leaderboard: path.resolve(import.meta.dirname, "leaderboard.html"),
      },
    },
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
