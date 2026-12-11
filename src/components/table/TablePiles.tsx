import React from 'react';
import { Flame } from 'lucide-react';
import { OnTableCountState, Player, TableTheme } from '../../types/game';
import { CardBackSurface, CardFrontSurface } from '../CardView';
import type { TableDomRefs } from '../TableSurface';

interface CollectedPileProps {
  player: Player;
  playerIdx: number;
  cardBack: string;
  isFourPlayers: boolean;
  isCountingActive: boolean;
  onTableCountState: OnTableCountState | null;
  tableRefs: React.MutableRefObject<TableDomRefs>;
  compact?: boolean;
}

export const CollectedCardsPile: React.FC<CollectedPileProps> = React.memo(
  ({
    player,
    playerIdx,
    cardBack,
    isFourPlayers,
    isCountingActive,
    onTableCountState,
    tableRefs,
    compact = false
  }) => {
    const teamUserCounted = onTableCountState?.userCountedIndex ?? 0;
    const teamOppCounted = onTableCountState?.oppCountedIndex ?? 0;
    const rivalMainIdx = 1;
    const count = !isCountingActive
      ? player.collectedCards.length
      : playerIdx === 0
      ? Math.max(0, (onTableCountState?.userTotal ?? player.collectedCards.length) - teamUserCounted)
      : playerIdx === rivalMainIdx
      ? Math.max(0, (onTableCountState?.oppTotal ?? player.collectedCards.length) - teamOppCounted)
      : 0;
    const visibleLayers = Math.min(6, Math.max(count > 0 ? 1 : 0, Math.ceil(count / 5)));

    const isSideSeat = isFourPlayers && (playerIdx === 1 || playerIdx === 3);
    const sideRotDeg = playerIdx === 3 ? 90 : playerIdx === 1 ? -90 : 0;
    const boxSize =
      compact || isSideSeat
        ? 'w-[64px] h-[92px] sm:w-[70px] sm:h-[100px] short:w-[44px] short:h-[64px]'
        : 'w-[88px] h-[128px] sm:w-24 sm:h-36 short:w-[58px] short:h-[84px]';

    return (
      <div className="relative flex items-center justify-center">
        <div
          ref={el => {
            tableRefs.current.collectedEls[playerIdx] = el;
          }}
          className={`relative flex items-center justify-center ${boxSize} rounded-xl shrink-0 transition-transform duration-200 ${
            count === 0 && !isCountingActive
              ? 'bg-black/[0.12] border border-white/[0.045] shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)]'
              : ''
          }`}
        >
          {count > 0 && (
            <div
              className="relative w-full h-full"
              style={isSideSeat ? { transform: `rotate(${sideRotDeg}deg)` } : undefined}
            >
              {Array.from({ length: visibleLayers }).map((_, layerIdx) => {
                const isTopLayer = layerIdx === visibleLayers - 1;
                const jitterRot = ((layerIdx * 17) % 11) - 5;
                const jitterX = ((layerIdx * 13) % 7) - 3;
                const jitterY = layerIdx * -1.6;

                return (
                  <div
                    key={layerIdx}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transform: `translate3d(${jitterX}px, ${jitterY}px, 0) rotate(${jitterRot}deg)`
                    }}
                    className={`rounded-lg shadow-md ${
                      isTopLayer ? '' : 'bg-slate-800 border border-white/25'
                    }`}
                  >
                    {isTopLayer && <CardBackSurface cardBack={cardBack} />}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }
);

interface CrossedPistiPileProps {
  player: Player;
  playerIdx: number;
  cardBack: string;
  theme: TableTheme;
  isFourPlayers: boolean;
  isCountingActive: boolean;
  doubleLabel: string;
  tableRefs: React.MutableRefObject<TableDomRefs>;
  labelPos?: 'top' | 'bottom';
  compact?: boolean;
}

export const CrossedPistiPile: React.FC<CrossedPistiPileProps> = React.memo(
  ({
    player,
    playerIdx,
    cardBack,
    theme,
    isFourPlayers,
    isCountingActive,
    doubleLabel,
    tableRefs,
    labelPos = 'bottom',
    compact = false
  }) => {
    const pistiCount = isCountingActive
      ? 0
      : (player.pistiCount || 0) + (player.doublePistiCount || 0);
    const pairs = isCountingActive ? [] : player.pistiPairs || [];
    const visiblePairs = pairs.slice(-8);

    const isSideSeat = isFourPlayers && (playerIdx === 1 || playerIdx === 3);
    const sideRotDeg = playerIdx === 3 ? 90 : playerIdx === 1 ? -90 : 0;
    const boxSize =
      compact || isSideSeat
        ? 'w-[64px] h-[92px] sm:w-[70px] sm:h-[100px] short:w-[44px] short:h-[64px]'
        : 'w-[88px] h-[128px] sm:w-24 sm:h-36 short:w-[58px] short:h-[84px]';

    return (
      <div
        ref={el => {
          tableRefs.current.pistiEls[playerIdx] = el;
        }}
        className={`relative flex flex-col items-center justify-center ${boxSize} rounded-xl shrink-0 transition-transform duration-200 ${
          pistiCount === 0 && !isCountingActive
            ? 'bg-black/[0.12] border border-white/[0.045] shadow-[inset_0_2px_6px_rgba(0,0,0,0.35)]'
            : ''
        }`}
        title={pistiCount > 0 ? `${player.name} Pişti: ${pistiCount}` : undefined}
      >
        {pistiCount > 0 && (
          <div
            className="relative w-full h-full flex items-center justify-center"
            style={isSideSeat ? { transform: `rotate(${sideRotDeg}deg)` } : undefined}
          >
            {visiblePairs.map((pair, pairIdx) => {
              const count = visiblePairs.length;
              const offset = pairIdx - (count - 1);
              const xShift = offset * 6;
              const yShift = offset * -2;
              const rot = (pairIdx % 2 === 0 ? 1 : -1) * (3 + Math.min(pairIdx * 1.5, 8));
              const isLatest = pairIdx === count - 1;

              return (
                <React.Fragment key={pairIdx}>
                  {/* Authentic bottom face-down card crossed beneath the latest Pişti pair */}
                  {isLatest && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        transform: `translate3d(${xShift - 3}px, ${yShift + 2}px, 0) rotate(${rot - 16}deg)`,
                        zIndex: pairIdx
                      }}
                      className="rounded-lg shadow-md overflow-hidden pointer-events-none opacity-95"
                    >
                      <CardBackSurface cardBack={cardBack} />
                    </div>
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transform: `translate3d(${xShift}px, ${yShift}px, 0) rotate(${rot}deg)`,
                      zIndex: pairIdx + 1
                    }}
                    className={`rounded-lg shadow-xl border overflow-hidden pointer-events-none ${
                      pair.isDouble ? 'border-fuchsia-400/90' : 'border-amber-400/85'
                    }`}
                  >
                    <CardFrontSurface
                      card={pair.topCard}
                      theme={theme}
                      compact={compact || isSideSeat}
                    />
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}

        {pistiCount > 0 && (
          <div
            className={`absolute ${
              labelPos === 'bottom' ? '-bottom-3.5' : '-top-3.5'
            } bg-amber-400 border border-amber-100 text-slate-950 text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-full shadow-md flex items-center gap-0.5 whitespace-nowrap z-20 tabular-nums`}
          >
            <Flame className="w-2.5 h-2.5 fill-slate-950" />
            <span>
              {pistiCount} Pişti
              {player.doublePistiCount > 0 ? ` (${player.doublePistiCount} ${doubleLabel})` : ''}
            </span>
          </div>
        )}
      </div>
    );
  }
);
