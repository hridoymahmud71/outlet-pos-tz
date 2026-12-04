/** Is what was typed a price of nothing (0, 0.0, 0.00)? Empty or invalid text is not: the form reports that itself. */
export const isZeroPrice = (value: string | undefined | null): boolean => {
  const text = (value ?? '').trim();
  return /^\d{1,10}(\.\d{1,2})?$/.test(text) && Number(text) === 0;
};
