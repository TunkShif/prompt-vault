import { and, eq } from "drizzle-orm";
import { db } from "~/db/client";
import { prompt } from "~/db/schema";

export async function deletePromptForUser({
	bucket,
	promptId,
	userId,
}: {
	bucket: R2Bucket;
	promptId: number;
	userId: string;
}) {
	const [savedPrompt] = await db
		.select({
			previewKey: prompt.previewKey,
		})
		.from(prompt)
		.where(and(eq(prompt.id, promptId), eq(prompt.userId, userId)))
		.limit(1);

	if (!savedPrompt) {
		return false;
	}

	await db.delete(prompt).where(and(eq(prompt.id, promptId), eq(prompt.userId, userId)));

	try {
		await bucket.delete(savedPrompt.previewKey);
	} catch (error) {
		console.error(error);
	}

	return true;
}
