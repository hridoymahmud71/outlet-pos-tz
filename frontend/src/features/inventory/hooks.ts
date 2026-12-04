import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { posKeys } from '@/features/pos/queries';
import { toast } from '@/lib/toast';
import { adjustStock, type StockChange, type StockListParams } from './api';
import { inventoryKeys, stockListQuery } from './queries';

export const useStockList = (outletSlug: string, params: StockListParams) => useQuery(stockListQuery(outletSlug, params));

/**
 * Changes the stock or the low-stock level of one product. The till sells from this stock, so its
 * products are stale after a change: both lists are refreshed.
 */
export const useAdjustStock = (outletSlug: string, product: { slug: string; name: string }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: StockChange) => adjustStock(outletSlug, product.slug, input),
    onSuccess: (_, input) => {
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.outlet(outletSlug) });
      void queryClient.invalidateQueries({ queryKey: posKeys.outlet(outletSlug) });
      toast.success(input.change === undefined ? `Low-stock level of ${product.name} updated` : `Stock of ${product.name} updated`);
    },
  });
};
