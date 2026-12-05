import express from "express";
import { getPack, listPacks } from "../controllers/packsController.js";

const router = express.Router();

router.get("/", listPacks);

router.get("/:slug", getPack);

export default router;
