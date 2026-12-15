import express from "express";
import { listClozeSentences } from "../controllers/clozeController.js";
import optionalAuth from "../middleware/optionalAuth.js";

const router = express.Router();

router.get("/", optionalAuth, listClozeSentences);

export default router;
