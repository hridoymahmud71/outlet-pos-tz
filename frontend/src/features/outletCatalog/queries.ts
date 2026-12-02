import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { listAssignments, type AssignmentListParams } from './api';

export const assignmentKeys = {
  all: ['outlet-assignments'] as const,
  list: (outletSlug: string, params: AssignmentListParams) =>
    [...assignmentKeys.all, outletSlug, params] as const,
};

export const assignmentListQuery = (outletSlug: string, params: AssignmentListParams) =>
  queryOptions({
    queryKey: assignmentKeys.list(outletSlug, params),
    queryFn: () => listAssignments(outletSlug, params),
    placeholderData: keepPreviousData,
  });
