import express from "express";
import { listClozeSentences } from "../controllers/clozeController.js";

const router = express.Router();

router.get("/", listClozeSentences);

export default router;
