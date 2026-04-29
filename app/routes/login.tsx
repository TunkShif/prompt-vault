import { GithubLogoIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { redirect } from "react-router";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import { Separator } from "~/components/ui/separator";
import { auth } from "~/lib/auth.server";
import { authClient } from "~/lib/auth-client";
import type { Route } from "./+types/login";

export function meta() {
	return [{ title: "Log in | Prompt Vault" }, { name: "description", content: "Log in to Prompt Vault with GitHub." }];
}

export async function loader({ request }: Route.LoaderArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (session) {
		throw redirect("/");
	}

	return null;
}

export default function Login() {
	const [isSigningIn, setIsSigningIn] = useState(false);

	async function signInWithGithub() {
		setIsSigningIn(true);

		try {
			await authClient.signIn.social({
				provider: "github",
				callbackURL: "/",
			});
		} catch {
			setIsSigningIn(false);
		}
	}

	return (
		<main className="grid min-h-svh place-items-center bg-background px-4 py-10 text-foreground">
			<Card className="w-full max-w-md">
				<CardHeader>
					<Badge variant="secondary" className="mb-3">
						Prompt Vault
					</Badge>
					<CardTitle className="text-2xl tracking-normal normal-case">Log in</CardTitle>
					<CardDescription>Use your GitHub account to access your saved prompts.</CardDescription>
				</CardHeader>
				<CardContent>
					<Button className="w-full" size="lg" type="button" onClick={signInWithGithub} disabled={isSigningIn}>
						{isSigningIn ? <SpinnerGapIcon className="animate-spin" weight="bold" /> : <GithubLogoIcon weight="bold" />}
						{isSigningIn ? "Redirecting" : "Continue with GitHub"}
					</Button>
				</CardContent>
				<CardFooter className="flex-col items-stretch gap-5">
					<Separator />
					<p className="text-center text-xs leading-5 text-muted-foreground">
						Authentication is handled by GitHub. You will return to Prompt Vault after approval.
					</p>
				</CardFooter>
			</Card>
		</main>
	);
}
