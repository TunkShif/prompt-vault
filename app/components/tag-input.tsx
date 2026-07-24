import { XIcon } from "@phosphor-icons/react";
import { useId, useState, type KeyboardEvent } from "react";
import { Badge } from "~/components/ui/badge";

type TagInputProps = {
	/** Hidden input name; one hidden input per selected tag is rendered. */
	name: string;
	/** Tags to pre-populate (edit mode). Values should already be lowercased. */
	defaultTags?: string[];
	/** Existing user tag names to offer as autocomplete suggestions. */
	suggestions?: string[];
	placeholder?: string;
};

/**
 * Token input for assigning tags: type a name, Enter to add a chip, Backspace
 * on an empty input removes the trailing chip. A `<datalist>` offers native
 * autocomplete from `suggestions` while still accepting arbitrary free text,
 * which supports creating brand-new tags inline. Tag names are forced
 * lowercased on add to match the schema convention.
 */
export function TagInput({ name, defaultTags = [], suggestions = [], placeholder = "Add a tag…" }: TagInputProps) {
	const datalistId = useId();
	const [tags, setTags] = useState<string[]>(defaultTags);
	const [input, setInput] = useState("");

	function addTag(value: string) {
		const next = value.trim().toLowerCase();
		if (next && !tags.includes(next)) {
			setTags([...tags, next]);
		}
		setInput("");
	}

	function removeTag(tag: string) {
		setTags(tags.filter((item) => item !== tag));
	}

	function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.key === "Enter") {
			event.preventDefault();
			addTag(input);
			return;
		}

		if (event.key === "Backspace" && input === "" && tags.length > 0) {
			setTags(tags.slice(0, -1));
		}
	}

	return (
		<div>
			<div className="flex min-h-10 flex-wrap items-center gap-1.5 border-b border-input py-1.5 focus-within:border-b-ring">
				{tags.map((tag) => (
					<Badge key={tag} variant="secondary" className="gap-1 font-sans text-xs normal-case tracking-normal">
						{tag}
						<button
							type="button"
							onClick={() => removeTag(tag)}
							className="opacity-50 hover:opacity-100"
							aria-label={`Remove ${tag}`}
						>
							<XIcon className="size-3" />
						</button>
					</Badge>
				))}
				<input
					type="text"
					value={input}
					onChange={(event) => setInput(event.target.value)}
					onKeyDown={handleKeyDown}
					list={datalistId}
					placeholder={tags.length === 0 ? placeholder : undefined}
					autoComplete="off"
					className="min-w-16 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
				/>
			</div>
			<datalist id={datalistId}>
				{suggestions.map((tag) => (
					<option key={tag} value={tag} />
				))}
			</datalist>
			{tags.map((tag) => (
				<input key={tag} type="hidden" name={name} value={tag} />
			))}
		</div>
	);
}
