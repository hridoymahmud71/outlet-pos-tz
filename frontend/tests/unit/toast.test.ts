import { act, renderHook } from '@testing-library/react';
import { toast, useToasts } from '@/lib/toast';

afterEach(() => toast.clear());

describe('toast with a key', () => {
  it('shows again in place: one card, same id, newest message', () => {
    const { result } = renderHook(() => useToasts());
    act(() => toast.error('Cannot reach the server', { key: 'network' }));
    const first = result.current[0];
    act(() => toast.error('Cannot reach the server (again)', { key: 'network' }));
    expect(result.current).toHaveLength(1);
    expect(result.current[0].id).toBe(first.id);
    expect(result.current[0].message).toBe('Cannot reach the server (again)');
    expect(result.current[0].stamp).toBe(first.stamp + 1);
  });

  it('stacks messages that have no key or another key', () => {
    const { result } = renderHook(() => useToasts());
    act(() => {
      toast.info('one');
      toast.info('two');
      toast.info('three', { key: 'k' });
    });
    expect(result.current).toHaveLength(3);
  });
});
