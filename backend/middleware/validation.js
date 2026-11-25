import HttpError from "../lib/HttpError.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIFFICULTIES = ["easy", "medium", "hard"];
const REQUIRED = ["hebrew", "persian", "example_sentence"];
const DEFAULT_LIMIT = 4;

const requireBody = (req) => {
  if (!req.body) {
    throw new HttpError(400, "request body is missing");
  }
};

export const validateId = (req, res, next) => {
  if (!UUID_RE.test(req.params.id)) {
    throw new HttpError(404, "unavailable id");
  }

  next();
};

export const validateWord = (req, res, next) => {
  requireBody(req);

  for (const field of REQUIRED) {
    const value = req.body[field];
    if (typeof value !== "string" || value.trim() === "") {
      throw new HttpError(400, `${field} is required`);
    }
  }
  const { category } = req.body;
  if (
    category !== undefined &&
    category !== null &&
    typeof category !== "string"
  ) {
    throw new HttpError(400, "category must be a string");
  }

  next();
};

export const validateDifficulty = (req, res, next) => {
  requireBody(req);

  const { difficulty } = req.body;

  if (difficulty !== null && !DIFFICULTIES.includes(difficulty)) {
    throw new HttpError(
      400,
      "your value is not valid (only easy, medium, hard or null)",
    );
  }
  next();
};

// בודק את page ו-limit ושומר אותם כמספרים ב-req.pagination
export const validatePagination = (req, res, next) => {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit =
    req.query.limit === undefined ? DEFAULT_LIMIT : Number(req.query.limit);

  if (!Number.isInteger(page) || page < 1) {
    throw new HttpError(400, "page must be a whole number, 1 or more");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new HttpError(400, "limit must be a whole number between 1 and 100");
  }

  req.pagination = { page, limit };
  next();
};

export const validateQuestionResult = (req, res, next) => {
  requireBody(req);

  const { sessionId, questionId, selectedAnswer, responseTime } = req.body;
  if (typeof sessionId !== "string" || !UUID_RE.test(sessionId)) {
    throw new HttpError(400, "sessionId must be uuid");
  }

  if (!Number.isInteger(questionId) || questionId < 1) {
    throw new HttpError(400, "question id must be positive whole number");
  }

  if (
    !Number.isInteger(selectedAnswer) ||
    selectedAnswer < 0 ||
    selectedAnswer > 3
  ) {
    throw new HttpError(400, "selected Number must be between 0 to 3");
  }
  if (responseTime !== undefined && responseTime !== null) {
    if (!Number.isInteger(responseTime) || responseTime < 0) {
      throw new HttpError(
        400,
        "responseTime must be a whole number, 0 or more",
      );
    }
  }

  next();
};
