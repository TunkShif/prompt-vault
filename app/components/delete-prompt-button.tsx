import { TrashIcon, WarningIcon } from "@phosphor-icons/react";
import { Form } from "react-router";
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
import { Button } from "~/components/ui/button";

type DeletePromptButtonProps = {
	action?: string;
	promptId: number;
	redirectTo?: string;
	showLabel?: boolean;
};

export function DeletePromptButton({ action, promptId, redirectTo = "/", showLabel = false }: DeletePromptButtonProps) {
	return (
		<AlertDialog>
			<AlertDialogTrigger asChild>
				<Button type="button" variant="outline" size={showLabel ? "sm" : "icon-sm"} aria-label="Delete prompt">
					<TrashIcon weight="bold" />
					{showLabel ? "Delete" : null}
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
					<Form method="post" action={action ?? `/prompts/${promptId}/delete`}>
						<input type="hidden" name="intent" value="delete-prompt" />
						<input type="hidden" name="redirectTo" value={redirectTo} />
						<Button type="submit" variant="destructive" className="w-full sm:w-auto">
							Delete
						</Button>
					</Form>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
