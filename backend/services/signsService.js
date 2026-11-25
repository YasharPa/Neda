import HttpError from "../lib/HttpError.js";
import paginate from "../lib/paginate.js";

export const getSignsPage = async (supabase, pagination) => {
  const query = supabase
    .from("road_signs")
    .select("*", { count: "exact" })
    .order("sign_code", { ascending: true });

  return paginate(query, pagination);
};

export const getSignByCode = async (supabase, code) => {
  const { data, error } = await supabase
    .from("road_signs")
    .select("*")
    .eq("sign_code", code)
    .maybeSingle();
  if (error) {
    throw error;
  }

  if (data === null) {
    throw new HttpError(404, "sign not found");
  }
  return data;
};
