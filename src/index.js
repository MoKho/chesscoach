import { handleChat, jsonResponse } from "./routes/chat.js";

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
			return jsonResponse(
				{ error: `${url.pathname} is not implemented yet.` },
				501
			);
		}

		if (url.pathname.startsWith("/api/")) {
			return jsonResponse({ error: "Not found" }, 404);
		}

		return env.ASSETS.fetch(request);
	},
};
