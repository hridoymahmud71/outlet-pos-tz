import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { assignProduct, type AssignInput, type AssignmentListParams } from './api';
import { assignmentKeys, assignmentListQuery } from './queries';

export const useAssignmentList = (outletSlug: string, params: AssignmentListParams) =>
  useQuery(assignmentListQuery(outletSlug, params));

export const useAssignProduct = (outletSlug: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productSlug, ...input }: AssignInput & { productSlug: string }) =>
      assignProduct(outletSlug, productSlug, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentKeys.all });
      toast.success('Catalog updated');
    },
  });
};
