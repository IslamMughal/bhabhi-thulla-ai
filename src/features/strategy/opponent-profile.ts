import { FriendProfile, GameState, Suit } from "@/types/game";

export interface FriendAggregateProfile {
  friendId: string;
  name: string;
  avatar: string;
  gamesPlayed: number;
  completedGames: number;
  bhabhiCount: number;
  safeFinishCount: number;
  avgStartingCards: number;
  thullaGivenTotal: number;
  thullaReceivedTotal: number;
  totalCardsPlayed: number;
  offSuitPlaysTotal: number;
  offSuitRate: number;
  earlyHighCardTotal: number;
  earlyHighCardRate: number;
  transfersRequestedTotal: number;
  transfersAcceptedTotal: number;
  transfersRejectedTotal: number;
  favoriteLeadSuit: Suit | null;
  sampleLabel: "Insufficient data" | "Early pattern" | "Established";
}

export function buildFriendProfilesFromGames(
  friends: FriendProfile[],
  games: GameState[]
): FriendAggregateProfile[] {
  return friends.map((friend) => {
    let gamesPlayed = 0;
    let completedGames = 0;
    let bhabhiCount = 0;
    let safeFinishCount = 0;
    let sumStartingCards = 0;
    let thullaGivenTotal = 0;
    let thullaReceivedTotal = 0;
    let totalCardsPlayed = 0;
    let offSuitPlaysTotal = 0;
    let earlyHighCardTotal = 0;
    let transfersRequestedTotal = 0;
    let transfersAcceptedTotal = 0;
    let transfersRejectedTotal = 0;
    const leadSuitCounts: Partial<Record<Suit, number>> = {};

    for (const game of games) {
      const player = game.players.find((p) => p.friendId === friend.id);
      if (!player) continue;

      gamesPlayed += 1;
      sumStartingCards += player.initialCardCount;

      if (game.status === "COMPLETED") {
        completedGames += 1;
        if (player.status === "BHABHI") {
          bhabhiCount += 1;
        } else if (player.status === "SAFE") {
          safeFinishCount += 1;
        }
      }

      const stats = game.playerStats[player.id];
      if (stats) {
        thullaGivenTotal += stats.thullaGiven;
        thullaReceivedTotal += stats.thullaReceived;
        totalCardsPlayed += stats.cardsPlayed;
        offSuitPlaysTotal += stats.offSuitPlays;
        earlyHighCardTotal += stats.highCardsPlayedEarly;

        for (const [suit, count] of Object.entries(stats.leadSuits)) {
          const s = suit as Suit;
          leadSuitCounts[s] = (leadSuitCounts[s] ?? 0) + (count ?? 0);
        }

        transfersRequestedTotal += stats.transfersRequested;
        transfersAcceptedTotal += stats.transfersAccepted;
        transfersRejectedTotal += stats.transfersRejected;
      }
    }

    let favoriteLeadSuit: Suit | null = null;
    let bestLeadCount = 0;
    for (const [suit, count] of Object.entries(leadSuitCounts)) {
      if ((count ?? 0) > bestLeadCount) {
        bestLeadCount = count ?? 0;
        favoriteLeadSuit = suit as Suit;
      }
    }

    const sampleLabel: FriendAggregateProfile["sampleLabel"] =
      gamesPlayed < 3
        ? "Insufficient data"
        : gamesPlayed < 8
          ? "Early pattern"
          : "Established";

    return {
      friendId: friend.id,
      name: friend.name,
      avatar: friend.avatar,
      gamesPlayed,
      completedGames,
      bhabhiCount,
      safeFinishCount,
      avgStartingCards:
        gamesPlayed > 0
          ? Math.round((sumStartingCards / gamesPlayed) * 10) / 10
          : 0,
      thullaGivenTotal,
      thullaReceivedTotal,
      totalCardsPlayed,
      offSuitPlaysTotal,
      offSuitRate:
        totalCardsPlayed > 0 ? offSuitPlaysTotal / totalCardsPlayed : 0,
      earlyHighCardTotal,
      earlyHighCardRate:
        totalCardsPlayed > 0 ? earlyHighCardTotal / totalCardsPlayed : 0,
      transfersRequestedTotal,
      transfersAcceptedTotal,
      transfersRejectedTotal,
      favoriteLeadSuit,
      sampleLabel,
    };
  });
}
