// מריץ שאילתה של supabase על עמוד אחד ומחזיר את כל מה שהלקוח צריך לגלילה.
// השאילתה חייבת להיבנות עם select(..., { count: "exact" }) ועם order קבוע.
const paginate = async (query, { page, limit }) => {
  const from = (page - 1) * limit;

  const { data, error, count } = await query.range(from, from + limit - 1);

  if (error) throw error;

  return { data, page, limit, total: count, hasMore: count > from + limit };
};

export default paginate;
