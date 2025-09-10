/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Bind resources to your worker in `wrangler.jsonc`. After adding bindings, a type definition for the
 * `Env` object can be regenerated with `npm run cf-typegen`.
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

import { APIInteraction } from 'discord-api-types/v10';
import { ApplicationCommandHandler } from './handlers/application-command';
import { verify } from './middlewares/discord-verify';
import { InteractionHandler } from './handlers';

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === '/interactions') {
			const verified = await verify(request, env);
			if (verified instanceof Response) return verified;
			const interaction = (await request.json()) as APIInteraction;
			return new Response(JSON.stringify(await InteractionHandler(interaction, env, ctx)), {
				status: 200,
				headers: { 'Content-Type': 'application/json' },
			});
		}
		return new Response('Hello World!');
	},
} satisfies ExportedHandler<Env>;
