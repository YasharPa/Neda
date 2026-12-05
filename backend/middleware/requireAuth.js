import { supabase, createUserClient } from "../lib/supabase.js";
import HttpError from "../lib/HttpError.js";

const requireAuth = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    throw new HttpError(401, "Missing token");
  }

  const token = authorization.slice(7);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (!user || error) {
    throw new HttpError(401, "Invalid or expired token");
  }
  req.user = user;
  req.supabase = createUserClient(token);

  next();
};

export default requireAuth;
