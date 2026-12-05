import express from "express";
import cors from "cors";
import signsRouter from "./routes/signs.js";
import wordsRouter from "./routes/words.js";
import logger from "./middleware/logger.js";
import error from "./middleware/error.js";
import requireAuth from "./middleware/requireAuth.js";
import drivingRouter from "./routes/driving.js";
import packsRouter from "./routes/packs.js";
import HttpError from "./lib/HttpError.js";

const app = express();
const PORT = process.env.PORT ?? 3000;
const CORS_ORIGIN = process.env.CORS_ORIGIN;

if (CORS_ORIGIN === undefined) {
  throw new Error("cors origin is missing");
}
app.use(
  cors({ origin: CORS_ORIGIN.split(",").map((origin) => origin.trim()) }),
);
app.use(logger);
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

app.use("/api/signs", signsRouter);
app.use("/api/packs", packsRouter);
app.use("/api/words", requireAuth, wordsRouter);
app.use("/api/driving", requireAuth, drivingRouter);

app.get("/api/me", requireAuth, (req, res) => {
  res.json({ id: req.user.id, email: req.user.email });
});

app.use(() => {
  throw new HttpError(404, "Not found");
});
app.use(error);

app.listen(PORT, () => {
  console.log(`connected!  http://localhost:${PORT}`);
});
