import { Plus } from 'lucide-react';
import { useDebouncedField } from '@/hooks/useDebouncedField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { USER_ACTIVE_FILTERS, type UserFilters } from '../schemas';

interface Props {
  filters: UserFilters;
  onFilters: (patch: Partial<UserFilters>) => void;
  onCreate: () => void;
  /** The page heading and the create button; head office says Users, an outlet says Staff. */
  title?: string;
  newLabel?: string;
}

/** Search and active filter plus the "new user" action. */
export function UsersToolbar({ filters, onFilters, onCreate, title = 'Users', newLabel = 'New user' }: Props) {
  const [searchText, setSearchText] = useDebouncedField(filters.search, (search) => onFilters({ search }));

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="page-title">{title}</h2>
        <Button onClick={onCreate}>
          <Plus className="size-4" /> {newLabel}
        </Button>
      </div>

      <div className="toolbar">
        <div className="min-w-48 flex-1">
          <label htmlFor="user-search" className="field-label">
            Search
          </label>
          <input
            id="user-search"
            type="search"
            className="input"
            placeholder="Name, username or email"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <Select
          label="Access"
          className="w-44"
          value={filters.is_active ?? ''}
          onChange={(event) =>
            onFilters({ is_active: USER_ACTIVE_FILTERS.find((value) => value === event.target.value) })
          }
        >
          <option value="">All users</option>
          <option value="yes">Active</option>
          <option value="no">Deactivated</option>
        </Select>
      </div>
    </>
  );
}
