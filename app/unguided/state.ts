import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { EMPTY_FORM, type InterestForm } from './schema';

/** The interest currently being edited (draft survives reloads). */
export const formAtom = atomWithStorage<InterestForm>(
  'unguided-form',
  EMPTY_FORM
);

/** True if a file with formAtom's sourceId already exists on disk. */
export const existsOnDiskAtom = atomWithStorage<boolean>(
  'unguided-exists',
  false
);

/** User typed their own source id, so stop auto-deriving it from name. */
export const sourceIdTouchedAtom = atomWithStorage<boolean>(
  'unguided-sid-touched',
  false
);

/** Serialized form+geometry at last load/save; used for dirty check. */
export const savedSnapshotAtom = atomWithStorage<string>(
  'unguided-snapshot',
  ''
);

export const showErrorsAtom = atom(false);
export const savingAtom = atom(false);
