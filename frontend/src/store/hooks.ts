import { useDispatch, useSelector } from 'react-redux';
import { hasAny } from '@/lib/permissions';
import type { AppDispatch, RootState } from '.';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

/** can('pos.sell') or can(['sales.view', 'sales.void']) = holds any of them. */
export const useCan = () => {
  const permissions = useAppSelector((state) => state.auth.permissions);
  return (required?: string | readonly string[]) => hasAny(permissions, required);
};
