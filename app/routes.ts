import { index, type RouteConfig, route } from "@react-router/dev/routes";

export default [
	index("routes/home.tsx"),
	route("login", "routes/login.tsx"),
	route("prompts/new", "routes/prompts.new.tsx"),
	route("prompts/:promptId", "routes/prompts.$promptId.tsx"),
	route("prompts/:promptId/delete", "routes/prompts.$promptId.delete.ts"),
	route("prompts/:promptId/edit", "routes/prompts.$promptId.edit.tsx"),
	route("prompts/:promptId/preview", "routes/prompts.$promptId.preview.ts"),
	route("api/auth/*", "routes/api.auth.$.ts"),
] satisfies RouteConfig;
