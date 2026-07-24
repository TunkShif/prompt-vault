import { and, eq, notInArray } from "drizzle-orm";
import { db } from "~/db/client";
import { promptTag, tag } from "~/db/schema";

/**
 * Reconcile the set of tags on a prompt to match `tagNames`.
 *
 * 1. Normalize: lowercase, trim, dedupe, drop empties.
 * 2. For each name, look up an existing tag for the user, or insert a new one.
 * 3. Delete junction rows for tags no longer attached.
 * 4. Insert junction rows for tags now attached, ignoring conflicts.
 *
 * Tag name uniqueness is enforced by `UNIQUE(userId, name)` with all names
 * stored lowercased, so case-insensitive identity is automatic.
 */
export async function syncPromptTags(promptId: number, userId: string, rawNames: string[]): Promise<void> {
	const normalizedNames = [...new Set(rawNames.map((name) => name.trim().toLowerCase()).filter(Boolean))];

	const tagIds: number[] = [];
	for (const name of normalizedNames) {
		const [existing] = await db
			.select({ id: tag.id })
			.from(tag)
			.where(and(eq(tag.name, name), eq(tag.userId, userId)))
			.limit(1);

		if (existing) {
			tagIds.push(existing.id);
			continue;
		}

		const [created] = await db.insert(tag).values({ name, userId }).returning({ id: tag.id });
		tagIds.push(created.id);
	}

	await db
		.delete(promptTag)
		.where(
			tagIds.length > 0
				? and(eq(promptTag.promptId, promptId), notInArray(promptTag.tagId, tagIds))
				: eq(promptTag.promptId, promptId),
		);

	if (tagIds.length > 0) {
		await db
			.insert(promptTag)
			.values(tagIds.map((tagId) => ({ promptId, tagId })))
			.onConflictDoNothing();
	}
}
