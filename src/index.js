import { handleChat, jsonResponse } from "./routes/chat.js";
import { handleTts } from "./routes/tts.js";

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);

		if (url.pathname === "/api/health") {
			return jsonResponse({
				ok: true,
				service: "chesscoach",
			});
		}

		if (url.pathname === "/api/chat") {
			return handleChat(request, env);
		}

		if (url.pathname === "/api/tts") {
			return handleTts(request, env);
		}

		if (url.pathname.startsWith("/api/")) {
			return jsonResponse({ error: "Not found" }, 404);
		}

		return env.ASSETS.fetch(request);
	},
};
