import { and, eq } from "drizzle-orm";
import { redirect } from "react-router";
import { db } from "~/db/client";
import { prompt } from "~/db/schema";
import { auth } from "~/lib/auth.server";
import type { Route } from "./+types/prompts.$promptId.preview";

export async function loader({ context, params, request }: Route.LoaderArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const promptId = Number(params.promptId);

	if (!Number.isInteger(promptId)) {
		throw new Response("Not found", { status: 404 });
	}

	const [savedPrompt] = await db
		.select({
			previewContentType: prompt.previewContentType,
			previewKey: prompt.previewKey,
		})
		.from(prompt)
		.where(and(eq(prompt.id, promptId), eq(prompt.userId, session.user.id)))
		.limit(1);

	if (!savedPrompt) {
		throw new Response("Not found", { status: 404 });
	}

	const object = await context.cloudflare.env.PROMPT_VAULT_BUCKET.get(savedPrompt.previewKey);

	if (!object) {
		throw new Response("Not found", { status: 404 });
	}

	return new Response(object.body, {
		headers: {
			"Cache-Control": "private, max-age=3600",
			"Content-Type": object.httpMetadata?.contentType ?? savedPrompt.previewContentType,
			ETag: object.httpEtag,
		},
	});
}
