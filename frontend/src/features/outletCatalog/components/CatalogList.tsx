import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/PageStates';
import { Pagination } from '@/components/common/Pagination';
import type { OutletAssignment } from '@/types/api';
import { useAssignmentList } from '../hooks';
import { CatalogTable } from './CatalogTable';

interface Props {
  outletSlug: string;
  onEdit: (assignment: OutletAssignment) => void;
}

/** The outlet's assigned products. The page number is local: it is not worth a URL on a tab. */
export function CatalogList({ outletSlug, onEdit }: Props) {
  const [page, setPage] = useState(1);
  const assignments = useAssignmentList(outletSlug, { page, limit: 20 });

  if (assignments.isPending) return <LoadingState label="Loading catalog" />;
  if (assignments.isError) return <ErrorState error={assignments.error} onRetry={() => void assignments.refetch()} />;
  if (assignments.data.items.length === 0) {
    return <EmptyState title="No products assigned">Assign products so this outlet can sell them.</EmptyState>;
  }
  return (
    <>
      <CatalogTable assignments={assignments.data.items} onEdit={onEdit} />
      <Pagination meta={assignments.data.meta} onPage={setPage} />
    </>
  );
}
