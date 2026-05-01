import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "~/components/ui/tooltip";

type CopyPromptButtonProps = {
	content: string;
	showLabel?: boolean;
};

export function CopyPromptButton({ content, showLabel = false }: CopyPromptButtonProps) {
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
					<Button
						type="button"
						variant="outline"
						size={showLabel ? "sm" : "icon-sm"}
						onClick={copyPrompt}
						aria-label={label}
					>
						{isCopied ? <CheckIcon weight="bold" /> : <CopyIcon weight="bold" />}
						{showLabel ? label : null}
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
