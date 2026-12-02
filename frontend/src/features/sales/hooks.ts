import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { posKeys } from '@/features/pos/queries';
import { voidSale, type SaleListParams } from './api';
import { saleKeys, saleListQuery, saleQuery } from './queries';

export const useSaleList = (outletSlug: string, params: SaleListParams) => useQuery(saleListQuery(outletSlug, params));
export const useSale = (outletSlug: string, receiptNo: number) => useQuery(saleQuery(outletSlug, receiptNo));

/**
 * Voids a sale. The stock goes back, so the till's products and the reports are stale too:
 * everything that depends on this outlet's sales is refreshed.
 */
export const useVoidSale = (outletSlug: string, receiptNo: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => voidSale(outletSlug, receiptNo, reason),
    onSuccess: (sale) => {
      void queryClient.invalidateQueries({ queryKey: saleKeys.outlet(outletSlug) });
      void queryClient.invalidateQueries({ queryKey: posKeys.outlet(outletSlug) });
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      toast.success(`Sale ${sale.receipt_code} voided`);
    },
  });
};
