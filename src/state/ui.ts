import { createStore } from '../lib/store';

export const paletteStore = createStore(false);
export const openPalette = (): void => paletteStore.set(true);
export const closePalette = (): void => paletteStore.set(false);

/** True once the service worker has saved the app for offline use. */
export const offlineReadyStore = createStore(false);

export const contentsSheetStore = createStore(false);
export const openContentsSheet = (): void => contentsSheetStore.set(true);
export const closeContentsSheet = (): void => contentsSheetStore.set(false);

/**
 * The tool page open now (its address, which may be an old alias, and its id) and its subject, set by the page once its tool is known. The contents show
 * that subject, with the tool marked, without putting the tool registry on the first load.
 */
export const openToolStore = createStore<{ path: string; id: string; subject: import('../data/types').SubjectId } | null>(null);
