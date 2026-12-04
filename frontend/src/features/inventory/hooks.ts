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
    onSuccess: (stock, input) => {
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.outlet(outletSlug) });
      void queryClient.invalidateQueries({ queryKey: posKeys.outlet(outletSlug) });
      toast.success(input.change === undefined ? `Low-stock level of ${product.name} updated` : `Stock of ${product.name} updated`);
      // Saved, but the result needs attention: the product is out of stock or at or below its low-stock level.
      if (stock.quantity === 0) toast.warning(`${product.name} is now out of stock.`, { key: `low-${product.slug}` });
      else if (stock.low_stock) toast.warning(`${product.name} is low: only ${stock.quantity} left.`, { key: `low-${product.slug}` });
    },
  });
};
