export function normalizeVietnameseSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesNormalizedQuery(
  haystack: string,
  query: string,
): boolean {
  const normalizedQuery = normalizeVietnameseSearchText(query);
  if (!normalizedQuery) {
    return true;
  }

  const normalizedHaystack = normalizeVietnameseSearchText(haystack);
  const tokens = normalizedQuery.split(" ");

  return tokens.every((token) => normalizedHaystack.includes(token));
}
