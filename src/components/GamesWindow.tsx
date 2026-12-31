import React, { useEffect, useState } from "react";
import type { GameEntry, GameStatus } from "../types";
import { CloseIcon, GamesIcon, PlusIcon } from "./Icons";
import { checkGamePath, launchGame, pickGameFile, pickImageFile, resolveMediaSrc } from "../api";

interface Props {
  games: GameEntry[];
  onUpdateGames: (games: GameEntry[]) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const GamesWindow: React.FC<Props> = ({ games, onUpdateGames, onNotify, onClose }) => {
  const [statuses, setStatuses] = useState<Record<string, GameStatus>>({});
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [exePath, setExePath] = useState("");
  const [cover, setCover] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all(
      games.map(async (g) => {
        const st = await checkGamePath(g.exePath).catch(() => ({
          ready: false,
          driveMissing: false,
          resolvedPath: g.exePath,
          message: "Unable to verify path",
        }));
        return [g.id, st] as const;
      })
    ).then((pairs) => {
      if (!active) return;
      const map: Record<string, GameStatus> = {};
      for (const [id, st] of pairs) map[id] = st;
      setStatuses(map);
    });
    return () => {
      active = false;
    };
  }, [games]);

  const handleLaunch = async (game: GameEntry) => {
    const st = await checkGamePath(game.exePath);
    setStatuses((prev) => ({ ...prev, [game.id]: st }));
    if (!st.ready) {
      onNotify(`${game.title}: ${st.message}`);
      return;
    }
    try {
      await launchGame(game.exePath);
      onNotify(`Launching ${game.title}...`);
    } catch (err) {
      onNotify(String(err));
    }
  };

  const handleAddGame = () => {
    if (!title.trim() || !exePath.trim()) return;
    const entry: GameEntry = {
      id: `game-${Date.now()}`,
      title: title.trim(),
      exePath: exePath.trim(),
      cover: cover.trim() || "/assets/cover-custom.jpg",
      badge: title.trim().slice(0, 2).toUpperCase(),
    };
    onUpdateGames([...games, entry]);
    setTitle("");
    setExePath("");
    setCover("");
    setAdding(false);
  };

  const renderBadge = (badge: string) => {
    if (badge === "gtav") return "V";
    if (badge === "roblox") return "◆";
    return badge || "▶";
  };

  return (
    <section className="glass-window" aria-label="Games">
      <div className="window-header">
        <div className="window-title-group">
          <GamesIcon size={24} />
          <h1 className="window-title">Games</h1>
        </div>
        <div className="window-actions">
          <button className="glass-btn" onClick={() => setAdding(true)}>
            <PlusIcon size={14} /> Add game
          </button>
          <button className="close-btn" onClick={onClose} aria-label="Close Games">
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="window-body">
        <div className="games-grid">
          {games.map((game) => {
            const st = statuses[game.id];
            const warn = st && !st.ready;
            return (
              <div
                key={game.id}
                className="game-tile"
                onClick={() => handleLaunch(game)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && handleLaunch(game)}
              >
                <img
                  className="game-cover"
                  src={resolveMediaSrc(game.cover || "/assets/cover-custom.jpg")}
                  alt={game.title}
                />
                <div className="game-overlay">
                  <div className="game-top-row">
                    {warn ? (
                      <span className="game-status-pill game-status-pill--warn">{st.message}</span>
                    ) : (
                      <span />
                    )}
                    <button
                      className="game-remove-btn"
                      title="Remove game"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateGames(games.filter((g) => g.id !== game.id));
                      }}
                    >
                      <CloseIcon size={12} />
                    </button>
                  </div>
                  <div className="game-bottom-row">
                    <span className="game-title">{game.title}</span>
                    <span className="game-badge">{renderBadge(game.badge)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {adding && (
        <div className="sheet-backdrop" onClick={() => setAdding(false)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">Add Game</div>
            <label className="field-label">
              Game Title
              <input
                className="glass-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Escape the Exam Hall"
                autoFocus
              />
            </label>
            <label className="field-label">
              Executable or Shortcut (.exe / .lnk)
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="glass-input"
                  value={exePath}
                  onChange={(e) => setExePath(e.target.value)}
                  placeholder="C:\Games\MyGame.exe"
                />
                <button
                  className="glass-btn"
                  type="button"
                  onClick={async () => {
                    const picked = await pickGameFile();
                    if (picked) setExePath(picked);
                  }}
                >
                  Browse
                </button>
              </div>
            </label>
            <label className="field-label">
              Cover Image (optional)
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="glass-input"
                  value={cover}
                  onChange={(e) => setCover(e.target.value)}
                  placeholder="Leave blank for default cover"
                />
                <button
                  className="glass-btn"
                  type="button"
                  onClick={async () => {
                    const picked = await pickImageFile();
                    if (picked) setCover(picked);
                  }}
                >
                  Browse
                </button>
              </div>
            </label>
            <div className="sheet-actions">
              <button className="glass-btn" onClick={() => setAdding(false)}>
                Cancel
              </button>
              <button className="glass-btn glass-btn--primary" onClick={handleAddGame}>
                Add Game
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
