import { ArrowLeftIcon, ImageSquareIcon, PlusIcon } from "@phosphor-icons/react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Form, Link, redirect, useActionData, useNavigation } from "react-router";
import { eq } from "drizzle-orm";
import { TagInput } from "~/components/tag-input";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { db } from "~/db/client";
import { prompt, tag } from "~/db/schema";
import { auth } from "~/lib/auth.server";
import { syncPromptTags } from "~/lib/tags.server";
import type { Route } from "./+types/prompts.new";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

type ActionData = {
	error?: string;
	fieldErrors?: {
		content?: string;
		preview?: string;
	};
	values?: {
		content?: string;
	};
};

export function meta() {
	return [
		{ title: "New Prompt | Prompt Vault" },
		{ name: "description", content: "Save a new prompt with a preview image." },
	];
}
export async function loader({ request }: Route.LoaderArgs) {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const existingTags = await db
		.select({ name: tag.name })
		.from(tag)
		.where(eq(tag.userId, session.user.id))
		.orderBy(tag.name);

	return { existingTags: existingTags.map((row) => row.name) };
}

export async function action({ context, request }: Route.ActionArgs): Promise<ActionData | Response> {
	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!session) {
		throw redirect("/login");
	}

	const formData = await request.formData();
	const content = String(formData.get("content") ?? "").trim();
	const preview = formData.get("preview");
	const fieldErrors: ActionData["fieldErrors"] = {};

	if (!content) {
		fieldErrors.content = "Enter a prompt.";
	}

	if (!(preview instanceof File) || preview.size === 0) {
		fieldErrors.preview = "Upload a preview image.";
	} else if (!ACCEPTED_IMAGE_TYPES.has(preview.type)) {
		fieldErrors.preview = "Use a JPEG, PNG, WebP, or GIF image.";
	} else if (preview.size > MAX_IMAGE_SIZE) {
		fieldErrors.preview = "Use an image smaller than 5 MB.";
	}

	if (fieldErrors.content || fieldErrors.preview || !(preview instanceof File)) {
		return {
			fieldErrors,
			values: { content },
		};
	}

	const extension = imageExtension(preview.type);
	const previewKey = `prompts/${session.user.id}/${crypto.randomUUID()}.${extension}`;

	try {
		await context.cloudflare.env.PROMPT_VAULT_BUCKET.put(previewKey, preview.stream(), {
			httpMetadata: {
				contentType: preview.type,
			},
		});

		try {
			const [inserted] = await db
				.insert(prompt)
				.values({
					content,
					previewContentType: preview.type,
					previewKey,
					userId: session.user.id,
				})
				.returning({ id: prompt.id });

			const tagNames = formData.getAll("tags").map((value) => String(value));
			if (tagNames.length > 0) {
				await syncPromptTags(inserted.id, session.user.id, tagNames);
			}
		} catch (error) {
			await context.cloudflare.env.PROMPT_VAULT_BUCKET.delete(previewKey);
			throw error;
		}
	} catch (error) {
		console.error(error);
		return {
			error: "The prompt could not be saved. Try again.",
			values: { content },
		};
	}

	throw redirect("/");
}

export default function NewPrompt({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<ActionData>();
	const navigation = useNavigation();
	const compressionRequestId = useRef(0);
	const [compressionError, setCompressionError] = useState<string>();
	const [previewUrl, setPreviewUrl] = useState<string>();
	const [isCompressing, setIsCompressing] = useState(false);
	const isSubmitting = navigation.state === "submitting";
	const isSaving = isCompressing || isSubmitting;

	useEffect(() => {
		return () => {
			if (previewUrl) {
				URL.revokeObjectURL(previewUrl);
			}
		};
	}, [previewUrl]);

	async function handlePreviewChange(event: ChangeEvent<HTMLInputElement>) {
		const input = event.currentTarget;
		const preview = event.currentTarget.files?.[0];
		const requestId = compressionRequestId.current + 1;
		compressionRequestId.current = requestId;
		setCompressionError(undefined);
		setPreviewUrl((currentPreviewUrl) => {
			if (currentPreviewUrl) {
				URL.revokeObjectURL(currentPreviewUrl);
			}

			return undefined;
		});

		if (!preview) {
			setIsCompressing(false);
			return;
		}

		setIsCompressing(true);

		try {
			const compressedFile = await compressImage(preview);

			if (compressionRequestId.current !== requestId) {
				return;
			}

			const files = new DataTransfer();
			files.items.add(compressedFile);
			input.files = files.files;
			setPreviewUrl(URL.createObjectURL(compressedFile));
		} catch (error) {
			if (compressionRequestId.current !== requestId) {
				return;
			}

			console.error(error);
			setCompressionError("The image could not be compressed. Try a different image.");
			input.value = "";
		} finally {
			if (compressionRequestId.current === requestId) {
				setIsCompressing(false);
			}
		}
	}

	return (
		<main className="min-h-svh bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8">
			<div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
				<header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
					<div className="space-y-2">
						<Button asChild variant="ghost" className="-ml-3 w-fit">
							<Link to="/">
								<ArrowLeftIcon weight="bold" />
								Back
							</Link>
						</Button>
						<h1 className="font-heading text-3xl font-semibold tracking-normal sm:text-4xl">New prompt</h1>
						<p className="max-w-2xl text-sm leading-6 text-muted-foreground">
							Save reusable prompt text with a visual preview sample.
						</p>
					</div>
				</header>

				<Card>
					<CardHeader>
						<CardTitle>Prompt details</CardTitle>
						<CardDescription>
							Long prompts are supported. Upload one preview image for the saved prompt.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Form method="post" encType="multipart/form-data" className="space-y-8">
							{actionData?.error || compressionError ? (
								<div
									className="border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
									role="alert"
								>
									{compressionError ?? actionData?.error}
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
										defaultValue={actionData?.values?.content}
										aria-invalid={Boolean(actionData?.fieldErrors?.content)}
										required
									/>
									<FieldDescription>The first few lines will appear on your home page.</FieldDescription>
									<FieldError>{actionData?.fieldErrors?.content}</FieldError>
								</Field>

								<Field data-invalid={Boolean(actionData?.fieldErrors?.preview)}>
									<FieldLabel htmlFor="preview">Preview image</FieldLabel>
									<div className="flex items-center gap-3 border border-border p-4">
										<div className="grid size-10 shrink-0 place-items-center bg-muted text-muted-foreground">
											<ImageSquareIcon weight="bold" />
										</div>
										<Input
											id="preview"
											name="preview"
											type="file"
											accept="image/jpeg,image/png,image/webp,image/gif"
											aria-invalid={Boolean(actionData?.fieldErrors?.preview)}
											onChange={handlePreviewChange}
											required
										/>
									</div>
									{previewUrl ? (
										<div className="w-fit overflow-hidden border border-border bg-muted">
											<img src={previewUrl} alt="" className="size-24 object-cover" />
										</div>
									) : null}
									<FieldDescription>JPEG, PNG, WebP, or GIF. Maximum size is 5 MB.</FieldDescription>
									<FieldError>{actionData?.fieldErrors?.preview}</FieldError>
								</Field>

								<Field>
									<FieldLabel htmlFor="tags">Tags</FieldLabel>
									<TagInput
										name="tags"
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
									<Link to="/">Cancel</Link>
								</Button>
								<Button type="submit" disabled={isSaving}>
									<PlusIcon weight="bold" />
									{isCompressing ? "Compressing..." : isSubmitting ? "Saving..." : "Save prompt"}
								</Button>
							</div>
						</Form>
					</CardContent>
				</Card>
			</div>
		</main>
	);
}

async function compressImage(file: File) {
	const { default: Compressor } = await import("compressorjs");

	return new Promise<File>((resolve, reject) => {
		new Compressor(file, {
			quality: 0.7,
			maxWidth: 4096,
			maxHeight: 4096,
			success(result) {
				if (result instanceof File) {
					resolve(result);
					return;
				}

				resolve(
					new File([result], file.name, {
						type: result.type || file.type,
						lastModified: Date.now(),
					}),
				);
			},
			error(error) {
				reject(error);
			},
		});
	});
}

function imageExtension(contentType: string) {
	switch (contentType) {
		case "image/jpeg":
			return "jpg";
		case "image/png":
			return "png";
		case "image/webp":
			return "webp";
		case "image/gif":
			return "gif";
		default:
			return "bin";
	}
}
