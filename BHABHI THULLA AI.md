BHABHI THULLA AI
Personal Strategy Assistant
Mobile Application Development Specification
Product Requirements • Game Rules • UX • Database • Strategy Engine • Testing
Version 1.2  |  14 December 2026
Purpose
A mobile-first assistant for tracking physical Bhabhi Thulla games, learning individual opponents’ historical patterns, estimating unknown cards, and suggesting—but never automatically choosing—the user’s next move.
 
Document Control
Field	Details
Product name	Bhabhi Thulla AI – Personal Strategy Assistant
Document type	Product requirements and technical development specification
Version	1.2
Primary platform	Android mobile browser / installable Progressive Web App (PWA)
Primary user	One person tracking physical games with friends
Core operating model	Manual input of cards and moves; no automated online multiplayer required
Status	Rules incorporated from user-provided description; open questions are identified in Section 16.

How to use this document
This document is intended for a developer, development team, or AI coding assistant. It defines what the first usable version must do, how game events should be recorded, how card ownership must remain consistent, and how recommendations should be generated. Implement the deterministic rules and tracking first. Add opponent modelling only after the tracking engine passes the acceptance tests.
1. Product Vision and Goals
Bhabhi Thulla AI is not primarily a digital multiplayer card game. It is a private, mobile-first assistant used by one player during a physical card game. The user manually records their own hand, the friends at the table, cards played by each friend, Thulla events, and voluntary hand transfers.
1.1 Primary goals
•	Let the user set up a game with a configurable number of participants and per-player card counts.
•	Let the user select their own cards from a complete 52-card picker.
•	Represent friends as reusable profiles while allowing seating positions to change every game.
•	Provide a virtual table with tappable player avatars and a quick card-entry panel.
•	Track every card’s current location: a player’s hand, the active table pile, or the waste pile.
•	Apply the confirmed local rules for first round, normal rounds, Thulla, safe players, and voluntary transfers.
•	Maintain historical game data for each friend independently of their seat.
•	Offer optional, explainable strategy suggestions based on known cards, legal moves, probabilities, and historical observations.
•	Allow correction and undo because manual input mistakes are inevitable.
1.2 Non-goals for the first release
•	No online multiplayer or remote opponents are required.
•	No camera-based card recognition is required.
•	The app must not play a card automatically or make decisions for the user.
•	The app must not claim to know hidden cards; it must distinguish confirmed facts from estimates.
•	No real-money betting, payment, or gambling functionality.
2. Users, Devices, and Usage Context
Item	Requirement
Primary device	Android smartphone; responsive layout must also work on smaller screens.
Interaction	One-handed, touch-first use while cards are being played physically.
Input style	Large tap targets, card grid, player avatar selection, short confirmation steps.
Connectivity	Core game tracking should work offline after the app has loaded; sync when connection returns.
Installation	PWA install prompt / Add to Home Screen; no app-store release required for MVP.
Privacy	Private personal game history. No public profiles or sharing by default.

3. Core Game Concepts and Terminology
Term	Meaning in this application
Suit	Spades (♠), Hearts (♥), Diamonds (♦), Clubs (♣).
Rank	A, K, Q, J, 10, 9, 8, 7, 6, 5, 4, 3, 2.
Lead / required suit	The suit played by the player who starts the current round.
Follow suit	Play a card of the required suit if the player has one.
Thulla	A card of a different suit played when the player has no card of the required suit.
Thulla recipient	The player who played the highest card of the required suit in that round.
Round pile	All cards played in the current round, including the Thulla card if one occurs.
Waste pile	Cards permanently discarded from play after a completed non-Thulla round or first round.
Safe player	A player whose hand is empty and who is no longer active, except when a same-round Thulla makes them pick up the pile.
Bhabhi	The last active player who still holds cards when the game ends.
Voluntary hand transfer	An accepted request by one active player to receive all remaining cards from another active player before a new round starts.

4. Deck and Card Ranking
Use one standard 52-card deck with no jokers. Every card is unique and identified by suit + rank. The user-provided rank order is used to compare cards within the required suit.
Strength order	Rank	Relative strength
1 (highest)	Ace (A)	Highest
2	King (K)	Very high
3	Queen (Q)	High
4	Jack (J)	Mid-high
5	10	Borderline high
6	9	Medium
7	8	Medium
8	7	Medium
9	6	Mid-low
10	5	Low
11	4	Very low
12	3	Very low
13 (lowest)	2	Lowest

Important comparison rule: compare ranks only among cards of the required suit. An Ace of a different suit does not beat a King of the required suit. A low card can still win if it is the only card of the required suit played in the round.
5. Confirmed Game Rules
5.1 Game setup and dealing
•	The user chooses the number of participants for the current game.
•	The user selects known friends from saved friend profiles and may add a guest/new friend.
•	The user assigns each participant a seat for this game. Seats can change from game to game.
•	The user manually enters the number of cards dealt to each participant.
•	The total of all players’ starting card counts must equal exactly 52 before the game can start.
•	The distribution does not have to be equal. For example, a five-player game could use 11, 11, 10, 10, 10 cards.
•	The user selects their own initial hand from the 52-card picker. The selected count must match the user's entered hand size.
5.2 First round — Ace of Spades round
•	The player holding Ace of Spades starts the first round.
•	Spades have priority in the first round: a player who has one or more Spades should play a Spade.
•	A player with no Spades may play any card.
•	Every active player plays one card in the first round.
•	The first-round grace rule applies: no Thulla is awarded, even when a player without Spades plays another suit.
•	All cards played in the first round are moved to the waste pile.
•	The first round is therefore a special discard round and does not transfer its pile to a player.
5.3 Normal round — leading and following suit
•	The round begins with the designated starting player.
•	The starting player plays any card; its suit becomes the required suit for that round.
•	Players take turns in the configured direction (currently described as right-to-left around the table).
•	A player who has at least one card of the required suit must play a card of that suit.
•	A player who has no card of the required suit may play any card. That off-suit card is a Thulla.
•	Only one Thulla can occur in a round. As soon as the first Thulla is played, the round ends immediately; later players do not play in that round.
•	The highest card of the required suit among cards played before the Thulla is the Thulla recipient.
•	All cards on the table in that round—including the Thulla card—are transferred to the Thulla recipient’s hand.
•	The Thulla recipient becomes the starting player for the next round.
5.4 Normal round with no Thulla
•	Each active player plays one card in turn, unless a separate safe/out condition changes the active turn order.
•	The highest card of the required suit wins the round.
•	All cards on the table are moved to the waste pile.
•	The player who played the highest card of the required suit starts the next round.
5.5 Going out safely
•	A player whose hand becomes empty is normally safe and is removed from the active-player rotation.
•	A player who plays their last card during a round is not finally safe until the round outcome is resolved.
•	If that player receives a Thulla in the same round, they must pick up the entire round pile and continue playing.
•	If they do not receive the Thulla and their hand remains empty after the round resolves, they become safe.
•	The game continues after players become safe. It ends only when one active player remains; that final player is Bhabhi.
5.6 Voluntary hand transfer
•	Any active player may request cards from any other active player, regardless of seating position.
•	The request is made before the next round begins.
•	The requested player may accept or reject the request.
•	If accepted, the requested player transfers all cards remaining in their hand; partial transfers are not supported in the confirmed rule.
•	The recipient adds all transferred cards to their own hand.
•	The giver’s hand becomes empty and that player becomes safe.
•	Only one player gives cards in a single transfer transaction. The recipient may not combine multiple givers into one transaction.
•	The app records requester, giver, acceptance/rejection, card identities, time/game sequence, and resulting hand counts.
6. Turn Order and Seating Model
Friend identity and seat position must be stored separately. A friend may sit in a different position in the next game; historical statistics must remain attached to the friend profile, not the seat.
6.1 Seat and direction configuration
The user describes play as moving from the starting player to the person on their right, continuing around the table (right-to-left). The application should store an ordered seat ring for each game and calculate the next active player from that ring, skipping safe players. Because physical interpretations of 'right' can vary with table orientation, provide a game-level direction setting or a simple seat-order preview during setup.
6.2 Starter selection
For the first round, the Ace of Spades holder is the starter. For later rounds, the Thulla recipient starts if a Thulla occurred; otherwise, the highest-card player starts. If the designated starter is no longer active after a completed round, apply the confirmed local fallback rule only after it is clarified (see Section 16).
7. Mobile Application Screens and User Experience
7.1 Home dashboard
•	New Game
•	Resume Current Game (if an unfinished game exists)
•	Friends
•	Game History
•	Player Statistics
•	Settings and Rules
7.2 New game setup
Required controls: participant count; friend selection; add friend; seat assignment; card-count input for every player; validation that total cards equal 52; and Start Game.
7.3 Own-hand card picker
Display all 52 cards in a compact, touch-friendly four-row grid where practical. Use suit grouping and clear red/black suit styling. Tapping a card selects it; tapping again deselects it. Show selected cards and a counter such as '10 / 11'. Disable Start until the selected count equals the user's configured starting hand size. Prevent duplicate card selection.
7.4 Virtual table
•	Show each active friend as an avatar/name around a table layout.
•	Highlight the current player, round starter, and the user.
•	Show each player's known remaining-card count, not their hidden card identities.
•	Tap a friend avatar to record that player's move.
•	Show the required suit and the cards already played in the current round.
•	Provide a card picker filtered to cards not already known to be in another location and, where possible, to cards known to belong to that player.
•	Provide quick actions for Thulla confirmation, voluntary transfer, undo, and correction.
7.5 Move-entry flow
1.	Tap the avatar of the player whose turn it is.
2.	Select the card that player physically played.
3.	The app validates turn order and suit-following rules where the player's hand is fully known; if the hand is not fully known, it records the move but marks legal-follow validation as uncertain.
4.	For a normal round, if the card is off-suit, the app opens a Thulla confirmation flow and identifies the highest required-suit card already on the table.
5.	On confirmation, the app transfers the complete table pile to the recipient and updates all hand counts.
6.	If no Thulla occurs and all required players have played, the app moves the pile to waste and sets the next starter.
7.6 Thulla confirmation screen
Show the current round cards, the required suit, the highest required-suit card, the off-suit Thulla card, the recipient, and the resulting pile transfer. Require a confirmation tap before committing the event. The user must be able to correct the recipient or card if the manual entry was wrong.
7.7 Voluntary transfer screen
The user chooses the requesting player, chooses any other active player as the requested giver, and records Accepted or Rejected. If accepted, transfer the giver’s entire currently recorded hand to the requester. The screen must show before/after hand counts and require confirmation.
7.8 End-game screen
Show the order in which players became safe, the final Bhabhi, the final hand size, and a summary of card/Thulla events. Allow the user to save the game and optionally add notes.
8. Card Tracking and State Management
Card ownership is the most important correctness requirement. Each of the 52 unique cards must exist in exactly one state at a time.
Card location/state	Description
PLAYER_HAND	Card is currently held by a specific active player.
ROUND_TABLE	Card has been played in the current unfinished round.
WASTE_PILE	Card has been discarded and cannot return to a hand.
UNASSIGNED / UNKNOWN	Only allowed during setup or when the user has not entered enough initial hand details; it must not be treated as a known card location.

8.1 Invariants
•	A card cannot be assigned to two players.
•	A card cannot simultaneously be in a hand and on the table.
•	A card in the waste pile cannot be played again.
•	The total count across all known hands, table cards, and waste cards must never exceed 52.
•	At game start, configured hand counts must total exactly 52.
•	A Thulla event transfers every card in the current round pile to exactly one recipient.
•	A normal completed round moves every table card to the waste pile.
•	A first-round completed pile moves to the waste pile.
•	A voluntary accepted transfer moves every remaining card from one giver to one recipient.
8.2 Known and unknown cards
The user may enter their own complete hand but may not know every opponent’s initial cards. The system must therefore maintain a distinction between exact card ownership and inferred possible ownership. Never write inferred cards into the confirmed ownership ledger. The strategy engine should calculate possible opponent hands from unseen cards and known hand sizes.
9. Data Model and Database Design
Recommended persistent database: PostgreSQL. For offline-first mobile use, keep a local IndexedDB store and synchronize game events to PostgreSQL when connectivity returns. Use immutable event records plus a derived current-state snapshot so a game can be replayed and corrected.
Entity/table	Key fields	Purpose
User	id, display_name, created_at	Owner of private game history.
Friend	id, user_id, name, avatar, notes, created_at	Reusable opponent identity.
Game	id, user_id, status, started_at, ended_at, deck_type, rules_version	One physical game session.
GamePlayer	id, game_id, friend_id or is_user, display_name_snapshot, seat_index, initial_card_count, current_card_count, status	Participants and game-specific seating.
Card	id, suit, rank, rank_strength	52 canonical card definitions.
InitialCardAssignment	id, game_id, player_id, card_id	Cards explicitly entered at setup; at minimum the user's hand.
Round	id, game_id, round_number, starter_player_id, lead_suit, status, outcome	Round-level state.
Move	id, round_id, sequence_no, player_id, card_id, move_type, created_at	Every observed card play.
ThullaEvent	id, round_id, thulla_player_id, recipient_player_id, thulla_card_id, pile_card_ids, created_at	Off-suit event and complete pile transfer.
TransferRequest	id, game_id, round_id, requester_id, giver_id, status, created_at, resolved_at	Voluntary full-hand request.
CardOwnershipEvent	id, game_id, card_id, from_location, from_owner_id, to_location, to_owner_id, reason, event_id	Auditable card movement ledger.
WasteCard	id, game_id, card_id, round_id	Cards discarded to waste.
PlayerGameStats	id, game_id, player_id, thulla_given, thulla_received, rounds_started, cards_played, safe_order, final_result	Per-game statistics.
Recommendation	id, game_id, round_id, user_id, suggested_card_id, alternatives, rationale, confidence, created_at	Strategy advice and later evaluation.

9.1 Database design requirements
•	Use foreign keys and unique constraints for card identity within a game.
•	Use transactions when resolving a Thulla or voluntary transfer so all affected card locations update together.
•	Store event timestamps and sequence numbers for deterministic replay.
•	Store a rules_version on every game so future rule changes do not reinterpret old games.
•	Keep friend profile identity separate from display-name snapshots used in past games.
•	Do not store a friend’s hidden cards as known unless the user has directly observed or explicitly entered them.
10. Strategy and Opponent Intelligence Engine
10.1 Strategy engine inputs
•	The user's exact remaining hand.
•	All cards already played and their current locations.
•	Current round, required suit, starter, direction, and active players.
•	Known remaining-card counts for every player.
•	Confirmed card ownership and unknown/unseen cards.
•	Previous games and player-specific statistics.
•	Current legal moves and whether a player can follow suit, when known.
10.2 Recommendation output
For each user turn, show one recommended card, one or more alternatives, a short explanation, a confidence label, and the key assumptions. The user must choose and confirm the actual card. The app records both the recommendation and the card the user ultimately plays so future analysis can compare advice with outcomes.
10.3 Suggested analysis features
Feature	Description
Known-card tracking	Remove played, wasted, and transferred cards from the unseen-card pool.
Suit exhaustion inference	If a player legally plays off-suit in a normal round, record that they had no card of the required suit at that moment.
Remaining-card probability	Estimate possible opponent holdings from unseen cards and known hand sizes.
Trick risk	Estimate the chance a candidate card is overtaken by a higher card of the same suit among players who may still act.
Thulla risk	Estimate the chance a later player cannot follow suit, using unseen-card distribution and historical observations.
Opponent tendencies	Measure observed tendencies such as early high-card play, suit retention, off-suit frequency, and transfer decisions.
Recommendation calibration	Compare predicted probabilities with later revealed/observed outcomes; avoid presenting weak estimates as certain.
Explainability	Show why a card is suggested, what is known, and what remains uncertain.

10.4 Opponent profiles
Maintain statistics for each friend across games, independent of seat position. Potential metrics include games played, average cards at start, Thulla given/received, frequency of off-suit plays by situation, high-card timing, voluntary transfer requests/acceptances, and tendency to lead particular suits. Only calculate a metric when enough observations exist; show sample size and avoid overconfident labels.
10.5 No magical hidden-card knowledge
The app cannot know an opponent’s cards unless those cards have been entered or revealed. Probabilities are estimates based on the unseen deck, hand counts, game events, and historical patterns. Display 'known', 'inferred', and 'unknown' distinctly.
11. Technical Architecture
Layer	Recommended technology	Responsibilities
Mobile UI	Next.js + TypeScript + Tailwind CSS	Responsive touch-first screens, card grid, table layout, friend profiles.
Installable app	PWA manifest + service worker	Home-screen installation, app shell caching, offline launch.
Local storage	IndexedDB (e.g., Dexie)	Offline game state, event queue, local friend data.
Backend/API	Next.js route handlers or a separate Node.js API	Authentication, validation, game synchronization, history queries.
Database	PostgreSQL	Persistent friends, games, events, statistics, recommendations.
ORM	Prisma or Drizzle	Schema, migrations, typed database access.
Strategy engine	TypeScript domain module	Deterministic rule engine, card probabilities, opponent statistics.
Hosting	Vercel for web/API where suitable; managed PostgreSQL	Deployment and persistent database.
Testing	Vitest/Jest + Playwright	Rule tests, API tests, mobile workflow tests.

11.1 Architecture principles
•	Keep the game rules in a standalone domain module, not inside UI components.
•	Use one authoritative game-state reducer/service to process all events.
•	Validate every event before committing it.
•	Persist events and snapshots so the user can undo or replay a game.
•	Use offline-first writes and a synchronization queue.
•	Use optimistic UI only when rollback is available.
•	Do not make the strategy engine depend on a live internet connection.
11.2 Suggested project structure
src/
  app/
    page.tsx
    game/new/
    game/[gameId]/
    friends/
    history/
    statistics/
    settings/
    api/
  components/
    cards/
    table/
    players/
    game-setup/
    recommendations/
  features/
    game/
      game-engine.ts
      turn-order.ts
      round-resolution.ts
      thulla.ts
      hand-transfer.ts
      card-ledger.ts
    strategy/
      unseen-cards.ts
      probability.ts
      opponent-profile.ts
      recommend-move.ts
  lib/
    db/
    sync/
    validation/
    auth/
  types/
  tests/
    rules/
    game-flows/
    strategy/
12. Offline Operation, Synchronization, and Backup
•	The app should load after it has been installed and cached at least once.
•	A game in progress must be saved locally after every confirmed action.
•	If internet disappears, the user can continue recording the game.
•	When connectivity returns, queued events synchronize to the server.
•	Each event should have a unique ID to prevent duplicate sync.
•	Conflicting edits must be detected rather than silently overwriting newer data.
•	Provide export/backup of game history in JSON or CSV in a later release.
•	Provide a clear last-synced indicator and a warning if data has not synchronized.
13. Privacy and Security
•	Game history is private to the account owner by default.
•	Use authentication before syncing personal game history to a cloud database.
•	Use HTTPS for all network traffic.
•	Apply authorization checks so a user can access only their own friends and games.
•	Do not expose friend profiles or game records publicly.
•	Collect only information needed for the game and strategy features.
•	Provide a way to delete a friend profile and export/delete game history, with clear handling of historical references.
14. Error Handling and Recovery
Problem	Required behaviour
Wrong card selected	Allow edit/correction and recalculate all later state if needed.
Wrong player selected	Allow changing the player on the event and replaying the event stream.
Wrong Thulla recipient	Allow correction before finalizing or through an audited correction event.
App closed during game	Restore the last saved state on next launch.
Duplicate card entry	Block the action and explain where the card is already recorded.
Card counts do not balance	Show a discrepancy report; do not silently fix card ownership.
Unexpected rule situation	Allow manual override with a note and mark the event as overridden.
Sync failure	Keep local data, retry later, and show sync status.

15. Development Phases and Deliverables
Phase	Scope	Deliverable / exit condition
0. Rule validation	Resolve open rule questions and confirm turn-order edge cases.	Signed-off rules checklist.
1. Mobile foundation	PWA shell, navigation, responsive design, local storage.	Installable app opens and saves test data.
2. Friends and setup	Friend profiles, player count, seat assignment, per-player card counts.	A game can be configured with exactly 52 cards.
3. Card picker and game tracker	52-card picker, virtual table, manual move entry, turn order.	Moves update hand/table counts correctly.
4. Round engine	First round, normal round, Thulla resolution, waste pile, safe players.	All rule test cases pass.
5. Voluntary transfer	Request to any active player, accept/reject, full-hand transfer.	Card ownership and safe status update correctly.
6. History and profiles	Persist games, player stats, seat-independent friend identity.	Past games can be reviewed.
7. Strategy engine	Unseen-card probabilities, move recommendations, explanations.	Suggestions are optional and uncertainty is displayed.
8. Cloud sync and hardening	Account, PostgreSQL sync, backup, recovery, security.	Offline/online tests pass without lost or duplicated events.

15.1 Recommended MVP
The first usable MVP should include Phases 1–5: installable mobile UI, friends, game setup, own-hand picker, virtual table, card tracking, first-round logic, normal rounds, Thulla, waste pile, and voluntary transfers. Do not delay the usable tracker while building advanced AI. Collect accurate game data first.
16. Open Questions and Assumptions to Validate
The following details were not fully specified. The developer must not silently invent a rule. Use a configurable setting or ask the user to confirm before finalizing the relevant logic.
ID	Open point	Why it matters / proposed handling
OQ-01	Exact number of players supported	User expects a configurable number; implement a flexible player count, with validation that the total is 52. Set a practical UI limit only after confirming the group’s maximum.
OQ-02	What happens if the first-round Ace of Spades holder has already become safe or is not correctly entered?	Normally the holder must be known from the initial hands. Block game start until the Ace of Spades owner is identified.
OQ-03	Turn order wording ('right side' and 'right-to-left')	Show seat order preview and allow the user to choose direction per game. Confirm the exact orientation with the user.
OQ-04	If a normal-round Thulla happens before every active player has played	Confirmed: the round stops immediately and later players do not play. Confirm whether the pile contains only cards played up to that point (recommended).
OQ-05	If the highest-card player has no active status after the round	The user’s supplied rule says the recipient starts next round, but a same-round last-card/Thulla case may make them pick up. Other edge cases need a fallback starter rule.
OQ-06	What happens if a player finishes their last card in a no-Thulla round but was not the highest card?	The stated rule says an empty hand becomes safe. Confirm the exact point at which they leave the rotation and how the next starter skips them.
OQ-07	Voluntary transfer timing and requester hand	Confirmed: request occurs before the next round; any active player can request any other active player; accepted transfer gives all remaining cards. Confirm whether the requester must have received a pile in the immediately preceding round or may request at any pre-round pause.
OQ-08	Can voluntary transfer be requested more than once before one round begins?	Current rule says only one player gives cards at a time. Recommended: allow only one completed transfer transaction per pre-round window unless the user confirms otherwise.
OQ-09	Can a player who is already safe give cards?	Current wording limits requests to active players. Treat safe players as ineligible.
OQ-10	How does the game proceed if all but one player become safe through voluntary transfers?	Recommended: the remaining active player is Bhabhi, but confirm this interpretation.

17. Acceptance Test Scenarios
The developer should automate these tests in the game-engine test suite. A release is not ready until the deterministic tests pass.
Test	Scenario	Expected result
AT-01	Create a 5-player game with counts 11, 11, 10, 10, 10.	Setup accepts the distribution because the sum is 52.
AT-02	Enter a distribution totaling 51 or 53.	Start is blocked and the exact discrepancy is shown.
AT-03	Two players attempt to receive the same card in their initial hands.	Duplicate card is blocked.
AT-04	Ace of Spades is assigned to Player C.	Player C is selected as first-round starter.
AT-05	First round: a player has no Spades and plays a Diamond.	No Thulla is awarded; all first-round cards go to waste after all players play.
AT-06	Normal round: player has the required suit.	The player must follow suit when hand ownership is known.
AT-07	Normal round: player has no required-suit card and plays another suit.	Thulla is detected; round stops immediately.
AT-08	Thulla occurs after some players have already played.	All cards currently on the table transfer to the highest required-suit card player.
AT-09	No Thulla occurs in a normal round.	All table cards move to waste; highest required-suit card player starts next.
AT-10	Player plays their last card and receives Thulla in the same round.	Player takes the full pile and remains active.
AT-11	Player’s hand becomes empty and they do not receive Thulla.	Player becomes safe and is skipped in future turns.
AT-12	Player A requests all cards from active Player D; D accepts.	All D’s cards move to A; D becomes safe.
AT-13	Player A requests cards from Player D; D rejects.	No card ownership changes.
AT-14	A friend changes seats in a new game.	Historical statistics remain attached to the same friend identity.
AT-15	App is closed during a game and reopened.	Last confirmed game state is restored.
AT-16	A card already in waste is selected again.	The action is blocked.
AT-17	Strategy engine recommends a card.	Recommendation is advisory; no card is played until the user selects it.

18. Recommended User Interface and Design Direction
•	Use a dark or green felt-inspired card-table theme with high-contrast text.
•	Make cards large enough to tap accurately on a phone.
•	Use suit symbols and red/black colors, but never rely on color alone.
•	Keep the main game screen uncluttered: table, players, current pile, and primary action.
•	Use bottom sheets or compact panels for card selection and event confirmation.
•	Make Undo and Correct Move easy to find.
•	Show clear status labels: Active, Safe, Current Turn, Starter, Thulla Recipient, and Bhabhi.
•	Use simple animations only when they do not slow down manual recording.
19. Success Metrics
•	A user can create a game and enter their own hand without assistance.
•	A user can record a player’s card in a few taps.
•	Card ownership remains consistent through ordinary rounds, Thulla, and voluntary transfers.
•	A game can be paused, resumed, and corrected without losing the event history.
•	Friend statistics remain accurate when seating changes.
•	Strategy recommendations clearly state their evidence and uncertainty.
•	The user remains in control of every move.
20. Final Build Instruction for the Development Team
Build Bhabhi Thulla AI as a private, mobile-first, installable PWA for tracking physical card games. Prioritize a reliable deterministic game engine and exact card-ownership ledger before developing AI. Implement the rules in this specification, keep uncertain edge cases configurable, and never assume hidden opponent cards. The user manually enters their own hand and observed opponent moves, selects player avatars, confirms Thulla and transfer events, and receives optional, explainable strategy recommendations. The application must never automatically choose or play a card.
Appendix A — Canonical 52-card deck
Suits: Spades (♠), Hearts (♥), Diamonds (♦), Clubs (♣). Ranks per suit: A, K, Q, J, 10, 9, 8, 7, 6, 5, 4, 3, 2. Total: 4 × 13 = 52 cards.
Appendix B — Suggested event types
Event type	Required payload
GAME_CREATED	game_id, participants, seat order, card counts, rules_version
INITIAL_HAND_ENTERED	player_id, card_ids
ROUND_STARTED	round_id, starter_id, round_number
CARD_PLAYED	round_id, player_id, card_id, sequence_no
THULLA_CONFIRMED	round_id, thulla_player_id, recipient_id, table_card_ids
ROUND_WASTED	round_id, card_ids
PLAYER_BECAME_SAFE	player_id, reason, sequence_no
TRANSFER_REQUESTED	requester_id, giver_id
TRANSFER_ACCEPTED	requester_id, giver_id, transferred_card_ids
TRANSFER_REJECTED	requester_id, giver_id
MOVE_CORRECTED	original_event_id, corrected_payload, reason
GAME_ENDED	bhabhi_player_id, final_results

