/** Case-insensitive match of a keyword in a page body. */
export const containsKeyword = (body: string, keyword: string) =>
  body.toLowerCase().includes(keyword.toLowerCase());
