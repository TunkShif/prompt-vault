import { ArrowLeftIcon, CalendarBlankIcon, CheckIcon, CopyIcon, ImageSquareIcon } from "@phosphor-icons/react";
import { and, eq } from "drizzle-orm";
import { useState } from "react";
import { Link, redirect } from "react-router";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Separator } from "~/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "~/components/ui/tooltip";
import { db } from "~/db/client";
import { prompt } from "~/db/schema";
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

	return { savedPrompt };
}

export default function PromptDetails({ loaderData }: Route.ComponentProps) {
	const { savedPrompt } = loaderData;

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
								<CopyPromptButton content={savedPrompt.content} />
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

function CopyPromptButton({ content }: { content: string }) {
	const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

	async function copyPrompt() {
		try {
			await copyText(content);
			setCopyState("copied");
			window.setTimeout(() => setCopyState("idle"), 1600);
		} catch {
			setCopyState("failed");
			window.setTimeout(() => setCopyState("idle"), 2200);
		}
	}

	const isCopied = copyState === "copied";
	const label = isCopied ? "Copied" : "Copy prompt";

	return (
		<TooltipProvider>
			<Tooltip>
				<TooltipTrigger asChild>
					<Button type="button" variant="outline" size="sm" onClick={copyPrompt} aria-label={label}>
						{isCopied ? <CheckIcon weight="bold" /> : <CopyIcon weight="bold" />}
						{label}
					</Button>
				</TooltipTrigger>
				<TooltipContent>{copyState === "failed" ? "Copy failed" : label}</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
}

async function copyText(value: string) {
	if (navigator.clipboard?.writeText) {
		await navigator.clipboard.writeText(value);
		return;
	}

	const textarea = document.createElement("textarea");
	textarea.value = value;
	textarea.setAttribute("readonly", "");
	textarea.style.position = "fixed";
	textarea.style.top = "0";
	textarea.style.left = "-9999px";
	document.body.appendChild(textarea);
	textarea.select();

	try {
		if (!document.execCommand("copy")) {
			throw new Error("Copy command failed.");
		}
	} finally {
		textarea.parentNode?.removeChild(textarea);
	}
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
