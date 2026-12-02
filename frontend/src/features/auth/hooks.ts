import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { queryClient } from '@/lib/queryClient';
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
    },
  });
};

/** Returns a function that signs out on the server (best effort), clears local state and goes to /login. */
export const useSignOut = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  return async () => {
    try {
      await logout();
    } catch {
      // The token may already be invalid; signing out locally is still right.
    }
    dispatch(clearSession());
    await navigate({ to: '/login', search: {} });
    // Only after leaving the signed-in pages, so they do not refetch into an empty cache mid-navigation.
    queryClient.clear();
  };
};
