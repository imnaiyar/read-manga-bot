import {
	APIApplicationCommandAutocompleteInteraction,
	APIApplicationCommandInteractionDataBasicOption,
	APIApplicationCommandInteractionDataOption,
	APIApplicationCommandOptionChoice,
	APIInteractionResponse,
	ApplicationCommandOptionType,
	InteractionResponseType,
	InteractionType,
} from 'discord-api-types/v10';
import { IInteractionHandler } from './interface';
import { MangaService } from '../services/manga';
import { ReadingStatusService } from '../services/reading-status';

type AutoCompoleteHandlerData = {
	options: APIApplicationCommandInteractionDataBasicOption<InteractionType.ApplicationCommandAutocomplete>[];
	focused: APIApplicationCommandInteractionDataBasicOption;
	subcommand?: string;
	subcommandGroup?: string;
	interaction: APIApplicationCommandAutocompleteInteraction;
};

export class AutocompleteHandler implements IInteractionHandler<AutocompleteHandler> {
	private mangaService: MangaService;
	private readingStatus: ReadingStatusService;
	constructor(private env: Env, private ctx: ExecutionContext) {
		this.mangaService = new MangaService(env);
		this.readingStatus = new ReadingStatusService(env.db);
	}
	async manga({ focused, subcommand, options, interaction }: AutoCompoleteHandlerData): Promise<APIInteractionResponse> {
		const user = interaction.member?.user || interaction.user!;
		const query = focused.value;
		const now = Date.now();
		const choices: APIApplicationCommandOptionChoice[] = [];
		if (subcommand === 'read') {
			const manga = options.find((o) => o.name === 'manga');
			const chapter = options.find((o) => o.name === 'chapter');
			switch (focused.name) {
				case 'manga':
					choices.push(
						...(await this.mangaService.searchManga(query as string).then((mangas) =>
							mangas.slice(0, 25).map((manga) => ({
								name: manga.title.length > 100 ? manga.title.slice(0, 97) + '...' : manga.title,
								value: manga.id,
							}))
						))
					);
					break;
				case 'chapter': {
					if (!manga || !manga.value) choices.push({ name: 'Select a manga first', value: 'null' });
					else {
						const mangaData = await this.mangaService.getManga(manga.value as string);
						if (!mangaData || !mangaData.chapters) {
							choices.push({ name: 'No chapters found', value: 'null' });
							break;
						}
						choices.push(
							...mangaData.chapters
								.filter((ch) => ch.chapter.includes(query as string))
								.slice(0, 25)
								.map((ch) => ({
									name: ch.title.length > 100 ? ch.title.slice(0, 97) + '...' : ch.title,
									value: ch.id,
								}))
						);
					}
				}
			}
		}

		if (subcommand === 'continue') {
			const s = await this.readingStatus.listStatus(user.id);
			if (!s.length) choices.push({ name: 'No reading history found', value: 'null' });

			choices.push(
				...s
					.filter((status) => status.manga_name.includes(query as string) || status.chapter_name.includes(query as string))
					.map((status) => ({
						name: `${status.manga_name} - ${status.chapter_name} (Page ${status.page})`,
						value: `${status.manga_id};${status.chapter_id};${status.page}`,
					}))
					.slice(0, 25)
			);
		}

		return {
			type: InteractionResponseType.ApplicationCommandAutocompleteResult,
			data: {
				choices,
			},
		};
	}
	async handler(inter: APIApplicationCommandAutocompleteInteraction) {
		const commandName = inter.data.name;
		let subcommandGroup: string | undefined;
		let subcommand: string | undefined;
		const options: APIApplicationCommandInteractionDataBasicOption[] = [];

		const mapOptions = (
			opts: APIApplicationCommandInteractionDataOption<InteractionType.ApplicationCommandAutocomplete>[] | undefined
		): void => {
			if (!opts) return;

			for (const option of opts) {
				if (option.type === ApplicationCommandOptionType.SubcommandGroup) {
					subcommandGroup = option.name;
					mapOptions(option.options);
				} else if (option.type === ApplicationCommandOptionType.Subcommand) {
					subcommand = option.name;
					mapOptions(option.options);
				} else {
					options.push(option as APIApplicationCommandInteractionDataBasicOption);
				}
			}
		};

		mapOptions(inter.data.options);
		const focused = options.find((o) => 'focused' in o && o.focused)!;
		switch (commandName) {
			case 'manga':
				return this.manga({ interaction: inter, options, focused, subcommand, subcommandGroup });
			default:
				return {
					type: InteractionResponseType.ApplicationCommandAutocompleteResult as const,
					data: {
						choices: [
							{
								name: 'Invalid Command',
								value: 'Error',
							},
						],
					},
				};
		}
	}
}
