export const MOVE_SPEED = 5; // m/s
export const PLAYER_RADIUS = 0.4;
export const PICKUP_RADIUS = 2; // m from treasure center where the pickup button shows
export const PICKUP_TOLERANCE = 0.5; // server-side slack on top of PICKUP_RADIUS
export const GIFT_SCALE = 0.9; // Holiday Kit presents at this scale are about 40 cm: small enough to tuck away
export const GLOW_RANGE = 4; // m; a gift's soft glow shows only this close
export const RANKING_SIZE = 5; // live top list on every player's screen
export const HINT_SECONDS = 180; // hint turns on when this much time is left
// m; beyond this the hint stays quiet. 25 m was always-on: with 40 treasures the nearest is ~7.5 m away (median)
export const HINT_RANGE = 12;
export const PLAYER_HEIGHT = 1.8;
export const STEP_HEIGHT = 0.6; // highest ledge a walker steps onto without stairs
export const GRAVITY = 22; // m/s²
export const JUMP_SPEED = 7.5; // m/s up; peak = JUMP_SPEED² / 2g ≈ 1.28 m, so a 1.9 m ledge is the highest you can land on
export const MAX_FALL = 25; // m/s terminal speed
export const HEAD_ROOM = 1.6; // m a jump needs under a roof or deck (a bit under PLAYER_HEIGHT so beds still fit)
export const PICKUP_HEIGHT = 1.2; // max height difference between player feet and treasure
export const NAME_MAX = 12;
export const GAME_SECONDS_DEFAULT = 720; // 12 min; server env GAME_SECONDS overrides for testing
export const COUNTDOWN_MS = 3000; // 3·2·1 on every screen before the gifts can be opened
export const TICK_MS = 100; // position send + broadcast rate (10 Hz)
export const SPEED_TOLERANCE = 1.5; // server accepts moves up to this multiple of MOVE_SPEED
export const CAMERA_DISTANCE = 6;
export const CAMERA_MIN_PITCH = 0.15; // radians above horizon
export const CAMERA_MAX_PITCH = 1.2;
export const LOOK_SENSITIVITY = 0.005; // radians per drag pixel

// --- gifts, postcards, prizes (2026-11-29 "엽서 배달") ---
export const SANTA_GIFTS = 16; // easy gifts with no owner and no postcard, near the main streets
export const OWNER_STAR_MIX = [0.1, 0.6, 0.3]; // share of colleague gifts on ★ / ★★ / ★★★ spots
export const STAR_POINTS = [0, 1, 2, 3]; // ranking points by difficulty (index = stars)
export const CARD_COUNT = 3; // postcards each player holds
export const ZOOM_SECONDS = 300; // every postcard switches to its close-up when this much time is left
export const TICKET_MAX = 5; // lottery tickets per person
export const PRIZE_RANKS = 2; // top N win by rank; the rest of the prizes are drawn
export const LOTTERY_DRAWS = 3;
export const POST_RADIUS = 3; // m from the post office where its quiz can be opened
export const POST_COOLDOWN_SECONDS = 30; // wait between post office quizzes
