import requireAuth from "./requireAuth.js";

// כמו requireAuth, אבל בלי Authorization כלל ממשיכים כאורח (req.user נשאר undefined).
// אם נשלח token והוא לא תקין - 401 ולא נפילה בשקט לאורח, כדי שהלקוח ידע שהתחברות פגה.
const optionalAuth = (req, res, next) => {
  if (!req.headers.authorization) return next();

  return requireAuth(req, res, next);
};

export default optionalAuth;
