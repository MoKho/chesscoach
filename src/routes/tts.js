import { jsonResponse } from "./chat.js";

const GROQ_TTS_URL = "https://api.groq.com/openai/v1/audio/speech";
const GROQ_TTS_MODEL = "canopylabs/orpheus-v1-english";
const MAX_BODY_BYTES = 4 * 1024;
const MAX_INPUT_CHARS = 300;
const ALLOWED_VOICES = new Set(["autumn", "diana", "hannah", "austin", "daniel", "troy"]);

export async function handleTts(request, env) {
	if (request.method !== "POST") {
		return jsonResponse({ error: "Method not allowed" }, 405, { Allow: "POST" });
	}

	const contentLength = Number(request.headers.get("content-length") || 0);
	if (contentLength > MAX_BODY_BYTES) {
		return jsonResponse({ error: "Request body too large." }, 413);
	}

	let rawText;
	try {
		rawText = await request.text();
	} catch {
		return jsonResponse({ error: "Invalid request body." }, 400);
	}

	if (rawText.length > MAX_BODY_BYTES) {
		return jsonResponse({ error: "Request body too large." }, 413);
	}

	let payload;
	try {
		payload = JSON.parse(rawText);
	} catch {
		return jsonResponse({ error: "Invalid JSON payload." }, 400);
	}

	if (!payload || typeof payload !== "object") {
		return jsonResponse({ error: "Invalid JSON object." }, 400);
	}

	const input = typeof payload.input === "string" ? payload.input.trim() : "";
	if (!input) {
		return jsonResponse({ error: "Missing or empty 'input' string." }, 400);
	}
	if (input.length > MAX_INPUT_CHARS) {
		return jsonResponse(
			{ error: `'input' exceeds maximum length of ${MAX_INPUT_CHARS} characters.` },
			400
		);
	}

	let voice = "autumn";
	if (payload.voice !== undefined) {
		if (typeof payload.voice !== "string" || !ALLOWED_VOICES.has(payload.voice)) {
			return jsonResponse({ error: "Invalid 'voice' selection." }, 400);
		}
		voice = payload.voice;
	}

	const apiKey = typeof env.GROQ_API_KEY === "string" ? env.GROQ_API_KEY.trim() : "";
	if (!apiKey) {
		return jsonResponse({ error: "Voice service is temporarily unavailable." }, 503);
	}

	const startedAt = Date.now();
	let upstreamRes;
	try {
		upstreamRes = await fetch(GROQ_TTS_URL, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${apiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				model: GROQ_TTS_MODEL,
				voice,
				response_format: "wav",
				input,
			}),
			signal: AbortSignal.timeout(15000),
		});
	} catch (err) {
		console.error(
			JSON.stringify({
				route: "/api/tts",
				status: 504,
				latencyMs: Date.now() - startedAt,
				error: err?.name || "UpstreamFetchError",
			})
		);
		return jsonResponse({ error: "Voice service timed out." }, 504);
	}

	const latencyMs = Date.now() - startedAt;

	if (upstreamRes.status === 429) {
		console.warn(JSON.stringify({ route: "/api/tts", status: 429, latencyMs, rateLimited: true }));
		const retryAfter = upstreamRes.headers.get("retry-after");
		return jsonResponse(
			{ error: "Voice service is busy, falling back to browser speech." },
			429,
			retryAfter ? { "Retry-After": retryAfter } : {}
		);
	}

	if (!upstreamRes.ok) {
		console.error(JSON.stringify({ route: "/api/tts", status: upstreamRes.status, latencyMs }));
		return jsonResponse({ error: "Voice service encountered an upstream error." }, 502);
	}

	console.log(JSON.stringify({ route: "/api/tts", status: 200, latencyMs }));
	return new Response(upstreamRes.body, {
		status: 200,
		headers: {
			"Content-Type": "audio/wav",
			"Cache-Control": "no-store",
		},
	});
}
