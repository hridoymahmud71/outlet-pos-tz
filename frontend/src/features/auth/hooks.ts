import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { toApiError } from '@/lib/errors';
import { queryClient } from '@/lib/queryClient';
import { toast } from '@/lib/toast';
import { logout as clearSession, setSession } from '@/store/authSlice';
import { useAppDispatch } from '@/store/hooks';
import { login, logout, type LoginInput } from './api';

/** Signs in and stores the session. Navigation is left to the caller. */
export const useLogin = () => {
  const dispatch = useAppDispatch();
  return useMutation({
    mutationFn: (input: LoginInput) => login(input),
    onSuccess: (session) => {
      dispatch(setSession(session));
      toast.success(`Signed in. Welcome, ${session.user.name.split(' ')[0]}.`);
    },
  });
};

/** Returns a function that signs out on the server (best effort), clears local state and goes to /login. */
export const useSignOut = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  return async () => {
    let serverUnreachable = false;
    try {
      await logout();
    } catch (error) {
      // The token may already be invalid (that is fine); signing out locally is still right.
      serverUnreachable = toApiError(error).status === 0;
    }
    dispatch(clearSession());
    await navigate({ to: '/login', search: {} });
    // Only after leaving the signed-in pages, so they do not refetch into an empty cache mid-navigation.
    queryClient.clear();
    if (serverUnreachable) {
      toast.info('Signed out on this device. The server could not be reached, so the session there ends when it expires.');
    } else {
      toast.success('Signed out.');
    }
  };
};
