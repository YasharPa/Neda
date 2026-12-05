import HttpError from "../lib/HttpError.js";

const PACK_COLUMNS =
  "id, slug, title_he, title_fa, description_he, description_fa, icon";

export const getActivePacks = async (supabase) => {
  const { data, error } = await supabase
    .from("word_packs")
    .select(`${PACK_COLUMNS}, word_pack_items(count)`)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (error) throw error;

  // Supabase מחזיר את הספירה כמערך [{ count }] - הופכים אותה למספר אחד
  return data.map(({ word_pack_items, ...pack }) => ({
    ...pack,
    itemCount: word_pack_items[0]?.count ?? 0,
  }));
};

export const getPackBySlug = async (supabase, slug) => {
  const { data, error } = await supabase
    .from("word_packs")
    .select(
      `${PACK_COLUMNS}, items:word_pack_items(id, hebrew, persian, example_sentence, position)`,
    )
    .eq("slug", slug)
    .eq("is_active", true)
    .order("position", { referencedTable: "items", ascending: true })
    .maybeSingle();

  if (error) throw error;

  if (data === null) {
    throw new HttpError(404, "pack not found");
  }
  return data;
};
