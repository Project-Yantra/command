import React from 'react';
import { GLOBAL_SDK_TILES } from '../data/seedData';
import { AttachedSdkTile } from '../types/command';
import { Plus, Check, Trash2, X } from 'lucide-react';

interface SdkPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  attachedTiles: AttachedSdkTile[];
  onToggleTile: (tileId: string) => void;
  onUpdateComment: (tileId: string, comment: string) => void;
}

export const SdkPalette: React.FC<SdkPaletteProps> = ({
  isOpen,
  onClose,
  attachedTiles,
  onToggleTile,
  onUpdateComment,
}) => {
  if (!isOpen) return null;

  const attachedMap = new Map(attachedTiles.map((t) => [t.tileId, t]));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-masi/45 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-rudraksha/30 bg-shweta shadow-2xl">
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div>
            <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
              YANTRA OS TOOLBOX • SELECT / DESELECT
            </p>
            <h3 className="font-serif text-xl font-semibold text-masi">
              9-Tile SDK Drawer ({attachedTiles.length}/9 Included)
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-rudraksha hover:bg-shweta"
            aria-label="Close SDK Drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {GLOBAL_SDK_TILES.map((tile) => {
            const attached = attachedMap.get(tile.id);
            return (
              <div
                key={tile.id}
                className={`rounded border p-3 transition ${
                  attached
                    ? 'border-l-4 border-sage bg-sage/10 shadow-sm'
                    : 'border-rudraksha/20 bg-vibhuti/55 opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-telemetry text-[10px] font-bold text-rudraksha">
                        [{tile.order}]
                      </span>
                      <span className="font-serif text-base font-semibold text-masi">
                        {tile.name}
                      </span>
                      {attached ? (
                        <span className="rounded bg-sage px-1.5 py-0.5 font-telemetry text-[9px] font-bold text-shweta">
                          ✓ INCLUDED
                        </span>
                      ) : (
                        <span className="rounded bg-shweta px-1.5 py-0.5 font-telemetry text-[9px] uppercase text-rudraksha border border-rudraksha/20">
                          {tile.module}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-masi/80">{tile.pinnedContract}</p>
                  </div>

                  <button
                    onClick={() => onToggleTile(tile.id)}
                    className={`shrink-0 rounded border px-2 py-1 font-telemetry text-[10px] font-bold transition ${
                      attached
                        ? 'border-agni/40 bg-shweta text-agni hover:bg-agni hover:text-shweta'
                        : 'border-sage bg-sage text-shweta hover:opacity-90'
                    }`}
                  >
                    {attached ? (
                      <span className="inline-flex items-center gap-1">
                        <Trash2 className="h-3 w-3" /> Remove
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Plus className="h-3 w-3" /> Add
                      </span>
                    )}
                  </button>
                </div>

                {attached && (
                  <div className="mt-2.5 border-t border-sage/25 pt-2">
                    <label className="mb-1 flex items-center gap-1 font-telemetry text-[10px] uppercase text-sage">
                      <Check className="h-3 w-3" />
                      Additions / Overrides Comment Box
                    </label>
                    <input
                      type="text"
                      value={attached.commentOverride}
                      onChange={(e) => onUpdateComment(tile.id, e.target.value)}
                      placeholder={tile.defaultPlaceholder}
                      className="w-full rounded border border-sage/35 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi placeholder:text-rudraksha/50 focus:border-sage focus:outline-none"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-rudraksha/20 bg-vibhuti p-3 text-right">
          <button
            onClick={onClose}
            className="rounded bg-masi px-4 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:bg-sage"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
