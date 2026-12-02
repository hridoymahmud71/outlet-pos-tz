import { useState } from 'react';
import { ImageIcon, Shirt, Store, User } from 'lucide-react';
import { cn } from '@/lib/cn';

export type EntityImageKind = 'product' | 'outlet' | 'user' | 'generic';

const ICON = { product: Shirt, outlet: Store, user: User, generic: ImageIcon } as const;

interface Props {
  /** The image address. Missing or broken images show the placeholder instead. */
  src?: string | null;
  /** What the picture shows; used as the alt text. Leave empty when the name is printed next to it. */
  alt?: string;
  kind?: EntityImageKind;
  /** Size and shape, for example "size-10". Defaults to a 40px rounded square. */
  className?: string;
  /** Hide it from screen readers: use when the name is printed right beside the picture. */
  decorative?: boolean;
}

/** A soft tile with an icon for the kind of thing: shown when there is no picture, or it fails to load. */
export function ImagePlaceholder({ kind = 'generic', className, decorative }: Pick<Props, 'kind' | 'className' | 'decorative'>) {
  const Icon = ICON[kind];
  return (
    <span
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : `No ${kind === 'generic' ? '' : kind + ' '}image`.replace('  ', ' ')}
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-ui border border-border',
        'bg-gradient-to-br from-surface-2 to-surface text-muted',
        className
      )}
    >
      <Icon className="size-1/2" aria-hidden />
    </span>
  );
}

/** A picture of a product, outlet or anything else, with a placeholder for "no image yet" and "could not load". */
export function EntityImage({ src, alt = '', kind = 'generic', className, decorative }: Props) {
  // Remember which address failed, so a new address gets a fresh try.
  const [failed, setFailed] = useState<string | null>(null);

  if (!src || failed === src) return <ImagePlaceholder kind={kind} className={className} decorative={decorative} />;
  return (
    <img
      src={src}
      alt={decorative ? '' : alt}
      loading="lazy"
      onError={() => setFailed(src)}
      className={cn('size-10 shrink-0 rounded-ui border border-border object-cover', className)}
    />
  );
}
