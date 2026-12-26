# Changelog

All notable changes to **Chess Coach Studio** are documented in this file.

## v2.5.0 — 2026-12-26
- Added `askAICoachForReview()` and `runGameReview()` for natural, plain-language post-game coaching using Maia's key moments and previous comments (no chess notation).
- Game-over states (checkmate, stalemate, draws) now automatically trigger and speak the Coach's review without requiring a button click.
- Kept offline summary as fallback when no API key is configured or the LLM call fails.

## v2.4.4 — 2026-12-26
- Added `[Maia]` console logging in `handlePlayerMove()` showing Maia's before/after WDL, win probabilities, top-3 policy moves, and the assessment summary sent to the LLM.

## v2.4.3 — 2026-12-26
- Switched `chess.js` CDN script from `0.13.4` (ESM-only `export`) to `0.10.3` (classic global `var Chess`) to fix `Uncaught SyntaxError: Unexpected token 'export'`.

## v2.4.2 — 2026-12-26
- Removed embedded changelog array and modal from index.html (CHANGELOG.md is now the single source of truth).
- Replaced ambiguous "My" variable labels in prompts with clear role binding ("User's move (Color)" and "Coach's move (Color)").
- Updated taunt and coach prompt instructions to focus on coaching communication over narration, eliminating move numbers and algebraic coordinates.
- Removed unhelpful taunt examples.

## v2.4.1 — 2026-12-25
- Rewrote the coaching and taunt prompts in `askAICoachForMaiaMove()` with a terse, high-density spoken persona ("single, punchy spoken line", zero filler, no chess notation or move numbers).
- Added few-shot examples covering user mistakes/blunders, user great finds, AI traps, AI mistakes, and routine taunts.
- Removed all mentions of "Maia" from the LLM system and user prompts so the opponent speaks naturally in first person (`"I"`).
- Left `VoiceCoach.speak()` chunking unchanged (no hard character cap).

## v2.4.0 — 2026-12-25
- Integrated **`chess.js` (v0.13.4)** as the single source of truth for move validation, FEN, SAN, undo, and all official game-over flags (`game_over()`, `in_checkmate()`, `in_stalemate()`, `insufficient_material()`, `in_threefold_repetition()`, and `in_draw()` covering the 50-move rule).
- Kept Maia ONNX as primary move selector/evaluator and the lightweight JS candidate picker + LLM fallback route intact.

## v2.3.0 — 2026-12-25
- Added automatic insufficient-material draw detection (`K vs K`, `K+B vs K`, `K+N vs K`, and same-color `K+B vs K+B`).
- Updated `SoundFX` to play local MP3 files from `./sounds/` (`move-self.mp3`, `capture.mp3`, `castle.mp3`, `move-check.mp3`, `notify.mp3`) with automatic fallback to synthesized Web Audio API sounds.
- Added a random delay (700–1600 ms) before Maia plays on silent turns so the move is easy to follow visually.

## v2.2.1 — 2026-12-25
- Fixed Groq `openai/gpt-oss-20b` `json_validate_failed` (empty `failed_generation`) failures by broadening the retry check to automatically retry without `response_format: { type: "json_object" }` and extract JSON from the text response.
- Skipped voice TTS requests whenever an LLM completion fails so fallback error messages are never read aloud.

## v2.2.0 — 2026-12-25
- Added selective Maia-driven coaching workflow:
  - Evaluates both your move and Maia's reply using Maia's WDL win-chance swing.
  - Speaks coaching when either move is notable (blunder/mistake or exceptionally good).
  - On routine moves, stays silent ~70% of the time (instant reply, no LLM/TTS call) or gives a short playful taunt ~30% of the time.
- Added game-scoped LLM comment memory (`state.llmComments`): all previous AI comments are passed to the LLM on Maia turns so it stays consistent and avoids repeating itself. Cleared on New Game and trimmed on Undo.
- Kept the existing JS engine + LLM fallback route intact.

## v2.1.1 — 2026-12-25
- Changed AI move timing so the move executes right after the speech API response arrives (instead of waiting for audio playback to finish).
- Added clean `file://` CORS detection and an optional **Load Maia Model File** (`.onnx`) picker in AI Coach Settings so Maia can run even without a local HTTP server.

## v2.1.0 — 2026-12-25
- Added Maia ONNX neural engine (`onnxruntime-web`) loading bundled models from `models/`:
  - **Skilled** (default) → `models/maia-1100.onnx`
  - **Professional** → `models/maia-1500.onnx`
  - **World Class** → `models/maia-1900.onnx`
- Split responsibilities cleanly: Maia chooses the next move (1,858-move policy masked to legal moves + WDL output), and the LLM prompt now focuses purely on coaching commentary (`{"coaching": "..."}`).
- Kept the original local JS engine + LLM move-selection route intact as a per-turn automatic fallback if Maia fails to load or respond.
- Updated AI move timing to wait for voice coaching speech (Groq Orpheus or browser TTS fallback) to finish before playing the reply move on the board.

## v2.0.0 — 2026-12-25
- Replaced Google Gemini API with OpenAI-compatible Chat Completions API (`POST {baseUrl}/chat/completions`) supporting Groq and other providers.
- Changed default LLM model to `openai/gpt-oss-20b` on Groq (`https://api.groq.com/openai/v1`), with editable Base URL and Model fields.
- Added Groq Orpheus text-to-speech (`canopylabs/orpheus-v1-english`, default voice `autumn`, `wav` format) via `POST https://api.groq.com/openai/v1/audio/speech` with automatic chunking (≤ 200 chars) and voice selector (`autumn`, `diana`, `hannah`, `austin`, `daniel`, `troy`).
- Kept browser Web Speech API (`speechSynthesis`) as automatic fallback when Groq TTS is unavailable, disabled, or fails.
- Added version badge at the top of the page with an interactive changelog modal.
- Removed the **K+R vs K Drill** completely from the game.

## v1.0.0 — Baseline
- Initial Chess Coach Studio single-file HTML app with Gemini API coaching, browser TTS, Web Audio SFX, move hints, undo, review, clocks, and K+R vs K drill.
