import { PencilSimpleIcon, PlusIcon, SignOutIcon } from "@phosphor-icons/react";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { Link, redirect, useNavigate, useSearchParams } from "react-router";
import { CopyPromptButton } from "~/components/copy-prompt-button";
import { DeletePromptButton } from "~/components/delete-prompt-button";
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
import { db } from "~/db/client";
import { prompt, promptTag, tag } from "~/db/schema";
import { auth } from "~/lib/auth.server";
import { authClient } from "~/lib/auth-client";
import type { Route } from "./+types/home";

const PROMPTS_PER_PAGE = 12;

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
	const selectedTagIds = parseTagsParam(requestUrl.searchParams.get("tags"));

	const userIdFilter = eq(prompt.userId, session.user.id);
	const where =
		selectedTagIds.length > 0
			? and(
					userIdFilter,
					inArray(
						prompt.id,
						db
							.select({ promptId: promptTag.promptId })
							.from(promptTag)
							.where(inArray(promptTag.tagId, selectedTagIds))
							.groupBy(promptTag.promptId)
							.having(sql`count(distinct ${promptTag.tagId}) = ${selectedTagIds.length}`),
					),
				)
			: userIdFilter;

	const [{ totalPrompts }] = await db
		.select({
			totalPrompts: count(),
		})
		.from(prompt)
		.where(where);
	const totalPages = Math.max(1, Math.ceil(totalPrompts / PROMPTS_PER_PAGE));
	const currentPage = Math.min(requestedPage, totalPages);
	const offset = (currentPage - 1) * PROMPTS_PER_PAGE;

	if (requestUrl.searchParams.get("page") !== null && requestUrl.searchParams.get("page") !== String(currentPage)) {
		if (currentPage <= 1) {
			requestUrl.searchParams.delete("page");
		} else {
			requestUrl.searchParams.set("page", String(currentPage));
		}

		const q = requestUrl.searchParams.toString();

		throw redirect(q ? `${requestUrl.pathname}?${q}` : requestUrl.pathname);
	}

	const prompts = await db
		.select({
			id: prompt.id,
			content: prompt.content,
			createdAt: prompt.createdAt,
		})
		.from(prompt)
		.where(where)
		.orderBy(desc(prompt.createdAt))
		.limit(PROMPTS_PER_PAGE)
		.offset(offset);

	const allTags = await db
		.select({
			id: tag.id,
			name: tag.name,
			count: count(promptTag.promptId),
		})
		.from(tag)
		.leftJoin(promptTag, eq(promptTag.tagId, tag.id))
		.where(eq(tag.userId, session.user.id))
		.groupBy(tag.id, tag.name)
		.orderBy(desc(count(promptTag.promptId)));

	const promptTags =
		prompts.length > 0
			? groupTagsByPrompt(
					(
						await db
							.select({
								promptId: promptTag.promptId,
								tagId: tag.id,
								name: tag.name,
							})
							.from(promptTag)
							.innerJoin(tag, eq(tag.id, promptTag.tagId))
							.where(
								inArray(
									promptTag.promptId,
									prompts.map((row) => row.id),
								),
							)
					).filter((row): row is { promptId: number; tagId: number; name: string } => row.promptId !== null),
				)
			: {};

	return {
		allTags: allTags.map((row) => ({ id: row.id, name: row.name, count: row.count })),
		pagination: {
			currentPage,
			perPage: PROMPTS_PER_PAGE,
			totalPages,
			totalPrompts,
		},
		prompts: prompts.map((row) => ({
			...row,
			tags: promptTags[row.id] ?? [],
		})),
		selectedTagIds,
		user: {
			name: session.user.name,
			email: session.user.email,
			image: session.user.image,
		},
	};
}

export default function Home({ loaderData }: Route.ComponentProps) {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const { allTags, pagination, prompts, selectedTagIds, user } = loaderData;
	const pageItems = getPaginationItems(pagination.currentPage, pagination.totalPages);
	const hasTags = allTags.length > 0;
	const showEmptyVault = !selectedTagIds.length && pagination.totalPrompts === 0;
	const showFilteredEmpty = Boolean(selectedTagIds.length) && prompts.length === 0;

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

		const q = params.toString();

		return q ? `/?${q}` : "/";
	}

	function tagToggleHref(tagId: number) {
		const params = new URLSearchParams(searchParams);
		const next = selectedTagIds.includes(tagId)
			? selectedTagIds.filter((id) => id !== tagId)
			: [...selectedTagIds, tagId];
		params.delete("page");
		if (next.length === 0) {
			params.delete("tags");
		} else {
			params.set("tags", next.join(","));
		}
		const q = params.toString();
		return q ? `/?${q}` : "/";
	}

	return (
		<main className="min-h-svh bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8">
			<div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
				<header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-3">
						<Avatar>
							{user.image ? <AvatarImage src={user.image} alt="" /> : null}
							<AvatarFallback>{getInitials(user.name)}</AvatarFallback>
						</Avatar>
						<div className="min-w-0">
							<p className="truncate font-semibold">{user.name}</p>
							<p className="truncate text-sm text-muted-foreground">{user.email}</p>
						</div>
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

				{showEmptyVault ? (
					<section>
						<Card>
							<CardContent className="flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
								<div>
									<p className="font-heading text-2xl font-semibold tracking-normal">No prompts yet</p>
									<p className="mt-1 text-sm leading-6 text-muted-foreground">
										Create your first prompt to start building your vault.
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
					</section>
				) : (
					<section className="space-y-4">
						{hasTags ? (
							<div className="flex flex-col gap-2">
								<div className="flex flex-wrap gap-2">
									{allTags.map((item) => {
										const active = selectedTagIds.includes(item.id);
										return (
											<Badge key={item.id} variant={active ? "default" : "secondary"} asChild>
												<Link to={tagToggleHref(item.id)}>
													{item.name}
													<span className="ml-1 text-muted-foreground">{item.count}</span>
												</Link>
											</Badge>
										);
									})}
								</div>
								{selectedTagIds.length > 1 ? (
									<p className="text-xs text-muted-foreground">Showing prompts that include all selected tags.</p>
								) : null}
							</div>
						) : null}

						<div className="flex items-center justify-between gap-3">
							<h2 className="font-heading text-2xl font-semibold tracking-normal">Saved prompts</h2>
							<p className="text-sm text-muted-foreground">
								{pagination.totalPrompts} {pagination.totalPrompts === 1 ? "prompt" : "prompts"}
							</p>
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
													<Button asChild variant="outline" size="icon-sm">
														<Link to={`/prompts/${savedPrompt.id}/edit`} aria-label="Edit prompt">
															<PencilSimpleIcon weight="bold" />
														</Link>
													</Button>
													<DeletePromptButton
														promptId={savedPrompt.id}
														redirectTo={searchParams.toString() ? `/?${searchParams.toString()}` : "/"}
													/>
												</div>
											</CardAction>
										</CardHeader>
										{savedPrompt.tags.length > 0 ? (
											<CardContent className="flex flex-wrap gap-1.5 pt-0">
												{savedPrompt.tags.slice(0, 2).map((item) => (
													<Badge key={item.id} variant="secondary" asChild>
														<Link to={tagToggleHref(item.id)}>{item.name}</Link>
													</Badge>
												))}
												{savedPrompt.tags.length > 2 ? (
													<Badge variant="secondary">+{savedPrompt.tags.length - 2}</Badge>
												) : null}
											</CardContent>
										) : null}
									</Card>
								))}
							</div>
						) : showFilteredEmpty ? (
							<Card>
								<CardContent className="flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
									<div>
										<p className="font-heading text-2xl font-semibold tracking-normal">
											No prompts match the selected tags
										</p>
										<p className="mt-1 text-sm leading-6 text-muted-foreground">
											Try removing one of the selected tags to widen the results.
										</p>
									</div>
									<Button asChild variant="outline">
										<Link to="/">Clear filters</Link>
									</Button>
								</CardContent>
							</Card>
						) : null}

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
													pagination.currentPage === pagination.totalPages
														? "pointer-events-none opacity-50"
														: undefined
												}
											/>
										</PaginationItem>
									</PaginationContent>
								</Pagination>
							</div>
						) : null}
					</section>
				)}
			</div>
		</main>
	);
}

function parsePageParam(value: string | null) {
	const page = Number(value);

	if (!Number.isInteger(page) || page < 1) {
		return 1;
	}

	return page;
}

function parseTagsParam(value: string | null): number[] {
	if (!value) {
		return [];
	}

	return [
		...new Set(
			value
				.split(",")
				.map((id) => Number(id))
				.filter((id) => Number.isInteger(id) && id > 0),
		),
	];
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

function groupTagsByPrompt(rows: { promptId: number; tagId: number; name: string }[]) {
	return rows.reduce<Record<number, { id: number; name: string }[]>>((acc, row) => {
		(acc[row.promptId] ??= []).push({ id: row.tagId, name: row.name });
		return acc;
	}, {});
}
