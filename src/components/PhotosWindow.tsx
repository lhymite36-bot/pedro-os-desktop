import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PhotoItem } from "../types";
import { CloseIcon, HeartIcon, PhotosIcon, PlusIcon } from "./Icons";
import { listPhotos, pickFolder, resolveMediaSrc } from "../api";

interface Props {
  photoFolders: string[];
  favouritePhotos: string[];
  onUpdateFolders: (folders: string[]) => void;
  onUpdateFavourites: (favs: string[]) => void;
  onClose: () => void;
}

export const PhotosWindow: React.FC<Props> = ({
  photoFolders,
  favouritePhotos,
  onUpdateFolders,
  onUpdateFavourites,
  onClose,
}) => {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "favourites">("all");
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);
  const dragStartX = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listPhotos(photoFolders)
      .then((items) => {
        if (active) setPhotos(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [photoFolders]);

  const favSet = useMemo(() => new Set(favouritePhotos), [favouritePhotos]);
  const visiblePhotos = useMemo(
    () => (tab === "favourites" ? photos.filter((p) => favSet.has(p.path)) : photos),
    [photos, tab, favSet]
  );

  const toggleFav = (path: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (favSet.has(path)) {
      onUpdateFavourites(favouritePhotos.filter((p) => p !== path));
    } else {
      onUpdateFavourites([...favouritePhotos, path]);
    }
  };

  useEffect(() => {
    if (viewerIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setViewerIdx(null);
      } else if (e.key === "ArrowRight") {
        setViewerIdx((i) => (i === null ? null : (i + 1) % visiblePhotos.length));
      } else if (e.key === "ArrowLeft") {
        setViewerIdx((i) =>
          i === null ? null : (i - 1 + visiblePhotos.length) % visiblePhotos.length
        );
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [viewerIdx, visiblePhotos.length]);

  const activePhoto = viewerIdx !== null ? visiblePhotos[viewerIdx] : null;

  return (
    <section className="glass-window" aria-label="Photos">
      <div className="window-header">
        <div className="window-title-group">
          <PhotosIcon size={24} />
          <h1 className="window-title">Photos</h1>
          <div className="photos-tabs" style={{ marginLeft: 8 }}>
            <button
              className={`photos-tab ${tab === "all" ? "photos-tab--active" : ""}`}
              onClick={() => setTab("all")}
            >
              All ({photos.length})
            </button>
            <button
              className={`photos-tab ${tab === "favourites" ? "photos-tab--active" : ""}`}
              onClick={() => setTab("favourites")}
            >
              Favourites ({photos.filter((p) => favSet.has(p.path)).length})
            </button>
          </div>
        </div>

        <div className="window-actions">
          <button
            className="glass-btn"
            onClick={async () => {
              const dir = await pickFolder();
              if (dir && !photoFolders.includes(dir)) {
                onUpdateFolders([...photoFolders, dir]);
              }
            }}
          >
            <PlusIcon size={14} /> Add folder
          </button>
          <button className="close-btn" onClick={onClose} aria-label="Close Photos">
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="window-body">
        {loading ? (
          <div style={{ textAlign: "center", padding: 60, color: "var(--text-secondary)" }}>
            Loading your photos...
          </div>
        ) : visiblePhotos.length === 0 ? (
          <div style={{ textAlign: "center", padding: 60, color: "var(--text-secondary)" }}>
            {tab === "favourites"
              ? "No favourite photos yet. Click the heart on any photo to save it here."
              : "No photos found in Pictures yet. Click Add folder to include another folder."}
          </div>
        ) : (
          <div className="photos-grid">
            {visiblePhotos.map((photo, idx) => {
              const isFav = favSet.has(photo.path);
              return (
                <div
                  key={photo.path}
                  className="photo-card"
                  onClick={() => setViewerIdx(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && setViewerIdx(idx)}
                >
                  <img
                    className="photo-thumb"
                    src={photo.previewUrl || resolveMediaSrc(photo.path)}
                    alt={photo.name}
                    loading="lazy"
                    decoding="async"
                  />
                  <button
                    className={`photo-fav-btn ${isFav ? "photo-fav-btn--active" : ""}`}
                    onClick={(e) => toggleFav(photo.path, e)}
                    aria-label={isFav ? "Remove favourite" : "Add favourite"}
                  >
                    <HeartIcon filled={isFav} size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activePhoto && viewerIdx !== null && (
        <div
          className="lightbox-backdrop"
          onClick={() => setViewerIdx(null)}
          onPointerDown={(e) => {
            dragStartX.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (dragStartX.current === null) return;
            const dx = e.clientX - dragStartX.current;
            dragStartX.current = null;
            if (dx < -50) setViewerIdx((viewerIdx + 1) % visiblePhotos.length);
            if (dx > 50) setViewerIdx((viewerIdx - 1 + visiblePhotos.length) % visiblePhotos.length);
          }}
        >
          <img
            className="lightbox-img"
            src={activePhoto.previewUrl || resolveMediaSrc(activePhoto.path)}
            alt={activePhoto.name}
            onClick={(e) => e.stopPropagation()}
          />
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <button
              className="glass-btn"
              onClick={() =>
                setViewerIdx((viewerIdx - 1 + visiblePhotos.length) % visiblePhotos.length)
              }
            >
              ← Prev
            </button>
            <span style={{ color: "var(--text-secondary)" }}>
              {activePhoto.name} ({viewerIdx + 1}/{visiblePhotos.length})
            </span>
            <button
              className="glass-btn"
              onClick={() => toggleFav(activePhoto.path)}
            >
              <HeartIcon filled={favSet.has(activePhoto.path)} size={14} />
            </button>
            <button
              className="glass-btn"
              onClick={() => setViewerIdx((viewerIdx + 1) % visiblePhotos.length)}
            >
              Next →
            </button>
            <button className="close-btn" onClick={() => setViewerIdx(null)} aria-label="Close viewer">
              <CloseIcon size={14} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
