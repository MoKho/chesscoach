import { handleChat, jsonResponse } from "./routes/chat.js";
import { handleTts } from "./routes/tts.js";

function isAllowedOrigin(request, env, requestUrl) {
	const secFetchSite = request.headers.get("sec-fetch-site");
	if (secFetchSite === "cross-site") {
		return false;
	}

	const origin = request.headers.get("origin");
	if (!origin) {
		return true;
	}

	if (origin === requestUrl.origin) {
		return true;
	}

	const isLocalHost =
		requestUrl.hostname === "localhost" || requestUrl.hostname === "127.0.0.1";
	if (isLocalHost) {
		try {
			const originUrl = new URL(origin);
			if (originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1") {
				return true;
			}
		} catch {
			return false;
		}
	}

	if (typeof env.ALLOWED_ORIGINS === "string" && env.ALLOWED_ORIGINS.trim()) {
		const allowlist = env.ALLOWED_ORIGINS.split(",")
			.map((s) => s.trim())
			.filter(Boolean);
		if (allowlist.includes(origin)) {
			return true;
		}
	}

	return false;
}

function getClientIp(request) {
	return (
		request.headers.get("cf-connecting-ip") ||
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		"local"
	);
}

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);
		const cfRay = request.headers.get("cf-ray") || undefined;

		if (url.pathname === "/api/health") {
			return jsonResponse({
				ok: true,
				service: "chesscoach",
			});
		}

		if (url.pathname === "/api/chat" || url.pathname === "/api/tts") {
			if (!isAllowedOrigin(request, env, url)) {
				console.warn(
					JSON.stringify({
						route: url.pathname,
						status: 403,
						reason: "forbidden_origin",
						cfRay,
					})
				);
				return jsonResponse({ error: "Forbidden origin" }, 403);
			}

			const limiter =
				url.pathname === "/api/chat" ? env.CHAT_RATE_LIMITER : env.TTS_RATE_LIMITER;
			if (limiter) {
				const clientIp = getClientIp(request);
				const { success } = await limiter.limit({
					key: `${clientIp}:${url.pathname}`,
				});
				if (!success) {
					console.warn(
						JSON.stringify({
							route: url.pathname,
							status: 429,
							rateLimited: true,
							cfRay,
						})
					);
					return jsonResponse(
						{ error: "Too many requests, please try again in a moment." },
						429,
						{ "Retry-After": "60" }
					);
				}
			}

			if (url.pathname === "/api/chat") {
				return handleChat(request, env);
			}
			return handleTts(request, env);
		}

		if (url.pathname.startsWith("/api/")) {
			return jsonResponse({ error: "Not found" }, 404);
		}

		return env.ASSETS.fetch(request);
	},
};
