import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import type { OutletStatus } from '@/types/api';
import {
  appointManager,
  changeOutletStatus,
  createOutlet,
  removeManager,
  renameOutlet,
  type AppointManagerInput,
  type CreateOutletInput,
  type OutletListParams,
} from './api';
import { managersQuery, outletKeys, outletListQuery, outletQuery } from './queries';
import { OUTLET_STATUS_LABEL } from './status';

export const useOutletList = (params: OutletListParams) => useQuery(outletListQuery(params));
export const useOutlet = (slug: string) => useQuery(outletQuery(slug));
export const useManagers = (slug: string) => useQuery(managersQuery(slug));

/** Refreshes every cached outlet query (lists, details, managers) after a change. */
const useRefreshOutlets = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: outletKeys.all });
};

export const useCreateOutlet = () => {
  const refresh = useRefreshOutlets();
  return useMutation({
    mutationFn: (input: CreateOutletInput) => createOutlet(input),
    onSuccess: () => {
      void refresh();
      toast.success('Outlet created');
    },
  });
};

export const useRenameOutlet = (slug: string) => {
  const refresh = useRefreshOutlets();
  return useMutation({
    mutationFn: (name: string) => renameOutlet(slug, name),
    onSuccess: () => {
      void refresh();
      toast.success('Outlet renamed');
    },
  });
};

export const useChangeOutletStatus = (outlet: { slug: string; name: string }) => {
  const refresh = useRefreshOutlets();
  return useMutation({
    mutationFn: (status: OutletStatus) => changeOutletStatus(outlet.slug, status),
    onSuccess: (_, status) => {
      void refresh();
      toast.success(`${outlet.name} is now ${OUTLET_STATUS_LABEL[status].toLowerCase()}`);
    },
  });
};

export const useAppointManager = (slug: string) => {
  const refresh = useRefreshOutlets();
  return useMutation({
    mutationFn: (input: AppointManagerInput) => appointManager(slug, input),
    onSuccess: () => {
      void refresh();
      toast.success('Manager appointed');
    },
  });
};

export const useRemoveManager = (slug: string) => {
  const refresh = useRefreshOutlets();
  return useMutation({
    mutationFn: (username: string) => removeManager(slug, username),
    onSuccess: () => {
      void refresh();
      toast.success('Manager removed');
    },
  });
};
