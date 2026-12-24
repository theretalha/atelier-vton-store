import { useCallback, useEffect, useRef, useState } from "react";
import { storeConfig } from "@/config/store.config";
import { preparePhoto } from "@/lib/tryon/image";
import { type BodyAnchors, PRESET_ANCHORS } from "@/lib/tryon/placement";
import { type Avatar, deleteAvatar, loadAvatar, saveAvatar } from "@/lib/tryon/wardrobe";

const { presets, maxUploadBytes } = storeConfig.tryOn;

export interface WardrobeModel {
  /** Changes with every new photo; used to key AI results and fit adjustments. */
  id: string;
  kind: Avatar["kind"];
  presetId?: string;
  src: string;
  aspect: number;
  anchors: BodyAnchors;
  alt: string;
}

function toModel(avatar: Avatar): WardrobeModel {
  if (avatar.kind === "upload") {
    return {
      id: `upload-${avatar.savedAt}`,
      kind: "upload",
      src: URL.createObjectURL(avatar.blob),
      aspect: avatar.width / avatar.height,
      anchors: avatar.anchors,
      alt: "Your photo",
    };
  }
  const preset = presets.find((p) => p.id === avatar.presetId) ?? presets[0];
  return {
    id: preset.id,
    kind: "preset",
    presetId: preset.id,
    src: preset.src,
    aspect: 800 / 1200,
    anchors: PRESET_ANCHORS,
    alt: `${preset.label} mannequin`,
  };
}

/** The persistent "My Wardrobe" avatar: load once, then upload, pick a preset, or forget it. */
export function useWardrobe(maxWidth: number) {
  const [model, setModel] = useState<WardrobeModel | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const objectUrl = useRef<string | null>(null);

  const show = useCallback((avatar: Avatar) => {
    const next = toModel(avatar);
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = next.kind === "upload" ? next.src : null;
    setModel(next);
  }, []);

  useEffect(() => {
    let live = true;
    void loadAvatar().then((saved) => {
      if (live) show(saved ?? { kind: "preset", presetId: presets[0].id });
    });
    return () => {
      live = false;
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    };
  }, [show]);

  const upload = async (file: File) => {
    setNotice(null);
    if (file.size > maxUploadBytes) {
      return setNotice({ tone: "error", text: `That photo is over ${maxUploadBytes / 1024 / 1024} MB. Choose a smaller one.` });
    }
    setBusy(true);
    try {
      const { autoFitted, ...photo } = await preparePhoto(file, maxWidth);
      const avatar: Avatar = { kind: "upload", ...photo, savedAt: Date.now() };
      const saved = await saveAvatar(avatar);
      show(avatar);
      setNotice({
        tone: "info",
        text: !saved
          ? "This browser won't let us save the photo, so it stays only until you close the page."
          : autoFitted
            ? "Photo saved to your wardrobe on this device."
            : "Photo saved. We couldn't find your shoulders, so drag the piece into place.",
      });
    } catch {
      setNotice({ tone: "error", text: "We couldn't open that file. Use a JPG, PNG or WebP photo." });
    } finally {
      setBusy(false);
    }
  };

  const choosePreset = (presetId: string) => {
    setNotice(null);
    const avatar: Avatar = { kind: "preset", presetId };
    show(avatar);
    void saveAvatar(avatar);
  };

  const forget = async () => {
    await deleteAvatar();
    show({ kind: "preset", presetId: presets[0].id });
    setNotice({ tone: "info", text: "Your photo has been deleted from this device." });
  };

  return { model, busy, notice, upload, choosePreset, forget };
}
