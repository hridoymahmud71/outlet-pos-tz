import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { ChangeStatusDialog } from '@/features/products/components/ChangeStatusDialog';
import { ProductDetails } from '@/features/products/components/ProductDetails';
import { ProductFormDialog } from '@/features/products/components/ProductFormDialog';
import { ProductHeader } from '@/features/products/components/ProductHeader';
import { useProduct } from '@/features/products/hooks';
import { usePageTitle } from '@/hooks/usePageTitle';
import { ErrorState, LoadingState } from '@/components/common/PageStates';
import { useProductDetailPage } from './productDetail.context';
import { ProductDetailProvider } from './ProductDetailProvider';

export function ProductDetailPage() {
  return (
    <ProductDetailProvider>
      <ProductDetailContent />
    </ProductDetailProvider>
  );
}

/** Loads the product and decides what to show; wires the page context to the feature components. */
function ProductDetailContent() {
  const { productSlug, dialog, openEdit, openStatus, closeDialog } = useProductDetailPage();
  const product = useProduct(productSlug);
  usePageTitle(product.data?.name ?? 'Product');

  if (product.isPending) return <LoadingState label="Loading product" />;
  if (product.isError) {
    return (
      <div>
        <Link to="/hq/products" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="size-4" /> All products
        </Link>
        <ErrorState error={product.error} onRetry={() => void product.refetch()} />
      </div>
    );
  }
  return (
    <div>
      <ProductHeader product={product.data} onEdit={openEdit} onChangeStatus={openStatus} />
      <ProductDetails product={product.data} />
      <ProductFormDialog open={dialog.kind === 'edit'} product={product.data} onClose={closeDialog} />
      <ChangeStatusDialog product={dialog.kind === 'status' ? product.data : null} onClose={closeDialog} />
    </div>
  );
}
