import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import type { ProductStatus } from '@/types/api';
import { changeProductStatus, createProduct, updateProduct, type ProductInput, type ProductListParams } from './api';
import { categoriesQuery, productKeys, productListQuery, productQuery } from './queries';
import { PRODUCT_STATUS_LABEL } from './status';

export const useProductList = (params: ProductListParams) => useQuery(productListQuery(params));
export const useProduct = (slug: string) => useQuery(productQuery(slug));
/** The categories in use, for the filter. */
export const useProductCategories = () => useQuery(categoriesQuery);

/** Refreshes every cached product list after a change. */
const useRefreshProducts = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: productKeys.all });
};

export const useCreateProduct = () => {
  const refresh = useRefreshProducts();
  return useMutation({
    mutationFn: (input: ProductInput) => createProduct(input),
    onSuccess: () => {
      void refresh();
      toast.success('Product created');
    },
  });
};

export const useUpdateProduct = (slug: string) => {
  const refresh = useRefreshProducts();
  return useMutation({
    mutationFn: (input: Omit<ProductInput, 'sku' | 'status'>) => updateProduct(slug, input),
    onSuccess: () => {
      void refresh();
      toast.success('Product updated');
    },
  });
};

export const useChangeProductStatus = (product: { slug: string; name: string }) => {
  const refresh = useRefreshProducts();
  return useMutation({
    mutationFn: (status: ProductStatus) => changeProductStatus(product.slug, status),
    onSuccess: (_, status) => {
      void refresh();
      toast.success(`${product.name} is now ${PRODUCT_STATUS_LABEL[status].toLowerCase()}`);
    },
  });
};
