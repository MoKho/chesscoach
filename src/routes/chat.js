const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_CHAT_MODEL = "openai/gpt-oss-20b";
const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGES = 6;
const MAX_TOTAL_CHARS = 8000;
const MAX_TOKENS = 300;
const ALLOWED_ROLES = new Set(["system", "user", "assistant"]);

export function jsonResponse(data, status = 200, extraHeaders = {}) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
			...extraHeaders,
		},
	});
}

export async function handleChat(request, env) {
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

	if (!payload || typeof payload !== "object" || !Array.isArray(payload.messages)) {
		return jsonResponse({ error: "Missing or invalid 'messages' array." }, 400);
	}

	if (payload.messages.length === 0 || payload.messages.length > MAX_MESSAGES) {
		return jsonResponse(
			{ error: `'messages' must contain between 1 and ${MAX_MESSAGES} items.` },
			400
		);
	}

	let totalChars = 0;
	const sanitizedMessages = [];
	for (const msg of payload.messages) {
		if (
			!msg ||
			typeof msg !== "object" ||
			!ALLOWED_ROLES.has(msg.role) ||
			typeof msg.content !== "string" ||
			msg.content.trim().length === 0
		) {
			return jsonResponse({ error: "Each message must have a valid role and non-empty string content." }, 400);
		}
		totalChars += msg.content.length;
		if (totalChars > MAX_TOTAL_CHARS) {
			return jsonResponse(
				{ error: `Total message length exceeds ${MAX_TOTAL_CHARS} characters.` },
				400
			);
		}
		sanitizedMessages.push({
			role: msg.role,
			content: msg.content,
		});
	}

	const apiKey = typeof env.GROQ_API_KEY === "string" ? env.GROQ_API_KEY.trim() : "";
	if (!apiKey) {
		return jsonResponse({ error: "AI coach is temporarily unavailable." }, 503);
	}

	let temperature = 0.75;
	if (typeof payload.temperature === "number" && Number.isFinite(payload.temperature)) {
		temperature = Math.min(1.2, Math.max(0, payload.temperature));
	}

	const model =
		typeof env.GROQ_CHAT_MODEL === "string" && env.GROQ_CHAT_MODEL.trim()
			? env.GROQ_CHAT_MODEL.trim()
			: DEFAULT_CHAT_MODEL;

	const upstreamBody = {
		model,
		messages: sanitizedMessages,
		temperature,
		max_tokens: MAX_TOKENS,
	};

	if (
		payload.response_format &&
		typeof payload.response_format === "object" &&
		payload.response_format.type === "json_object"
	) {
		upstreamBody.response_format = { type: "json_object" };
	}

	const startedAt = Date.now();
	let upstreamRes;
	try {
		upstreamRes = await fetch(GROQ_CHAT_URL, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${apiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify(upstreamBody),
			signal: AbortSignal.timeout(15000),
		});
	} catch (err) {
		console.error(
			JSON.stringify({
				route: "/api/chat",
				status: 504,
				latencyMs: Date.now() - startedAt,
				error: err?.name || "UpstreamFetchError",
			})
		);
		return jsonResponse({ error: "AI coach timed out. Please try again." }, 504);
	}

	const latencyMs = Date.now() - startedAt;

	if (upstreamRes.status === 429) {
		console.warn(JSON.stringify({ route: "/api/chat", status: 429, latencyMs, rateLimited: true }));
		const retryAfter = upstreamRes.headers.get("retry-after");
		return jsonResponse(
			{ error: "Coach is busy, please try again in a moment." },
			429,
			retryAfter ? { "Retry-After": retryAfter } : {}
		);
	}

	if (upstreamRes.status === 400) {
		const errBody = await upstreamRes.text().catch(() => "");
		console.warn(JSON.stringify({ route: "/api/chat", status: 400, latencyMs }));
		return new Response(errBody || JSON.stringify({ error: "Bad request" }), {
			status: 400,
			headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
		});
	}

	if (!upstreamRes.ok) {
		console.error(JSON.stringify({ route: "/api/chat", status: upstreamRes.status, latencyMs }));
		return jsonResponse({ error: "AI coach encountered an upstream error." }, 502);
	}

	console.log(JSON.stringify({ route: "/api/chat", status: 200, latencyMs }));
	return new Response(upstreamRes.body, {
		status: 200,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
		},
	});
}
