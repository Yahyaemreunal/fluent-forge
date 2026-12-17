import { LocalStorageRepository } from './localStorageAdapter';
import type { DataRepository } from './repository';

export type StorageBackend = 'local' | 'supabase';

let activeRepository: DataRepository | null = null;

/**
 * Returns the singleton application DataRepository.
 * To migrate to Supabase later, implement `SupabaseRepository implements DataRepository`
 * and switch the backend factory here.
 */
export function getRepository(backend: StorageBackend = 'local'): DataRepository {
  if (activeRepository) {
    return activeRepository;
  }

  if (backend === 'supabase') {
    throw new Error(
      'SupabaseRepository is not configured yet. Provide Supabase credentials and adapter.'
    );
  }

  activeRepository = new LocalStorageRepository();
  return activeRepository;
}

export type { AppBackupPayload, DataRepository, ListSRSCardsOptions } from './repository';
export { DEFAULT_APP_SETTINGS, LocalStorageRepository } from './localStorageAdapter';
