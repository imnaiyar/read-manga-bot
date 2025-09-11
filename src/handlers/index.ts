import { APIInteraction, InteractionResponseType, InteractionType } from 'discord-api-types/v10';
import { ApplicationCommandHandler } from './application-command';
import { AutocompleteHandler } from './autocomplete';
import { MessageComponentHandler } from './message-component';
import { Rest } from '../services/discord';

export function InteractionHandler(interaction: APIInteraction, env: Env, ctx: ExecutionContext) {
	const type = interaction.type;
	const rest = new Rest(env);
	switch (type) {
		case InteractionType.ApplicationCommand:
			return new ApplicationCommandHandler(env, ctx, rest, env.db).handler(interaction);

		case InteractionType.ApplicationCommandAutocomplete:
			return new AutocompleteHandler(env, ctx).handler(interaction);

		case InteractionType.MessageComponent:
			return new MessageComponentHandler(env, ctx, rest).handler(interaction);

		default:
			return {
				type: InteractionResponseType.ChannelMessageWithSource,
				data: { content: 'Unknown interaction type' },
			};
	}
}
