/** Same rule as the DB CHECK constraints: lowercase words joined by single dashes. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const slugify = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Returns `base`, or `base-2`, `base-3`, … — the first one `isTaken` rejects.
 * The DB unique constraint is still the final guard against races.
 */
export const uniqueSlug = async (
  value: string,
  isTaken: (candidate: string) => Promise<boolean>
): Promise<string> => {
  const base = slugify(value);
  if (!base) throw new Error(`Cannot build a slug from "${value}"`);
  let candidate = base;
  for (let n = 2; await isTaken(candidate); n += 1) {
    candidate = `${base}-${n}`;
  }
  return candidate;
};
