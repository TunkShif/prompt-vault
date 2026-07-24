import { ArrowLeftIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import { and, eq } from "drizzle-orm";
import { Form, Link, redirect, useActionData, useNavigation } from "react-router";
import { TagInput } from "~/components/tag-input";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Textarea } from "~/components/ui/textarea";
import { db } from "~/db/client";
import { prompt, promptTag, tag } from "~/db/schema";
import { auth } from "~/lib/auth.server";
import { syncPromptTags } from "~/lib/tags.server";
import type { Route } from "./+types/prompts.$promptId.edit";

type ActionData = {
	error?: string;
	fieldErrors?: {
		content?: string;
	};
	values?: {
		content?: string;
	};
};

export function meta({ loaderData }: Route.MetaArgs) {
	const title = loaderData?.savedPrompt ? `Edit ${promptTitle(loaderData.savedPrompt.content)}` : "Edit Prompt";

	return [{ title: `${title} | Prompt Vault` }, { name: "description", content: "Edit saved prompt text." }];
}

export async function loader({ params, request }: Route.LoaderArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const promptId = parsePromptId(params.promptId);
	const [savedPrompt] = await db
		.select({
			id: prompt.id,
			content: prompt.content,
		})
		.from(prompt)
		.where(and(eq(prompt.id, promptId), eq(prompt.userId, session.user.id)))
		.limit(1);

	if (!savedPrompt) {
		throw new Response("Not found", { status: 404 });
	}

	const existingTags = await db
		.select({ name: tag.name })
		.from(tag)
		.where(eq(tag.userId, session.user.id))
		.orderBy(tag.name);

	const currentPromptTags = await db
		.select({ name: tag.name })
		.from(tag)
		.innerJoin(promptTag, eq(promptTag.tagId, tag.id))
		.where(eq(promptTag.promptId, promptId));

	return {
		currentTags: currentPromptTags.map((row) => row.name),
		existingTags: existingTags.map((row) => row.name),
		savedPrompt,
	};
}

export async function action({ params, request }: Route.ActionArgs): Promise<ActionData | Response> {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const promptId = parsePromptId(params.promptId);
	const formData = await request.formData();
	const content = String(formData.get("content") ?? "").trim();
	const fieldErrors: ActionData["fieldErrors"] = {};

	if (!content) {
		fieldErrors.content = "Enter a prompt.";
	}

	if (fieldErrors.content) {
		return {
			fieldErrors,
			values: { content },
		};
	}

	const result = await db
		.update(prompt)
		.set({ content })
		.where(and(eq(prompt.id, promptId), eq(prompt.userId, session.user.id)))
		.returning({ id: prompt.id });

	if (!result.length) {
		throw new Response("Not found", { status: 404 });
	}

	const tagNames = formData.getAll("tags").map((value) => String(value));
	await syncPromptTags(promptId, session.user.id, tagNames);

	throw redirect(`/prompts/${promptId}`);
}

export default function EditPrompt({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<ActionData>();
	const navigation = useNavigation();
	const { savedPrompt } = loaderData;
	const isSubmitting = navigation.state === "submitting";

	return (
		<main className="min-h-svh bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8">
			<div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
				<header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<Button asChild variant="ghost" className="-ml-3 w-fit">
							<Link to={`/prompts/${savedPrompt.id}`}>
								<ArrowLeftIcon weight="bold" />
								Back
							</Link>
						</Button>
						<h1 className="font-heading text-3xl font-semibold tracking-normal sm:text-4xl">Edit prompt</h1>
						<p className="max-w-2xl text-sm leading-6 text-muted-foreground">
							Update the saved prompt text. The preview image stays unchanged.
						</p>
					</div>
				</header>

				<Card>
					<div className="overflow-auto border-b border-border bg-muted p-3">
						<img
							src={`/prompts/${savedPrompt.id}/preview`}
							alt=""
							className="h-auto max-h-[60svh] max-w-full object-contain"
							loading="eager"
						/>
					</div>
					<CardHeader>
						<CardTitle>Prompt text</CardTitle>
						<CardDescription>
							Only the prompt content can be edited. The preview image is shown for reference.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Form method="post" className="space-y-8">
							{actionData?.error ? (
								<div
									className="border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
									role="alert"
								>
									{actionData.error}
								</div>
							) : null}

							<FieldGroup>
								<Field data-invalid={Boolean(actionData?.fieldErrors?.content)}>
									<FieldLabel htmlFor="content">Prompt</FieldLabel>
									<Textarea
										id="content"
										name="content"
										className="min-h-72 resize-y"
										placeholder="Paste or write the full prompt..."
										defaultValue={actionData?.values?.content ?? savedPrompt.content}
										aria-invalid={Boolean(actionData?.fieldErrors?.content)}
										required
									/>
									<FieldDescription>The preview image for this prompt will not change.</FieldDescription>
									<FieldError>{actionData?.fieldErrors?.content}</FieldError>
								</Field>

								<Field>
									<FieldLabel htmlFor="tags">Tags</FieldLabel>
									<TagInput
										name="tags"
										defaultTags={loaderData.currentTags}
										suggestions={loaderData.existingTags}
										placeholder="Add tags (press Enter to add)…"
									/>
									<FieldDescription>
										Tag your prompt to find it faster later. New tags are created automatically.
									</FieldDescription>
								</Field>
							</FieldGroup>

							<div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:justify-end">
								<Button asChild type="button" variant="outline">
									<Link to={`/prompts/${savedPrompt.id}`}>Cancel</Link>
								</Button>
								<Button type="submit" disabled={isSubmitting}>
									<PencilSimpleIcon weight="bold" />
									{isSubmitting ? "Saving..." : "Save changes"}
								</Button>
							</div>
						</Form>
					</CardContent>
				</Card>
			</div>
		</main>
	);
}

function parsePromptId(value: string | undefined) {
	const promptId = Number(value);

	if (!Number.isInteger(promptId) || promptId < 1) {
		throw new Response("Not found", { status: 404 });
	}

	return promptId;
}

function promptTitle(content: string) {
	return content.split("\n").find(Boolean)?.slice(0, 96) || "Untitled prompt";
}
