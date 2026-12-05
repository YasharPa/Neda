import express from "express";
import requireAuth from "../middleware/requireAuth.js";
import { addPack, getPack, listPacks } from "../controllers/packsController.js";

const router = express.Router();

router.get("/", listPacks);

router.get("/:slug", getPack);

// הנתב ציבורי, לכן requireAuth רק על הנתיב שכותב למילים של המשתמש
router.post("/:slug/add", requireAuth, addPack);

export default router;
