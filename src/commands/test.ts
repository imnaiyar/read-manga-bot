import {
	APIApplicationCommandOption,
	ApplicationCommandOptionType,
	ApplicationCommandType,
	ApplicationIntegrationType,
	InteractionContextType,
	type RESTPostAPIApplicationCommandsJSONBody,
} from 'discord-api-types/v10';

export const command: RESTPostAPIApplicationCommandsJSONBody = {
	name: 'test',
	description: 'A test command',
	type: ApplicationCommandType.ChatInput,
	integration_types: [ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall],
};

const READ_OPTIONS: APIApplicationCommandOption = {
	name: 'read',
	description: 'read a manga',
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: 'manga',
			description: 'The manga to read',
			required: true,
			autocomplete: true,
			type: ApplicationCommandOptionType.String,
		},
		{
			name: 'chapter',
			description: 'The chapter to read',
			required: true,
			type: ApplicationCommandOptionType.String,
			autocomplete: true,
		},
	],
};

const CONTINUE_OPTIONS: APIApplicationCommandOption = {
	name: 'continue',
	description: 'Continue reading a manga',
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: 'manga',
			description: 'The manga to continue reading',
			required: true,
			autocomplete: true,
			type: ApplicationCommandOptionType.String,
		},
	],
};

export const manga: RESTPostAPIApplicationCommandsJSONBody = {
	name: 'manga',
	description: 'Read meang',
	type: ApplicationCommandType.ChatInput,
	integration_types: [ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall],
	contexts: [InteractionContextType.BotDM, InteractionContextType.Guild, InteractionContextType.PrivateChannel],
	options: [READ_OPTIONS, CONTINUE_OPTIONS],
};
