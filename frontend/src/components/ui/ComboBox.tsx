/**
 * Adapted from Sera UI "Combo Box" (MIT, https://github.com/seraui/seraui).
 * Kept: type to filter, arrow keys, Enter, Escape, clear button, click outside to close.
 * Changes: controlled (the page owns the chosen value, so it can live in the URL), a label like our other fields,
 * theme tokens instead of fixed colours, ids from useId, lucide icons, and the text snaps back to the chosen value on blur.
 */
import { useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface Props {
  label: string;
  options: readonly string[];
  /** The chosen option, or undefined for "nothing chosen". */
  value?: string;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
  className?: string;
}

export function ComboBox({ label, options, value, onChange, placeholder = 'All', className }: Props) {
  const base = useId();
  const inputId = `${base}-input`;
  const listId = `${base}-list`;
  const optionId = (index: number) => `${base}-option-${index}`;

  const [text, setText] = useState(value ?? '');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);

  // The value can change from outside (back button, a reset): show it.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setText(value ?? '');
  }

  const needle = text.trim().toLowerCase();
  // Right after a choice the box shows the whole list, so the user can switch to another option.
  const filtered = value !== undefined && text === value ? options : options.filter((o) => o.toLowerCase().includes(needle));

  const choose = (option: string) => {
    setText(option);
    setOpen(false);
    setHighlighted(-1);
    onChange(option);
  };

  const clear = () => {
    setText('');
    setOpen(false);
    setHighlighted(-1);
    onChange(undefined);
  };

  const move = (step: 1 | -1) => {
    if (filtered.length === 0) return;
    const next = (highlighted + step + filtered.length) % filtered.length;
    setHighlighted(next);
    optionRefs.current[next]?.scrollIntoView?.({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' && open && highlighted >= 0) {
      event.preventDefault();
      choose(filtered[highlighted]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      setHighlighted(-1);
    }
  };

  // Leaving the whole control: close, and show the chosen value again (typed text that matched nothing is dropped).
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setOpen(false);
    setHighlighted(-1);
    setText(value ?? '');
  };

  return (
    <div className={cn('relative', className)} onBlur={onBlur}>
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type="text"
          role="combobox"
          className="input pr-16"
          placeholder={placeholder}
          value={text}
          autoComplete="off"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={highlighted >= 0 ? optionId(highlighted) : undefined}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
            setHighlighted(-1);
            if (event.target.value === '') onChange(undefined);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <div className="absolute inset-y-0 right-1 flex items-center">
          {value !== undefined && (
            <button
              type="button"
              aria-label={`Clear ${label}`}
              className="rounded p-1 text-muted hover:text-foreground"
              onClick={clear}
            >
              <X className="size-4" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Show ${label} options`}
            className="rounded p-1 text-muted hover:text-foreground"
            onClick={() => setOpen((current) => !current)}
          >
            <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
          </button>
        </div>
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-ui border border-border bg-surface py-1 shadow-lg"
        >
          {filtered.length === 0 ? (
            <li role="status" className="px-3 py-2 text-sm text-muted">
              No matches
            </li>
          ) : (
            filtered.map((option, index) => (
              <li
                key={option}
                id={optionId(index)}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                role="option"
                aria-selected={option === value}
                // mousedown, not click: the input would lose focus first and close the list.
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(option);
                }}
                onMouseEnter={() => setHighlighted(index)}
                className={cn(
                  'cursor-pointer px-3 py-2 text-sm',
                  index === highlighted ? 'bg-primary/10 text-foreground' : 'text-foreground hover:bg-surface-2',
                  option === value && 'font-medium'
                )}
              >
                {option}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
