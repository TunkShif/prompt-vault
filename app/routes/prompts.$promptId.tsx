import { ArrowLeftIcon, CalendarBlankIcon, ImageSquareIcon, PencilSimpleIcon, TagIcon } from "@phosphor-icons/react";
import { and, eq } from "drizzle-orm";
import { Link, redirect } from "react-router";
import { CopyPromptButton } from "~/components/copy-prompt-button";
import { DeletePromptButton } from "~/components/delete-prompt-button";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Separator } from "~/components/ui/separator";
import { db } from "~/db/client";
import { prompt, promptTag, tag } from "~/db/schema";
import { auth } from "~/lib/auth.server";
import type { Route } from "./+types/prompts.$promptId";

export function meta({ loaderData }: Route.MetaArgs) {
	const title = loaderData?.savedPrompt
		? `${promptTitle(loaderData.savedPrompt.content)} | Prompt Vault`
		: "Prompt | Prompt Vault";

	return [{ title }, { name: "description", content: "View a saved prompt and its preview image." }];
}

export async function loader({ params, request }: Route.LoaderArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const promptId = Number(params.promptId);

	if (!Number.isInteger(promptId) || promptId < 1) {
		throw new Response("Not found", { status: 404 });
	}

	const [savedPrompt] = await db
		.select({
			id: prompt.id,
			content: prompt.content,
			createdAt: prompt.createdAt,
			updatedAt: prompt.updatedAt,
		})
		.from(prompt)
		.where(and(eq(prompt.id, promptId), eq(prompt.userId, session.user.id)))
		.limit(1);

	if (!savedPrompt) {
		throw new Response("Not found", { status: 404 });
	}

	const promptTags = await db
		.select({ id: tag.id, name: tag.name })
		.from(tag)
		.innerJoin(promptTag, eq(promptTag.tagId, tag.id))
		.where(eq(promptTag.promptId, promptId));

	return { savedPrompt, tags: promptTags };
}

export default function PromptDetails({ loaderData }: Route.ComponentProps) {
	const { savedPrompt, tags } = loaderData;

	return (
		<main className="min-h-svh bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8">
			<div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
				<header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<Button asChild variant="ghost" className="-ml-3 w-fit">
							<Link to="/">
								<ArrowLeftIcon weight="bold" />
								Back
							</Link>
						</Button>
						<Badge variant="secondary">Saved prompt</Badge>
						<h1 className="max-w-4xl whitespace-pre-line font-heading text-3xl font-semibold tracking-normal sm:text-4xl">
							{promptTitle(savedPrompt.content)}
						</h1>
					</div>
				</header>

				<section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
					<Card className="overflow-hidden">
						<div className="overflow-auto border-b border-border bg-muted p-3">
							<img
								src={`/prompts/${savedPrompt.id}/preview`}
								alt=""
								className="h-auto max-h-[80svh] max-w-full object-contain"
								loading="eager"
							/>
						</div>
						<CardHeader>
							<CardTitle>Prompt</CardTitle>
							<CardDescription>Full saved prompt content.</CardDescription>
							<CardAction>
								<div className="flex items-center gap-2">
									<CopyPromptButton content={savedPrompt.content} showLabel />
									<Button asChild variant="outline" size="sm">
										<Link to={`/prompts/${savedPrompt.id}/edit`}>
											<PencilSimpleIcon weight="bold" />
											Edit
										</Link>
									</Button>
									<DeletePromptButton promptId={savedPrompt.id} showLabel />
								</div>
							</CardAction>
						</CardHeader>
						<CardContent>
							<pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-foreground">
								{savedPrompt.content}
							</pre>
						</CardContent>
					</Card>

					<div className="space-y-6">
						<Card size="sm">
							<CardHeader>
								<CardTitle>Details</CardTitle>
								<CardDescription>Metadata for this saved prompt.</CardDescription>
							</CardHeader>
							<CardContent className="space-y-5">
								<div className="flex items-start gap-3">
									<div className="grid size-9 shrink-0 place-items-center bg-muted text-muted-foreground">
										<CalendarBlankIcon weight="bold" />
									</div>
									<div>
										<p className="text-sm font-medium">Created</p>
										<p className="text-sm text-muted-foreground">{formatSavedDate(savedPrompt.createdAt)}</p>
									</div>
								</div>
								<Separator />
								<div className="flex items-start gap-3">
									<div className="grid size-9 shrink-0 place-items-center bg-muted text-muted-foreground">
										<CalendarBlankIcon weight="bold" />
									</div>
									<div>
										<p className="text-sm font-medium">Updated</p>
										<p className="text-sm text-muted-foreground">{formatSavedDate(savedPrompt.updatedAt)}</p>
									</div>
								</div>
								<Separator />
								<div className="flex items-start gap-3">
									<div className="grid size-9 shrink-0 place-items-center bg-muted text-muted-foreground">
										<ImageSquareIcon weight="bold" />
									</div>
									<div>
										<p className="text-sm font-medium">Preview</p>
										<p className="text-sm text-muted-foreground">Private image stored with this prompt.</p>
									</div>
								</div>
								{tags.length > 0 ? (
									<>
										<Separator />
										<div className="flex items-start gap-3">
											<div className="grid size-9 shrink-0 place-items-center bg-muted text-muted-foreground">
												<TagIcon weight="bold" />
											</div>
											<div className="flex flex-wrap gap-1.5 pt-1">
												{tags.map((item) => (
													<Badge key={item.id} variant="secondary" asChild>
														<Link to={`/?tags=${item.id}`}>{item.name}</Link>
													</Badge>
												))}
											</div>
										</div>
									</>
								) : null}
							</CardContent>
						</Card>

						<Button asChild className="w-full" variant="outline">
							<Link to="/">Return home</Link>
						</Button>
					</div>
				</section>
			</div>
		</main>
	);
}

function promptTitle(content: string) {
	return content.split("\n").find(Boolean)?.slice(0, 96) || "Untitled prompt";
}

function formatSavedDate(value: string) {
	return new Intl.DateTimeFormat("en", {
		dateStyle: "medium",
		timeZone: "UTC",
		timeStyle: "short",
	}).format(new Date(value));
}
