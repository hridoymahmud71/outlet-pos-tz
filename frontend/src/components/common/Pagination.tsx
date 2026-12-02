import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PageMeta } from '@/types/api';
import { Button } from '@/components/ui/Button';

interface Props {
  meta: PageMeta;
  onPage: (page: number) => void;
}

export function Pagination({ meta, onPage }: Props) {
  const { currentPage, totalPages, totalItems } = meta;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2 pt-3 text-sm">
      <span className="text-muted">
        {totalItems} {totalItems === 1 ? 'item' : 'items'} · page {currentPage} of {totalPages}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={currentPage <= 1} onClick={() => onPage(currentPage - 1)}>
          <ChevronLeft className="size-4" /> Previous
        </Button>
        <Button variant="secondary" disabled={currentPage >= totalPages} onClick={() => onPage(currentPage + 1)}>
          Next <ChevronRight className="size-4" />
        </Button>
      </div>
    </nav>
  );
}
