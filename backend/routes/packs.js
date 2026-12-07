import express from "express";
import requireAuth from "../middleware/requireAuth.js";
import {
  addPack,
  getMyPacks,
  getPack,
  listPacks,
} from "../controllers/packsController.js";

const router = express.Router();

router.get("/", listPacks);

// לפני "/:slug" - אחרת Express היה מתאים את "mine" בתור slug
router.get("/mine", requireAuth, getMyPacks);

router.get("/:slug", getPack);

// הנתב ציבורי, לכן requireAuth רק על הנתיב שכותב למילים של המשתמש
router.post("/:slug/add", requireAuth, addPack);

export default router;
