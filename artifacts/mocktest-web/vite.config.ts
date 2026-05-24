import { defineConfig } from "vite";
import path from "path";

// PORT is only needed for dev/preview servers, not for the build step
const rawPort = process.env.PORT;
const port = rawPort && !isNaN(Number(rawPort)) && Number(rawPort) > 0 ? Number(rawPort) : 18320;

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
