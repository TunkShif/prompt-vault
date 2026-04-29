import { ClockCounterClockwiseIcon, PlusIcon, SignOutIcon, SparkleIcon, VaultIcon } from "@phosphor-icons/react";
import { desc, eq } from "drizzle-orm";
import { Link, redirect, useNavigate } from "react-router";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Separator } from "~/components/ui/separator";
import { db } from "~/db/client";
import { prompt } from "~/db/schema";
import { auth } from "~/lib/auth.server";
import { authClient } from "~/lib/auth-client";
import type { Route } from "./+types/home";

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

	const prompts = await db
		.select({
			id: prompt.id,
			content: prompt.content,
			createdAt: prompt.createdAt,
		})
		.from(prompt)
		.where(eq(prompt.userId, session.user.id))
		.orderBy(desc(prompt.createdAt))
		.limit(24);

	return {
		prompts,
		user: {
			name: session.user.name,
			email: session.user.email,
			image: session.user.image,
		},
	};
}

export default function Home({ loaderData }: Route.ComponentProps) {
	const navigate = useNavigate();
	const { prompts, user } = loaderData;

	async function signOut() {
		await authClient.signOut();
		navigate("/login");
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
								<p className="mt-4 font-heading text-2xl font-semibold tracking-normal">{prompts.length}</p>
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
									<div className="aspect-4/3 overflow-hidden border-b border-border bg-muted">
										<img
											src={`/prompts/${savedPrompt.id}/preview`}
											alt=""
											className="size-full object-cover"
											loading="lazy"
										/>
									</div>
									<CardHeader>
										<CardTitle className="line-clamp-3 whitespace-pre-line text-base leading-6">
											{promptExcerpt(savedPrompt.content)}
										</CardTitle>
										<CardDescription>{formatSavedDate(savedPrompt.createdAt)}</CardDescription>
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
				</section>
			</div>
		</main>
	);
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
