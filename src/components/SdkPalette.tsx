import React from 'react';
import { GLOBAL_SDK_TILES } from '../data/seedData';
import { AttachedSdkTile } from '../types/command';
import { Plus, Check, GripVertical, Trash2 } from 'lucide-react';

interface SdkPaletteProps {
  attachedTiles: AttachedSdkTile[];
  onToggleTile: (tileId: string) => void;
  onUpdateComment: (tileId: string, comment: string) => void;
  compact?: boolean;
}

export const SdkPalette: React.FC<SdkPaletteProps> = ({
  attachedTiles,
  onToggleTile,
  onUpdateComment,
  compact = false,
}) => {
  const attachedMap = new Map(attachedTiles.map((t) => [t.tileId, t]));

  if (compact) {
    return (
      <div className="border-t border-rudraksha/20 bg-vibhuti/70 px-3 py-2">
        <div className="mb-1 flex items-center justify-between">
          <span className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
            + Add Yantra OS SDK Tiles (9)
          </span>
          <span className="font-telemetry text-[10px] text-masi">
            {attachedTiles.length} attached
          </span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {GLOBAL_SDK_TILES.map((tile) => {
            const isAttached = attachedMap.has(tile.id);
            return (
              <button
                key={tile.id}
                onClick={() => onToggleTile(tile.id)}
                className={`shrink-0 rounded-full border px-2.5 py-1 font-telemetry text-[11px] transition ${
                  isAttached
                    ? 'border-agni bg-agni text-shweta'
                    : 'border-rudraksha/30 bg-shweta text-masi hover:border-agni'
                }`}
              >
                {isAttached ? '✓ ' : '+ '}
                {tile.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-lg border border-rudraksha/25 bg-vibhuti/40 p-3.5">
      <div className="mb-3 flex items-center justify-between border-b border-rudraksha/15 pb-2">
        <div>
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            TIER 1 GLOBAL CATALOG • DRAG OR TAP
          </p>
          <h3 className="font-serif text-lg font-semibold text-masi">
            9-Tile Yantra OS SDK Drawer
          </h3>
        </div>
        <span className="rounded bg-shweta px-2 py-0.5 font-telemetry text-[11px] text-rudraksha border border-rudraksha/20">
          {attachedTiles.length} / 9 ACTIVE
        </span>
      </div>

      <div className="space-y-2">
        {GLOBAL_SDK_TILES.map((tile) => {
          const attached = attachedMap.get(tile.id);
          return (
            <div
              key={tile.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/yantra-sdk', tile.id)}
              className={`rounded border p-2.5 transition ${
                attached
                  ? 'border-agni bg-shweta shadow-sm'
                  : 'border-rudraksha/20 bg-shweta/70 hover:border-rudraksha/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-rudraksha/50" />
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-telemetry text-[10px] font-bold text-agni">
                        [{tile.order}]
                      </span>
                      <span className="font-serif text-base font-semibold text-masi">
                        {tile.name}
                      </span>
                      <span className="rounded bg-vibhuti px-1.5 py-0.5 font-telemetry text-[9px] uppercase text-rudraksha">
                        {tile.module}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-masi/75">{tile.pinnedContract}</p>
                  </div>
                </div>

                <button
                  onClick={() => onToggleTile(tile.id)}
                  className={`shrink-0 rounded border p-1 transition ${
                    attached
                      ? 'border-agni/40 bg-agni/10 text-agni hover:bg-agni hover:text-shweta'
                      : 'border-rudraksha/25 bg-vibhuti text-rudraksha hover:border-agni'
                  }`}
                  title={attached ? 'Remove SDK tile' : 'Attach SDK tile'}
                >
                  {attached ? <Trash2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                </button>
              </div>

              {attached && (
                <div className="mt-2 border-t border-rudraksha/15 pt-2">
                  <label className="mb-1 flex items-center gap-1 font-telemetry text-[10px] uppercase text-rudraksha">
                    <Check className="h-3 w-3 text-agni" />
                    Additions / Overrides Comment Box
                  </label>
                  <input
                    type="text"
                    value={attached.commentOverride}
                    onChange={(e) => onUpdateComment(tile.id, e.target.value)}
                    placeholder={tile.defaultPlaceholder}
                    className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi placeholder:text-rudraksha/50 focus:border-agni focus:outline-none"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
