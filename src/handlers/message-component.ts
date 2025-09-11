import {
	APIMessageComponentInteraction,
	APIInteractionResponse,
	InteractionResponseType,
	MessageFlags,
	Routes,
	ComponentType,
} from 'discord-api-types/v10';
import { IInteractionHandler } from './interface';
import { MangaService } from '../services/manga';
import { Rest } from '../services/discord';
import { createMangaReaderComponents, parseMangaButtonId, parseMangaSelectId } from '../services/manga-reader';
import { ReadingStatusService } from '../services/reading-status';

export class MessageComponentHandler implements IInteractionHandler<MessageComponentHandler> {
	mangaService: MangaService;
	readingStatus: ReadingStatusService;
	constructor(private env: Env, private ctx: ExecutionContext, private rest: Rest) {
		this.mangaService = new MangaService(env);
		this.readingStatus = new ReadingStatusService(env.db);
	}

	async mangaNavigation(interaction: APIMessageComponentInteraction): Promise<APIInteractionResponse> {
		const customId = interaction.data.custom_id;

		if (customId.startsWith('manga-prev:') || customId.startsWith('manga-next:')) {
			return this.handleMangaButton(interaction);
		} else if (customId.startsWith('manga-read-select:')) {
			return this.handleMangaSelect(interaction);
		}

		return {
			type: InteractionResponseType.ChannelMessageWithSource,
			data: { content: 'Unknown manga component' },
		};
	}

	private async handleMangaButton(interaction: APIMessageComponentInteraction): Promise<APIInteractionResponse> {
		const { mangaId, chapter, page } = parseMangaButtonId(interaction.data.custom_id);
		const userId = interaction.member?.user.id || interaction.user!.id;
		this.ctx.waitUntil(
			(async () => {
				try {
					const [manga, pages] = await Promise.all([this.mangaService.getManga(mangaId), this.mangaService.getChapter(chapter)]);

					if (!manga || !pages || !pages.length) {
						await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
							content: 'Error loading manga data!',
						});
						return;
					}

					const components = createMangaReaderComponents({
						manga,
						chapter: manga.chapters!.find((i) => i.id === chapter)!,
						pages,
						currentPage: page,
					});

					await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
						components: [components],
						flags: MessageFlags.IsComponentsV2,
					});
					await this.readingStatus.setStatus(userId, manga, manga.chapters!.find((i) => i.id === chapter)!, page);
				} catch (error) {
					console.error('Error handling manga button:', error);
					await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
						content: 'An error occurred while loading the manga page.',
					});
				}
			})()
		);

		return {
			type: InteractionResponseType.DeferredMessageUpdate,
		};
	}

	private async handleMangaSelect(interaction: APIMessageComponentInteraction): Promise<APIInteractionResponse> {
		if (interaction.data.component_type !== ComponentType.StringSelect) {
			return {
				type: InteractionResponseType.ChannelMessageWithSource,
				data: { content: 'Invalid component type' },
			};
		}

		const selectedPage = parseInt(interaction.data.values[0], 10);
		const { mangaId, chapter } = parseMangaSelectId(interaction.data.custom_id);
		const userId = interaction.member?.user.id || interaction.user!.id;

		this.ctx.waitUntil(
			(async () => {
				try {
					const [manga, pages] = await Promise.all([this.mangaService.getManga(mangaId), this.mangaService.getChapter(chapter)]);

					if (!manga || !pages || !pages.length) {
						await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
							content: 'Error loading manga data!',
						});
						return;
					}

					const components = createMangaReaderComponents({
						manga,
						chapter: manga.chapters!.find((i) => i.id === chapter)!,
						pages,
						currentPage: selectedPage,
					});

					await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
						components: [components],
						flags: MessageFlags.IsComponentsV2,
					});

					await this.readingStatus.setStatus(userId, manga, manga.chapters!.find((i) => i.id === chapter)!, selectedPage);
				} catch (error) {
					console.error('Error handling manga select:', error);
					await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
						content: 'An error occurred while loading the manga page.',
					});
				}
			})()
		);

		return {
			type: InteractionResponseType.DeferredMessageUpdate,
		};
	}

	async handler(interaction: APIMessageComponentInteraction): Promise<APIInteractionResponse> {
		const customId = interaction.data.custom_id;

		if (customId.startsWith('manga-')) {
			return this.mangaNavigation(interaction);
		}

		return {
			type: InteractionResponseType.ChannelMessageWithSource,
			data: { content: 'Unknown component interaction' },
		};
	}
}
