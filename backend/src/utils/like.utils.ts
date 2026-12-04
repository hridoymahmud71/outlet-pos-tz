/**
 * Makes a visitor's search text safe for LIKE / ILIKE. In a LIKE pattern "%" matches anything and "_" matches
 * one character, so a search for "%" or "_" would match every row (a cheap way to force a full scan). Escaping
 * them (and the backslash that escapes them) turns them into plain characters. This is about matching, not
 * injection: the pattern is always passed as a bound value.
 */
export const escapeLike = (term: string): string => term.replace(/[\\%_]/g, '\\$&');

/** "contains" pattern for ILIKE: the term anywhere in the text, with its own wildcards taken literally. */
export const containsPattern = (term: string): string => `%${escapeLike(term)}%`;
