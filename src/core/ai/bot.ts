import type { Card, AIDifficulty, BotPersonality } from '../../types/game';

export interface BotTacticalContext {
  /** Cards remaining in the draw deck (0 = final sub-deal of the round). */
  remainingDeckCount?: number;
  /** Whether single-5 on single-5 wins the match instantly. */
  fiveRuleEnabled?: boolean;
}

/**
 * Counts how many cards of `rank` are already known to this bot (seen on table + held in own hand).
 * When this reaches 4, zero copies remain in opponents' hands or the deck (100% Pişti-immune).
 */
function knownCountForRank(rank: number, seenCards: Card[], hand: Card[]): number {
  let count = 0;
  for (const c of seenCards) {
    if (c.value === rank) count++;
  }
  for (const c of hand) {
    if (c.value === rank) count++;
  }
  return count;
}

/**
 * Chooses the best card for the AI opponent based on difficulty level, personality profile,
 * card-counting memory, endgame last-capture timing, and optional 5-rule danger.
 */
export function chooseAICard(
  hand: Card[],
  tableCards: Card[],
  seenCards: Card[],
  difficulty: AIDifficulty,
  personality: BotPersonality = 'balanced',
  tactical: BotTacticalContext = {}
): Card {
  if (hand.length === 0) {
    throw new Error('AI hand is empty');
  }

  if (hand.length === 1) {
    return hand[0];
  }

  // 1. Easy (Çaylak / Acemi): Occasional direct match, otherwise casual play
  if (difficulty === 'easy') {
    if (tableCards.length > 0 && Math.random() > 0.4) {
      const topCard = tableCards[tableCards.length - 1];
      const match = hand.find(c => c.value === topCard.value);
      if (match) return match;
    }
    const randomIndex = Math.floor(Math.random() * hand.length);
    return hand[randomIndex];
  }

  const topCard = tableCards.length > 0 ? tableCards[tableCards.length - 1] : null;
  const isFinalSubDeal = tactical.remainingDeckCount === 0;

  // 2. Medium (Kurnaz) & 3. Hard (Usta / Grandmaster) Logic with Personality Biases
  if (topCard) {
    // Case A: Direct rank match on top card (captures pot, or scores Pişti / Double Pişti / 5-Slam!)
    const matches = hand.filter(c => c.value === topCard.value);
    if (matches.length > 0) {
      // Secure our highest-point matching card (e.g. ♦10 or ♣2) inside our own captured pile
      const sortedMatches = [...matches].sort((a, b) => (b.basePoints || 0) - (a.basePoints || 0));
      return sortedMatches[0];
    }

    // Case B: Jack sweep evaluation
    const jack = hand.find(c => c.value === 11);
    if (jack) {
      const potBasePoints = tableCards.reduce((sum, c) => sum + (c.basePoints || 0), 0);
      const hasValuableCard = potBasePoints > 0;

      // Grandmaster Endgame Rule ("Son El Vale Saklama"):
      // In the final sub-deal (remainingDeckCount === 0), if we still have other safe discards
      // (hand.length >= 2) and the pot is thin/low-value, holding the Jack for our very last card
      // guarantees the final capture of the round (sweeping all leftover cards + securing +3 majority).
      const hasNonJackDiscard = hand.some(c => c.value !== 11);
      const holdJackForLastTrick =
        isFinalSubDeal &&
        hasNonJackDiscard &&
        (difficulty === 'hard' || personality === 'tactician') &&
        potBasePoints < 3 &&
        tableCards.length < 5;

      if (!holdJackForLastTrick) {
        let shouldJack: boolean;
        if (personality === 'aggressive') {
          shouldJack = tableCards.length >= 2 || hasValuableCard;
        } else if (personality === 'tactician') {
          shouldJack = potBasePoints >= 2 || tableCards.length >= 4;
        } else if (personality === 'bluffer') {
          shouldJack = tableCards.length >= 2 || hasValuableCard || Math.random() > 0.6;
        } else {
          shouldJack =
            difficulty === 'hard'
              ? potBasePoints >= 2 ||
                tableCards.length >= 4 ||
                (hasValuableCard && tableCards.length >= 2) ||
                potBasePoints >= 3
              : tableCards.length >= 3 || hasValuableCard;
        }

        // Wait: even on hard difficulty, a single ♦10 (3 pts) or ♣2 (2 pts) is worth sweeping immediately
        if (!shouldJack && potBasePoints >= 2) {
          shouldJack = true;
        }

        if (shouldJack) {
          return jack;
        }
      }
    }

    // Case C: No match, or intentionally conserving Jack -> pick safest discard
    return pickSafestDiscard(hand, seenCards, difficulty, personality, tactical);
  }

  // Case D: Table is EMPTY -> minimize opponent Pişti (and 5-Rule instant loss!) probability
  return pickSafestEmptyTableDiscard(hand, seenCards, difficulty, personality, tactical);
}

/**
 * Picks the safest card to discard onto an empty table.
 */
function pickSafestEmptyTableDiscard(
  hand: Card[],
  seenCards: Card[],
  difficulty: AIDifficulty,
  personality: BotPersonality = 'balanced',
  tactical: BotTacticalContext = {}
): Card {
  // 1. Never discard a Jack (11) onto an empty table if we hold anything else
  const nonJacks = hand.filter(c => c.value !== 11);
  const pool = nonJacks.length > 0 ? nonJacks : hand;

  // 2. Avoid feeding special point cards (♦10, ♣2, Aces) onto an empty table
  const nonSpecials = pool.filter(c => !c.isSpecial);
  let candidatePool = nonSpecials.length > 0 ? nonSpecials : pool;

  // 3. 5-Rule Instant-Loss Shield: never throw a naked 5 onto an empty table unless all 4 fives are known!
  if (tactical.fiveRuleEnabled) {
    const safeFromFiveSlam = candidatePool.filter(
      c => c.value !== 5 || knownCountForRank(5, seenCards, hand) >= 4
    );
    if (safeFromFiveSlam.length > 0) {
      candidatePool = safeFromFiveSlam;
    }
  }

  // Bluffer occasionally throws an unexpected rank to disguise hand composition
  if (personality === 'bluffer' && candidatePool.length > 1 && Math.random() > 0.55) {
    return candidatePool[Math.floor(Math.random() * candidatePool.length)];
  }

  if (difficulty === 'hard' || personality === 'tactician') {
    // Sort candidates by known rank count (4 = 100% immune to Pişti; 3 = only 1 copy unseen)
    const sortedBySafety = [...candidatePool].sort((a, b) => {
      const knownA = knownCountForRank(a.value, seenCards, hand);
      const knownB = knownCountForRank(b.value, seenCards, hand);
      if (knownB !== knownA) return knownB - knownA;
      return (a.basePoints || 0) - (b.basePoints || 0);
    });

    return sortedBySafety[0];
  }

  // Medium / Balanced / Aggressive: Prefer discarding a rank we hold duplicates of
  const valueFrequencies: Record<number, number> = {};
  for (const c of candidatePool) {
    valueFrequencies[c.value] = (valueFrequencies[c.value] || 0) + 1;
  }

  const duplicates = candidatePool.filter(c => valueFrequencies[c.value] > 1);
  if (duplicates.length > 0) {
    return duplicates[0];
  }

  return candidatePool[0];
}

/**
 * Safest discard onto a non-empty table when we cannot (or choose not to) capture.
 */
function pickSafestDiscard(
  hand: Card[],
  seenCards: Card[],
  difficulty: AIDifficulty,
  personality: BotPersonality = 'balanced',
  _tactical: BotTacticalContext = {}
): Card {
  const nonJacks = hand.filter(c => c.value !== 11);
  const pool = nonJacks.length > 0 ? nonJacks : hand;

  const nonSpecials = pool.filter(c => !c.isSpecial);
  const candidates = nonSpecials.length > 0 ? nonSpecials : pool;

  if (difficulty === 'hard' || personality === 'tactician') {
    const sorted = [...candidates].sort((a, b) => {
      const knownA = knownCountForRank(a.value, seenCards, hand);
      const knownB = knownCountForRank(b.value, seenCards, hand);
      if (knownB !== knownA) return knownB - knownA;
      return (a.basePoints || 0) - (b.basePoints || 0);
    });
    return sorted[0];
  }

  return candidates[0];
}

export type BotReactionContext =
  | 'pisti_scored'
  | 'pisti_suffered'
  | 'jack_sweep'
  | 'opponent_jack'
  | 'majority_won'
  | 'game_lost'
  | 'game_won';

export interface BotReaction {
  text: string;
  emoji: string;
}

type LangCode = 'tr' | 'en' | 'de' | 'es';

const REACTION_LINES: Record<
  BotReactionContext,
  Record<BotPersonality, { emoji: string; lines: Record<LangCode, string> }>
> = {
  pisti_scored: {
    aggressive: {
      emoji: '🔥',
      lines: {
        tr: 'İşte böyle basarlar masaya!',
        en: 'That is how you slam a table!',
        de: 'Genau so schlägt man zu!',
        es: '¡Así se golpea la mesa!'
      }
    },
    tactician: {
      emoji: '😎',
      lines: {
        tr: 'Kartları saymıştım, tam zamanıydı.',
        en: 'Counted every card—right on cue.',
        de: 'Jede Karte mitgezählt, perfektes Timing.',
        es: 'Conté cada carta, momento exacto.'
      }
    },
    bluffer: {
      emoji: '😉',
      lines: {
        tr: 'Tuzağa düşeceğini biliyordum.',
        en: 'Walked right into the trap.',
        de: 'Direkt in die Falle getappt.',
        es: 'Caíste directo en la trampa.'
      }
    },
    balanced: {
      emoji: '😎',
      lines: {
        tr: 'Temiz bir Pişti!',
        en: 'Clean Pişti!',
        de: 'Sauberes Pişti!',
        es: '¡Pişti impecable!'
      }
    }
  },
  pisti_suffered: {
    aggressive: {
      emoji: '😡',
      lines: {
        tr: 'Bu seferlik şansın yaver gitti!',
        en: 'Pure luck this time!',
        de: 'Diesmal hattest du nur Glück!',
        es: '¡Pura suerte esta vez!'
      }
    },
    tactician: {
      emoji: '🧐',
      lines: {
        tr: 'O kartın elinde kaldığını tahmin etmeliydim.',
        en: 'Should have read that hold in your hand.',
        de: 'Die Karte hätte ich ahnen müssen.',
        es: 'Debí prever que guardabas esa carta.'
      }
    },
    bluffer: {
      emoji: '👏',
      lines: {
        tr: 'Fena yakaladın, kabul ediyorum.',
        en: 'Caught me fair and square.',
        de: 'Gut erwischt, muss ich zugeben.',
        es: 'Me atrapaste bien, lo admito.'
      }
    },
    balanced: {
      emoji: '👏',
      lines: {
        tr: 'Güzel hamleydi, hakkını yemeyelim.',
        en: 'Sharp play, credit where it is due.',
        de: 'Starker Zug, alle Achtung.',
        es: 'Buena jugada, hay que reconocerlo.'
      }
    }
  },
  jack_sweep: {
    aggressive: {
      emoji: '🧹',
      lines: {
        tr: 'Masa temizliği benden sorulur!',
        en: 'Table cleared, all mine!',
        de: 'Der Tisch gehört mir!',
        es: '¡Mesa limpia, todo para mí!'
      }
    },
    tactician: {
      emoji: '🃏',
      lines: {
        tr: 'Puanlar birikince Vale konuşur.',
        en: 'Wait for the points, then drop the Jack.',
        de: 'Erst sammeln lassen, dann kommt der Bube.',
        es: 'Dejar que suba el bote y soltar la Sota.'
      }
    },
    bluffer: {
      emoji: '🃏',
      lines: {
        tr: 'Sakladığım Vale tam buraya kadarmış.',
        en: 'Kept this Jack up my sleeve for a reason.',
        de: 'Den Buben hab ich extra aufgehoben.',
        es: 'Guardaba esta Sota bajo la manga.'
      }
    },
    balanced: {
      emoji: '🃏',
      lines: {
        tr: 'Vale masayı toplar!',
        en: 'The Jack sweeps clean!',
        de: 'Der Bube räumt ab!',
        es: '¡La Sota barre la mesa!'
      }
    }
  },
  opponent_jack: {
    aggressive: {
      emoji: '😤',
      lines: {
        tr: 'Tam da ortayı ısıtıyorduk!',
        en: 'Right when the pot was heating up!',
        de: 'Gerade als sich der Stapel gelohnt hat!',
        es: '¡Justo cuando el bote se ponía bueno!'
      }
    },
    tactician: {
      emoji: '🧐',
      lines: {
        tr: 'Bir Vale daha eksildi, not edildi.',
        en: 'One fewer Jack in circulation—noted.',
        de: 'Ein Bube weniger im Spiel, notiert.',
        es: 'Una Sota menos en juego, anotado.'
      }
    },
    bluffer: {
      emoji: '🥲',
      lines: {
        tr: 'O yığını sana hazırlamamıştım ama neyse...',
        en: 'Was not saving that pile for you...',
        de: 'Den Stapel hatte ich anders eingeplant...',
        es: 'No estaba armando ese montón para ti...'
      }
    },
    balanced: {
      emoji: '🥲',
      lines: {
        tr: 'Tam da biriktiriyordum...',
        en: 'I was just building that pot...',
        de: 'Ich hab gerade erst gesammelt...',
        es: 'Justo estaba acumulando cartas...'
      }
    }
  },
  majority_won: {
    aggressive: {
      emoji: '🏆',
      lines: {
        tr: 'Deste üstünlüğü de bizde!',
        en: 'Card majority locked down!',
        de: 'Kartenmehrheit gesichert!',
        es: '¡Mayoría de cartas asegurada!'
      }
    },
    tactician: {
      emoji: '🏆',
      lines: {
        tr: 'Fazla kart +3 puan demek, plan işledi.',
        en: 'Three points from card majority, as planned.',
        de: 'Drei Punkte für die Mehrheit, wie geplant.',
        es: 'Tres puntos por mayoría, según el plan.'
      }
    },
    bluffer: {
      emoji: '🏆',
      lines: {
        tr: 'Çaktırmadan desteyi büyütmüşüz.',
        en: 'Quietly stacked the taller pile.',
        de: 'Ganz nebenbei den größeren Stapel geholt.',
        es: 'Sin hacer ruido armamos el mazo mayor.'
      }
    },
    balanced: {
      emoji: '🏆',
      lines: {
        tr: 'Kart çoğunluğu bizde!',
        en: 'Card majority secured!',
        de: 'Kartenmehrheit gehört uns!',
        es: '¡La mayoría de cartas es nuestra!'
      }
    }
  },
  game_won: {
    aggressive: {
      emoji: '🏆',
      lines: {
        tr: 'Masanın hakimi belli oldu! Güzel oyundu.',
        en: 'Table champion crowned! Good game.',
        de: 'Der Tisch hat seinen Meister! Gutes Spiel.',
        es: '¡La mesa tiene dueño! Buena partida.'
      }
    },
    tactician: {
      emoji: '🏆',
      lines: {
        tr: 'Sabır ve kart takibi kazandı. Eline sağlık.',
        en: 'Patience and card memory prevail. Well played.',
        de: 'Geduld und Kartenzählen zahlen sich aus. Gut gespielt.',
        es: 'Paciencia y memoria ganan la partida. Bien jugado.'
      }
    },
    bluffer: {
      emoji: '🏆',
      lines: {
        tr: 'Keyifli maçtı, rövanşta yine beklerim!',
        en: 'Fun match—anytime you want a rematch!',
        de: 'Schönes Duell, jederzeit bereit für eine Revanche!',
        es: 'Gran partida, cuando quieras la revancha.'
      }
    },
    balanced: {
      emoji: '🏆',
      lines: {
        tr: 'Güzel maçtı, eline sağlık!',
        en: 'Great match, well played!',
        de: 'Starkes Spiel, gut gespielt!',
        es: '¡Gran partida, bien jugado!'
      }
    }
  },
  game_lost: {
    aggressive: {
      emoji: '🤝',
      lines: {
        tr: 'Bu el senin olsun, rövanşı bırakmam!',
        en: 'You take this one—next rematch is mine!',
        de: 'Diesmal geht es an dich, die Revanche hol ich mir!',
        es: 'Esta es tuya, ¡pero la revancha no se me escapa!'
      }
    },
    tactician: {
      emoji: '🤝',
      lines: {
        tr: 'Temiz oynadın, tebrik ederim.',
        en: 'Cleanly played, congratulations.',
        de: 'Sauber heruntergespielt, Glückwunsch.',
        es: 'Jugaste impecable, felicidades.'
      }
    },
    bluffer: {
      emoji: '🤝',
      lines: {
        tr: 'Blöflerimi iyi okudun, tebrikler!',
        en: 'You read every bluff—respect!',
        de: 'Jeden Bluff durchschaut, Respekt!',
        es: 'Leíste todos mis faroles, ¡mis respetos!'
      }
    },
    balanced: {
      emoji: '🤝',
      lines: {
        tr: 'Rövanşı alırız elbet, tebrikler!',
        en: 'Well deserved! Rematch anytime.',
        de: 'Verdient gewonnen! Revanche jederzeit.',
        es: '¡Bien merecido! Revancha cuando quieras.'
      }
    }
  }
};

/**
 * Returns a contextual speech dialogue and emote according to bot personality, event, and UI language.
 */
export function getBotContextualReaction(
  context: BotReactionContext,
  personality: BotPersonality = 'balanced',
  lang: LangCode = 'tr'
): BotReaction {
  const entry = REACTION_LINES[context][personality] || REACTION_LINES[context].balanced;
  return {
    text: entry.lines[lang] || entry.lines.en,
    emoji: entry.emoji
  };
}
