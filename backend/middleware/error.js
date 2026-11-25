import HttpError from "../lib/HttpError.js";

const error = (err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  // express.json() זורק את זה כשגוף הבקשה הוא לא JSON תקין – זו טעות של הלקוח
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "request body is not valid JSON" });
  }

  // כל שגיאה אחרת היא באג או תקלה ב-supabase: רושמים ללוג ולא חושפים פרטים ללקוח
  console.error(err);
  return res.status(500).json({ error: "Internal server error" });
};
export default error;
