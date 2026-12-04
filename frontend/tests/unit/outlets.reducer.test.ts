import { describe, expect, it } from 'vitest';
import { initialOutletsState, outletsReducer } from '@/pages/OutletsPage/outlets.reducer';
import {
  initialOutletDetailState,
  outletDetailReducer,
} from '@/pages/OutletDetailPage/outletDetail.reducer';
import type { Outlet, OutletAssignment, StaffUser } from '@/types/api';

const outlet = { slug: 'gulshan', name: 'Gulshan' } as Outlet;
const manager = { username: 'gm' } as StaffUser;
const assignment = { product_slug: 'tee' } as OutletAssignment;

describe('outletsReducer', () => {
  it('opens each dialog and closes it again', () => {
    expect(outletsReducer(initialOutletsState, { type: 'create' }).dialog).toEqual({ kind: 'create' });
    const renaming = outletsReducer(initialOutletsState, { type: 'rename', outlet });
    expect(renaming.dialog).toEqual({ kind: 'rename', outlet });
    expect(outletsReducer(renaming, { type: 'status', outlet }).dialog).toEqual({ kind: 'status', outlet });
    expect(outletsReducer(renaming, { type: 'close' })).toEqual(initialOutletsState);
  });

  it('returns the same state when closing while already closed', () => {
    expect(outletsReducer(initialOutletsState, { type: 'close' })).toBe(initialOutletsState);
  });
});

describe('outletDetailReducer', () => {
  it('opens each dialog and closes it again', () => {
    expect(outletDetailReducer(initialOutletDetailState, { type: 'rename' }).dialog).toEqual({ kind: 'rename' });
    expect(outletDetailReducer(initialOutletDetailState, { type: 'status' }).dialog).toEqual({ kind: 'status' });
    expect(outletDetailReducer(initialOutletDetailState, { type: 'appoint' }).dialog).toEqual({ kind: 'appoint' });
    expect(outletDetailReducer(initialOutletDetailState, { type: 'remove', manager }).dialog).toEqual({
      kind: 'remove',
      manager,
    });
    expect(outletDetailReducer(initialOutletDetailState, { type: 'assign' }).dialog).toEqual({ kind: 'assign' });
    const editing = outletDetailReducer(initialOutletDetailState, { type: 'editAssignment', assignment });
    expect(editing.dialog).toEqual({ kind: 'editAssignment', assignment });
    expect(outletDetailReducer(editing, { type: 'close' })).toEqual(initialOutletDetailState);
  });

  it('returns the same state when closing while already closed', () => {
    expect(outletDetailReducer(initialOutletDetailState, { type: 'close' })).toBe(initialOutletDetailState);
  });
});
