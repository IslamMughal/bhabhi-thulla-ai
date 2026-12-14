import {
  CardId,
  GameState,
  RecommendationCandidate,
  RecommendationRecord,
  Suit,
} from "@/types/game";
import {
  ACE_OF_SPADES,
  compareRequiredSuitStrength,
  formatCardLabel,
  getCard,
} from "../game/deck";
import { findHighestRequiredSuitPlay } from "../game/round-resolution";
import {
  analyzeUnseenPool,
  getLegalMovesForPlayer,
} from "./unseen-cards";
import {
  estimateAnyLaterThullaProbability,
  estimateOvertakeProbability,
} from "./probability";
import { FriendAggregateProfile } from "./opponent-profile";

export function generateMoveRecommendation(
  state: GameState,
  userPlayerId: string,
  friendProfiles: FriendAggregateProfile[] = []
): RecommendationRecord | null {
  if (
    state.phase !== "PLAYING_ROUND" ||
    !state.currentRound ||
    state.currentTurnPlayerId !== userPlayerId
  ) {
    return null;
  }

  const legalMoves = getLegalMovesForPlayer(state, userPlayerId);
  if (legalMoves.length === 0) return null;

  const round = state.currentRound;
  const unseen = analyzeUnseenPool(state);
  const playedIds = new Set(round.plays.map((p) => p.playerId));
  const unplayedOpponentIds = round.expectedPlayerIds.filter(
    (id) => id !== userPlayerId && !playedIds.has(id)
  );

  const knownFacts: string[] = [
    `${unseen.totalUnseenCount} unseen card(s) remain across ${
      state.players.filter((p) => p.status === "ACTIVE" && p.id !== userPlayerId)
        .length
    } active opponent(s).`,
    `${unseen.wasteCardIds.length} card(s) permanently in waste pile.`,
  ];

  const assumptions: string[] = [];
  if (unseen.totalUnseenCount > 0) {
    assumptions.push(
      "Opponent hidden holdings are estimated probabilistically from unseen cards and hand sizes, never assumed known."
    );
  }

  const candidates: RecommendationCandidate[] = legalMoves.map((cardId) => {
    const card = getCard(cardId);
    const reasons: string[] = [];
    let score = 50;
    let trickWinOrHoldRisk = 0;
    let thullaTriggerRisk = 0;

    // Case 1: First round (Ace of Spades grace round - no Thulla possible)
    if (round.isFirstRound) {
      if (round.plays.length === 0 && cardId === ACE_OF_SPADES) {
        score += 45;
        reasons.push("Ace of Spades starts Round 1 and goes safely to waste.");
      } else if (card.suit === "spades") {
        // Shedding high Spades in Round 1 is great because Round 1 cannot give Thulla
        score += card.numericValue * 2.5;
        reasons.push(
          "Round 1 grace rule: no Thulla is possible, so shedding a higher Spade avoids holding it later."
        );
      } else {
        // Void in Spades in Round 1: shed highest off-suit card safely!
        score += card.numericValue * 3;
        reasons.push(
          "Void in Spades during Round 1 grace round: safely discard a high off-suit card to waste."
        );
      }
      return {
        cardId,
        score: Math.round(score * 10) / 10,
        trickWinOrHoldRisk: 0,
        thullaTriggerRisk: 0,
        reasons,
      };
    }

    // Case 2: User is leading a normal round
    if (round.plays.length === 0) {
      const suit = card.suit;
      const thullaEst = estimateAnyLaterThullaProbability(
        state,
        unseen,
        unplayedOpponentIds,
        suit
      );
      const overtakeProb = estimateOvertakeProbability(
        state,
        unseen,
        unplayedOpponentIds,
        cardId,
        suit
      );

      thullaTriggerRisk = thullaEst.probThulla;
      // Risk of actually catching the Thulla = P(someone Thullas) * (1 - P(someone overtakes before Thulla))
      const catchRisk = thullaEst.probThulla * (1 - overtakeProb * 0.65);
      trickWinOrHoldRisk = 1 - overtakeProb;

      // Prefer leading low/mid cards in suits where opponents still hold cards
      score += (14 - card.numericValue) * 2.2;
      score -= catchRisk * 45;

      if (thullaEst.hasKnownVoidOpponent || thullaEst.hasInferredVoidOpponent) {
        reasons.push(
          `Warning: an active opponent is known/inferred void in ${suit}, raising Thulla risk (${Math.round(
            thullaEst.probThulla * 100
          )}%).`
        );
      } else {
        reasons.push(
          `Estimated ${Math.round(
            thullaEst.probThulla * 100
          )}% chance an opponent is void in ${suit}.`
        );
      }

      if (card.numericValue <= 6) {
        reasons.push(
          `Low card (${formatCardLabel(
            cardId
          )}) is unlikely to stay highest if a Thulla occurs.`
        );
      } else if (card.numericValue >= 12) {
        reasons.push(
          `Leading a high card (${formatCardLabel(
            cardId
          )}) increases risk of catching a Thulla pile if someone is void.`
        );
      }

      return {
        cardId,
        score: Math.round(score * 10) / 10,
        trickWinOrHoldRisk: Math.round(trickWinOrHoldRisk * 100) / 100,
        thullaTriggerRisk: Math.round(thullaTriggerRisk * 100) / 100,
        reasons,
      };
    }

    // Case 3: Following in a normal round
    const leadSuit: Suit = round.leadSuit!;
    const currentHighest = findHighestRequiredSuitPlay(round.plays, leadSuit);

    if (card.suit === leadSuit) {
      const beatsCurrentHighest =
        compareRequiredSuitStrength(cardId, currentHighest.cardId) > 0;
      const thullaEst = estimateAnyLaterThullaProbability(
        state,
        unseen,
        unplayedOpponentIds,
        leadSuit
      );
      thullaTriggerRisk = thullaEst.probThulla;

      if (!beatsCurrentHighest) {
        // Safely ducks under current highest!
        // Among ducking cards, prefer shedding the highest card that still ducks
        score += 30 + card.numericValue * 1.5;
        trickWinOrHoldRisk = 0;
        reasons.push(
          `Safely plays under current highest (${formatCardLabel(
            currentHighest.cardId
          )}), so you cannot catch a Thulla this round.`
        );
        reasons.push(
          `Shedding ${formatCardLabel(
            cardId
          )} removes a mid/high card while staying safe.`
        );
      } else {
        // Becomes current highest!
        const overtakeProb = estimateOvertakeProbability(
          state,
          unseen,
          unplayedOpponentIds,
          cardId,
          leadSuit
        );
        trickWinOrHoldRisk = 1 - overtakeProb;
        const catchRisk = thullaEst.probThulla * (1 - overtakeProb * 0.7);
        score -= catchRisk * 50;
        score += (14 - card.numericValue) * 1.2;

        if (unplayedOpponentIds.length === 0) {
          // Last player in round, winning sends pile to waste!
          score += 20;
          reasons.push(
            "You are last to act; winning sends the pile to waste and gives you the next lead."
          );
        } else {
          reasons.push(
            `Becomes current highest over ${formatCardLabel(
              currentHighest.cardId
            )}; ~${Math.round(
              thullaEst.probThulla * 100
            )}% Thulla risk from remaining ${unplayedOpponentIds.length} player(s).`
          );
        }
      }
    } else {
      // Case 4: User is void in leadSuit -> playing off-suit triggers Thulla onto currentHighest!
      // Dump highest/dangerous card!
      score += 25 + card.numericValue * 3.0;
      thullaTriggerRisk = 1;
      reasons.push(
        `Void in ${leadSuit}: playing ${formatCardLabel(
          cardId
        )} gives Thulla to ${
          state.players.find((p) => p.id === currentHighest.playerId)
            ?.displayNameSnapshot ?? "highest card holder"
        } and sheds a high card.`
      );
    }

    return {
      cardId,
      score: Math.round(score * 10) / 10,
      trickWinOrHoldRisk: Math.round(trickWinOrHoldRisk * 100) / 100,
      thullaTriggerRisk: Math.round(thullaTriggerRisk * 100) / 100,
      reasons,
    };
  });

  // Factor opponent historical profiles if established
  for (const oppId of unplayedOpponentIds) {
    const opp = state.players.find((p) => p.id === oppId);
    if (!opp?.friendId) continue;
    const profile = friendProfiles.find((f) => f.friendId === opp.friendId);
    if (profile && profile.gamesPlayed >= 3) {
      assumptions.push(
        `${profile.name}'s historical off-suit rate is ${Math.round(
          profile.offSuitRate * 100
        )}% (${profile.gamesPlayed} games, ${profile.sampleLabel}).`
      );
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  const alternatives = candidates.slice(1, 4);

  // Confidence level based on how much information is known
  let confidence: "LOW" | "MEDIUM" | "HIGH" = "MEDIUM";
  if (round.isFirstRound || unplayedOpponentIds.length === 0) {
    confidence = "HIGH";
  } else if (
    round.plays.length > 0 &&
    round.leadSuit &&
    best.trickWinOrHoldRisk === 0
  ) {
    confidence = "HIGH";
  } else if (unseen.totalUnseenCount > 28) {
    confidence = "LOW";
  }

  // Record inferred void facts
  for (const info of unseen.opponentKnowledge) {
    if (
      info.player.id !== userPlayerId &&
      info.player.status === "ACTIVE" &&
      info.inferredVoids.length > 0
    ) {
      knownFacts.push(
        `${info.player.displayNameSnapshot} is inferred void in ${info.inferredVoids.join(
          ", "
        )}.`
      );
    }
  }

  return {
    id: `rec-${state.id}-${round.roundNumber}-${Date.now()}`,
    gameId: state.id,
    roundNumber: round.roundNumber,
    suggestedCardId: best.cardId,
    alternatives,
    rationale: best.reasons.join(" "),
    confidence,
    assumptions,
    knownFacts,
    actualPlayedCardId: null,
    createdAt: new Date().toISOString(),
  };
}
