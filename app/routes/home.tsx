import { MagnifyingGlassIcon, PencilSimpleIcon, PlusIcon, SignOutIcon } from "@phosphor-icons/react";
import { and, count, desc, eq, like } from "drizzle-orm";
import { Link, redirect, useNavigate, useSearchParams } from "react-router";
import { CopyPromptButton } from "~/components/copy-prompt-button";
import { DeletePromptButton } from "~/components/delete-prompt-button";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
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
import { Input } from "~/components/ui/input";
import { db } from "~/db/client";
import { prompt } from "~/db/schema";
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
	const query = requestUrl.searchParams.get("q")?.trim() ?? "";
	const where = query
		? and(eq(prompt.userId, session.user.id), like(prompt.content, `%${query}%`))
		: eq(prompt.userId, session.user.id);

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

	return {
		pagination: {
			currentPage,
			perPage: PROMPTS_PER_PAGE,
			totalPages,
			totalPrompts,
		},
		prompts,
		query,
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
	const { pagination, prompts, query, user } = loaderData;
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

				{!query && pagination.totalPrompts === 0 ? (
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
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<form method="get" action="/" className="w-full sm:max-w-sm">
								<div className="relative">
									<MagnifyingGlassIcon
										className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
										weight="bold"
									/>
									<Input
										name="q"
										type="search"
										placeholder="Search prompts by keyword…"
										defaultValue={query}
										className="pl-9"
										autoComplete="off"
									/>
								</div>
							</form>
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
									</Card>
								))}
							</div>
						) : (
							<Card>
								<CardContent className="flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
									<div>
										<p className="font-heading text-2xl font-semibold tracking-normal">No prompts match “{query}”</p>
										<p className="mt-1 text-sm leading-6 text-muted-foreground">
											Try a different keyword or clear the search to see all prompts.
										</p>
									</div>
									<Button asChild variant="outline">
										<Link to="/">Clear search</Link>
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
