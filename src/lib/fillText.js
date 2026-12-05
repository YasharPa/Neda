// ממלא {שם} בטקסט מתרגום בערכים, למשל fillText("{count} פריטים", { count: 5 })
export const fillText = (text, values) =>
  Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, value),
    text,
  );
