import type { ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages.js";

export function StorefrontError({ error }: ErrorComponentProps) {
	console.error(error);

	return (
		<div className="container mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
			<h1 className="text-3xl font-bold">{m.Error_title()}</h1>
			<p className="text-muted-foreground">{m.Error_message()}</p>
			{/* A full reload: the header may be missing too, if the Shop API did not answer */}
			<Button onClick={() => window.location.reload()}>{m.Error_retry()}</Button>
		</div>
	);
}
