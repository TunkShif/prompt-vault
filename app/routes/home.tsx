import {
	ClockCounterClockwiseIcon,
	PlusIcon,
	SignOutIcon,
	SparkleIcon,
	TrashIcon,
	VaultIcon,
	WarningIcon,
} from "@phosphor-icons/react";
import { and, count, desc, eq } from "drizzle-orm";
import { Form, Link, redirect, useNavigate, useSearchParams } from "react-router";
import { CopyPromptButton } from "~/components/copy-prompt-button";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import {
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
} from "~/components/ui/pagination";
import { Separator } from "~/components/ui/separator";
import { db } from "~/db/client";
import { prompt } from "~/db/schema";
import { auth } from "~/lib/auth.server";
import { authClient } from "~/lib/auth-client";
import type { Route } from "./+types/home";

const PROMPTS_PER_PAGE = 9;

export function meta() {
	return [{ title: "Prompt Vault" }, { name: "description", content: "Your authenticated Prompt Vault home." }];
}

export async function loader({ request }: Route.LoaderArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const requestUrl = new URL(request.url);
	const requestedPage = parsePageParam(requestUrl.searchParams.get("page"));
	const [{ totalPrompts }] = await db
		.select({
			totalPrompts: count(),
		})
		.from(prompt)
		.where(eq(prompt.userId, session.user.id));
	const totalPages = Math.max(1, Math.ceil(totalPrompts / PROMPTS_PER_PAGE));
	const currentPage = Math.min(requestedPage, totalPages);
	const offset = (currentPage - 1) * PROMPTS_PER_PAGE;

	if (requestUrl.searchParams.get("page") !== null && requestUrl.searchParams.get("page") !== String(currentPage)) {
		if (currentPage <= 1) {
			requestUrl.searchParams.delete("page");
		} else {
			requestUrl.searchParams.set("page", String(currentPage));
		}

		const query = requestUrl.searchParams.toString();

		throw redirect(query ? `${requestUrl.pathname}?${query}` : requestUrl.pathname);
	}

	const prompts = await db
		.select({
			id: prompt.id,
			content: prompt.content,
			createdAt: prompt.createdAt,
		})
		.from(prompt)
		.where(eq(prompt.userId, session.user.id))
		.orderBy(desc(prompt.createdAt))
		.limit(PROMPTS_PER_PAGE)
		.offset(offset);

	return {
		pagination: {
			currentPage,
			perPage: PROMPTS_PER_PAGE,
			totalPages,
			totalPrompts,
		},
		prompts,
		user: {
			name: session.user.name,
			email: session.user.email,
			image: session.user.image,
		},
	};
}

export async function action({ context, request }: Route.ActionArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const formData = await request.formData();
	const intent = String(formData.get("intent") ?? "");

	if (intent !== "delete-prompt") {
		throw new Response("Unsupported action", { status: 400 });
	}

	const promptId = Number(formData.get("promptId"));

	if (!Number.isInteger(promptId) || promptId < 1) {
		throw new Response("Not found", { status: 404 });
	}

	const [savedPrompt] = await db
		.select({
			previewKey: prompt.previewKey,
		})
		.from(prompt)
		.where(and(eq(prompt.id, promptId), eq(prompt.userId, session.user.id)))
		.limit(1);

	if (!savedPrompt) {
		throw new Response("Not found", { status: 404 });
	}

	await db.delete(prompt).where(and(eq(prompt.id, promptId), eq(prompt.userId, session.user.id)));

	try {
		await context.cloudflare.env.PROMPT_VAULT_BUCKET.delete(savedPrompt.previewKey);
	} catch (error) {
		console.error(error);
	}

	const requestUrl = new URL(request.url);
	const query = requestUrl.searchParams.toString();

	throw redirect(query ? `${requestUrl.pathname}?${query}` : requestUrl.pathname);
}

export default function Home({ loaderData }: Route.ComponentProps) {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const { pagination, prompts, user } = loaderData;
	const pageItems = getPaginationItems(pagination.currentPage, pagination.totalPages);

	async function signOut() {
		await authClient.signOut();
		navigate("/login");
	}

	function pageHref(page: number) {
		const params = new URLSearchParams(searchParams);

		if (page <= 1) {
			params.delete("page");
		} else {
			params.set("page", String(page));
		}

		const query = params.toString();

		return query ? `/?${query}` : "/";
	}

	return (
		<main className="min-h-svh bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8">
			<div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
				<header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<Badge variant="secondary">Prompt Vault</Badge>
						<h1 className="font-heading text-3xl font-semibold tracking-normal sm:text-4xl">Home</h1>
						<p className="max-w-2xl text-sm leading-6 text-muted-foreground">
							Manage saved prompts, reusable context, and the workflows tied to your account.
						</p>
					</div>
					<div className="flex flex-col gap-2 sm:flex-row">
						<Button asChild className="w-full sm:w-auto">
							<Link to="/prompts/new">
								<PlusIcon weight="bold" />
								New prompt
							</Link>
						</Button>
						<Button className="w-full sm:w-auto" type="button" variant="outline" onClick={signOut}>
							<SignOutIcon weight="bold" />
							Sign out
						</Button>
					</div>
				</header>

				<section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
					<Card>
						<CardHeader>
							<CardTitle>Vault overview</CardTitle>
							<CardDescription>Your workspace is ready for prompt collection and reuse.</CardDescription>
							<CardAction>
								<div className="grid size-10 place-items-center bg-muted text-muted-foreground">
									<VaultIcon weight="bold" />
								</div>
							</CardAction>
						</CardHeader>
						<CardContent className="grid gap-4 sm:grid-cols-2">
							<div className="border border-border p-4">
								<div className="flex items-center justify-between gap-3">
									<Badge variant="secondary">Status</Badge>
									<SparkleIcon className="size-4 text-muted-foreground" weight="bold" />
								</div>
								<p className="mt-4 font-heading text-2xl font-semibold tracking-normal">Active</p>
								<p className="mt-1 text-sm leading-6 text-muted-foreground">Your authenticated session is valid.</p>
							</div>
							<div className="border border-border p-4">
								<div className="flex items-center justify-between gap-3">
									<Badge variant="secondary">Recent</Badge>
									<ClockCounterClockwiseIcon className="size-4 text-muted-foreground" weight="bold" />
								</div>
								<p className="mt-4 font-heading text-2xl font-semibold tracking-normal">{pagination.totalPrompts}</p>
								<p className="mt-1 text-sm leading-6 text-muted-foreground">Saved prompts in your vault.</p>
							</div>
						</CardContent>
					</Card>

					<Card size="sm">
						<CardHeader>
							<CardTitle>Account</CardTitle>
							<CardDescription>Signed in with your connected identity.</CardDescription>
						</CardHeader>
						<CardContent className="space-y-5">
							<div className="flex items-center gap-4">
								<Avatar size="lg">
									{user.image ? <AvatarImage src={user.image} alt="" /> : null}
									<AvatarFallback>{getInitials(user.name)}</AvatarFallback>
								</Avatar>
								<div className="min-w-0">
									<p className="truncate font-semibold">{user.name}</p>
									<p className="truncate text-sm text-muted-foreground">{user.email}</p>
								</div>
							</div>
							<Separator />
							<div className="space-y-2 text-sm">
								<div className="flex items-center justify-between gap-3">
									<span className="text-muted-foreground">Session</span>
									<Badge>Active</Badge>
								</div>
								<div className="flex items-center justify-between gap-3">
									<span className="text-muted-foreground">Provider</span>
									<span className="font-medium">GitHub</span>
								</div>
							</div>
						</CardContent>
					</Card>
				</section>

				<section className="space-y-4">
					<div className="flex items-center justify-between gap-3">
						<div>
							<h2 className="font-heading text-2xl font-semibold tracking-normal">Saved prompts</h2>
							<p className="mt-1 text-sm text-muted-foreground">Your private prompt collection, newest first.</p>
						</div>
						<Button asChild variant="outline" className="hidden sm:inline-flex">
							<Link to="/prompts/new">
								<PlusIcon weight="bold" />
								Add
							</Link>
						</Button>
					</div>

					{prompts.length ? (
						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{prompts.map((savedPrompt) => (
								<Card key={savedPrompt.id} size="sm" className="overflow-hidden">
									<Link
										to={`/prompts/${savedPrompt.id}`}
										className="block aspect-4/3 overflow-hidden border-b border-border bg-muted"
										aria-label="View prompt details"
									>
										<img
											src={`/prompts/${savedPrompt.id}/preview`}
											alt=""
											className="size-full object-cover transition-transform duration-200 hover:scale-105"
											loading="lazy"
										/>
									</Link>
									<CardHeader>
										<CardTitle className="line-clamp-3 whitespace-pre-line text-base leading-6">
											<Link to={`/prompts/${savedPrompt.id}`} className="hover:underline">
												{promptExcerpt(savedPrompt.content)}
											</Link>
										</CardTitle>
										<CardDescription>{formatSavedDate(savedPrompt.createdAt)}</CardDescription>
										<CardAction>
											<div className="flex items-center gap-2">
												<CopyPromptButton content={savedPrompt.content} />
												<DeletePromptButton promptId={savedPrompt.id} />
											</div>
										</CardAction>
									</CardHeader>
								</Card>
							))}
						</div>
					) : (
						<Card>
							<CardContent className="flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
								<div>
									<p className="font-heading text-2xl font-semibold tracking-normal">No prompts yet</p>
									<p className="mt-1 text-sm leading-6 text-muted-foreground">
										New saved prompts will appear here with their preview images.
									</p>
								</div>
								<Button asChild>
									<Link to="/prompts/new">
										<PlusIcon weight="bold" />
										New prompt
									</Link>
								</Button>
							</CardContent>
						</Card>
					)}

					{pagination.totalPages > 1 ? (
						<div className="flex flex-col items-center gap-3 border-t border-border pt-4 sm:flex-row sm:justify-between">
							<p className="text-sm text-muted-foreground">
								Page {pagination.currentPage} of {pagination.totalPages}
							</p>
							<Pagination className="mx-0 w-auto">
								<PaginationContent>
									<PaginationItem>
										<PaginationPrevious
											href={pageHref(Math.max(1, pagination.currentPage - 1))}
											aria-disabled={pagination.currentPage === 1}
											className={pagination.currentPage === 1 ? "pointer-events-none opacity-50" : undefined}
										/>
									</PaginationItem>
									{pageItems.map((item) => (
										<PaginationItem key={item}>
											{typeof item === "number" ? (
												<PaginationLink href={pageHref(item)} isActive={item === pagination.currentPage}>
													{item}
												</PaginationLink>
											) : (
												<PaginationEllipsis />
											)}
										</PaginationItem>
									))}
									<PaginationItem>
										<PaginationNext
											href={pageHref(Math.min(pagination.totalPages, pagination.currentPage + 1))}
											aria-disabled={pagination.currentPage === pagination.totalPages}
											className={
												pagination.currentPage === pagination.totalPages ? "pointer-events-none opacity-50" : undefined
											}
										/>
									</PaginationItem>
								</PaginationContent>
							</Pagination>
						</div>
					) : null}
				</section>
			</div>
		</main>
	);
}

function DeletePromptButton({ promptId }: { promptId: number }) {
	return (
		<AlertDialog>
			<AlertDialogTrigger asChild>
				<Button type="button" variant="outline" size="icon-sm" aria-label="Delete prompt">
					<TrashIcon weight="bold" />
				</Button>
			</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogMedia>
						<WarningIcon weight="bold" />
					</AlertDialogMedia>
					<AlertDialogTitle>Delete prompt?</AlertDialogTitle>
					<AlertDialogDescription>
						This will permanently delete the saved prompt and its preview image.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>Cancel</AlertDialogCancel>
					<Form method="post">
						<input type="hidden" name="intent" value="delete-prompt" />
						<input type="hidden" name="promptId" value={promptId} />
						<Button type="submit" variant="destructive" className="w-full sm:w-auto">
							Delete
						</Button>
					</Form>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

function parsePageParam(value: string | null) {
	const page = Number(value);

	if (!Number.isInteger(page) || page < 1) {
		return 1;
	}

	return page;
}

function getPaginationItems(currentPage: number, totalPages: number) {
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, index) => index + 1);
	}

	if (currentPage <= 4) {
		return [1, 2, 3, 4, 5, "end-ellipsis", totalPages] as const;
	}

	if (currentPage >= totalPages - 3) {
		return [1, "start-ellipsis", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages] as const;
	}

	return [1, "start-ellipsis", currentPage - 1, currentPage, currentPage + 1, "end-ellipsis", totalPages] as const;
}

function promptExcerpt(content: string) {
	return content.split("\n").filter(Boolean).slice(0, 4).join("\n");
}

function formatSavedDate(value: string) {
	return new Intl.DateTimeFormat("en", {
		dateStyle: "medium",
		timeZone: "UTC",
		timeStyle: "short",
	}).format(new Date(value));
}

function getInitials(name: string) {
	const initials = name
		.split(" ")
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join("");

	return initials || "PV";
}
