import { describe, expect, it } from "vitest";
import { DEFAULT_RULE_CONFIG } from "@/types/game";
import {
  chooseBotCard,
  createShuffledBotGame,
} from "@/features/bots/bot-ai";
import { dispatchGameAction } from "@/features/game/game-engine";
import { validateLedgerInvariants } from "@/features/game/card-ledger";
import { validateCardPlay } from "@/features/game/round-resolution";

describe("Solo vs AI Bots engine", () => {
  it("Deals all 52 unique cards across 3-8 players and starts Round 1 with A♠ holder", () => {
    for (const playerCount of [3, 4, 5, 6, 7, 8]) {
      const game = createShuffledBotGame({
        gameId: `deal-${playerCount}`,
        playerCount,
        userDisplayName: "You",
        difficulty: "SMART",
        delayMs: 350,
        rulesConfig: DEFAULT_RULE_CONFIG,
      });

      expect(game.gameMode).toBe("BOT_SOLO");
      expect(game.players).toHaveLength(playerCount);
      expect(
        game.players.reduce((s, p) => s + p.initialCardCount, 0)
      ).toBe(52);
      expect(validateLedgerInvariants(game).valid).toBe(true);

      const aceHolder = game.players.find((p) => p.hasAceOfSpades);
      expect(aceHolder).toBeDefined();
      expect(game.currentRound?.starterPlayerId).toBe(aceHolder!.id);
      expect(game.currentTurnPlayerId).toBe(aceHolder!.id);
    }
  });

  it("Simulates a complete 4-player match with SMART & CASUAL bots to GAME_OVER without invariant violations", () => {
    let game = createShuffledBotGame({
      gameId: "full-sim-1",
      playerCount: 4,
      userDisplayName: "TestUser",
      difficulty: "SMART",
      delayMs: 350,
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    let safetyGuard = 0;
    while (game.phase !== "GAME_OVER" && safetyGuard < 800) {
      safetyGuard += 1;

      if (
        game.phase === "THULLA_CONFIRMATION" &&
        game.currentRound?.pendingThulla
      ) {
        const p = game.currentRound.pendingThulla;
        game = dispatchGameAction(game, {
          type: "THULLA_CONFIRMED",
          roundNumber: game.currentRound.roundNumber,
          thullaPlayerId: p.thullaPlayerId,
          recipientId: p.suggestedRecipientId,
          thullaCardId: p.thullaCardId,
          tableCardIds: p.pileCardIds,
        });
      } else if (game.phase === "PRE_ROUND" && game.nextRoundStarterId) {
        game = dispatchGameAction(game, {
          type: "ROUND_STARTED",
          roundNumber: game.roundHistory.length + 1,
          starterId: game.nextRoundStarterId,
          isFirstRound: false,
        });
      } else if (game.phase === "PLAYING_ROUND" && game.currentTurnPlayerId) {
        const actorId = game.currentTurnPlayerId;
        const diff = actorId === "p1" ? "CASUAL" : "SMART";
        const cardId = chooseBotCard(game, actorId, diff);
        const validation = validateCardPlay(game, actorId, cardId);
        expect(validation.valid).toBe(true);

        game = dispatchGameAction(game, {
          type: "CARD_PLAYED",
          roundNumber: game.currentRound!.roundNumber,
          playerId: actorId,
          cardId,
        });
      }

      expect(validateLedgerInvariants(game).valid).toBe(true);
    }

    expect(game.phase).toBe("GAME_OVER");
    expect(game.status).toBe("COMPLETED");
    expect(game.bhabhiPlayerId).not.toBeNull();
    expect(game.safeOrderIds).toHaveLength(3);
  });
});
