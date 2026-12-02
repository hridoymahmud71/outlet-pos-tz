import { useEffect, useRef, useState } from 'react';
import { useDebounce } from './useDebounce';

/**
 * A text box whose value is written to the URL only after the user stops typing.
 * Returns the live text for the input; commit gets the trimmed value (undefined when empty).
 */
export function useDebouncedField(
  urlValue: string | undefined,
  commit: (value: string | undefined) => void,
  delayMs = 300
) {
  const [text, setText] = useState(urlValue ?? '');
  const debounced = useDebounce(text, delayMs);
  const latest = useRef({ urlValue, commit });
  useEffect(() => {
    latest.current = { urlValue, commit };
  });
  useEffect(() => {
    const next = debounced.trim() || undefined;
    if (next !== latest.current.urlValue) latest.current.commit(next);
  }, [debounced]);
  return [text, setText] as const;
}
