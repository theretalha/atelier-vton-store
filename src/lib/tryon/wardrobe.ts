import { del, get, set } from "idb-keyval";
import type { BodyAnchors } from "./placement";

/** The shopper's saved "My Wardrobe" model. Lives in IndexedDB on their device only. */
export type Avatar =
  | { kind: "preset"; presetId: string }
  | { kind: "upload"; blob: Blob; width: number; height: number; anchors: BodyAnchors; savedAt: number };

const KEY = "atelier:wardrobe:avatar";

// Every call tolerates a blocked IndexedDB (private mode, embedded browsers): the studio then
// keeps the photo for the session only.
export const loadAvatar = async (): Promise<Avatar | null> => {
  try {
    return (await get<Avatar>(KEY)) ?? null;
  } catch {
    return null;
  }
};

export const saveAvatar = async (avatar: Avatar): Promise<boolean> => {
  try {
    await set(KEY, avatar);
    return true;
  } catch {
    return false;
  }
};

export const deleteAvatar = async (): Promise<void> => {
  try {
    await del(KEY);
  } catch {}
};
