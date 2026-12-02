import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useProductsPage } from '@/pages/ProductsPage/products.context';

describe('useProductsPage', () => {
  it('throws when used outside the products page provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useProductsPage())).toThrow(/ProductsProvider/);
  });
});
