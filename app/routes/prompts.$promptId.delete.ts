import { redirect } from "react-router";
import { auth } from "~/lib/auth.server";
import { deletePromptForUser } from "~/lib/prompts.server";
import type { Route } from "./+types/prompts.$promptId.delete";

export async function action({ context, params, request }: Route.ActionArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const promptId = parsePromptId(params.promptId);
	const formData = await request.formData();
	const intent = String(formData.get("intent") ?? "");

	if (intent !== "delete-prompt") {
		throw new Response("Unsupported action", { status: 400 });
	}

	const deleted = await deletePromptForUser({
		bucket: context.cloudflare.env.PROMPT_VAULT_BUCKET,
		promptId,
		userId: session.user.id,
	});

	if (!deleted) {
		throw new Response("Not found", { status: 404 });
	}

	throw redirect(safeRedirectPath(String(formData.get("redirectTo") ?? "")));
}

export async function loader() {
	throw new Response("Not found", { status: 404 });
}

function parsePromptId(value: string | undefined) {
	const promptId = Number(value);

	if (!Number.isInteger(promptId) || promptId < 1) {
		throw new Response("Not found", { status: 404 });
	}

	return promptId;
}

function safeRedirectPath(value: string) {
	if (value.startsWith("/") && !value.startsWith("//")) {
		return value;
	}

	return "/";
}
