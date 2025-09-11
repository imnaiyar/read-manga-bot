import {
	APIApplicationCommandInteractionDataBasicOption,
	APIChatInputApplicationCommandInteraction,
	APIInteraction,
	ApplicationCommandType,
	InteractionResponseType,
	MessageFlags,
	Routes,
} from 'discord-api-types/v10';
import { IInteractionHandler } from './interface';
import { resolveOption, resolveSubs } from '../services/utils';
import { MangaService } from '../services/manga';
import { Rest } from '../services/discord';

import { createMangaReaderComponents } from '../services/manga-reader';
import { ReadingStatusService } from '../services/reading-status';

export class ApplicationCommandHandler implements IInteractionHandler<ApplicationCommandHandler> {
	mangaService: MangaService;
	readingStatus: ReadingStatusService;
	constructor(private env: Env, private ctx: ExecutionContext, private rest: Rest, private db: D1Database) {
		this.mangaService = new MangaService(env);
		this.readingStatus = new ReadingStatusService(db);
	}
	async base(inter: APIChatInputApplicationCommandInteraction) {
		this.ctx.waitUntil(
			(async () => {
				const defer = await fetch(`${this.env.MANGA_API}/manga/mangapill/naruto`);
				const data = (await defer.json()) as { results: any[] };
				await fetch(`https://discord.com/api/v10/webhooks/${this.env.APP_ID}/${inter.token}/messages/@original`, {
					method: 'PATCH',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bot ${this.env.TOKEN}`,
					},
					body: JSON.stringify({
						content: `Found ${data.results.length} results!`,
					}),
				});
			})()
		);
		return {
			type: InteractionResponseType.DeferredChannelMessageWithSource as const,
		};
	}

	async manga({ interaction, subcommand, options }: ApplicationCommandHandlerOptions) {
		const userId = interaction.member?.user.id || interaction.user?.id;
		if (!userId) {
			return {
				type: InteractionResponseType.ChannelMessageWithSource as const,
				data: { content: 'Could not determine user.' },
			};
		}

		const manga = options.find((o) => o.name === 'manga')!;
		if (subcommand === 'read') {
			const chapter = options.find((o) => o.name === 'chapter')!;
			this.ctx.waitUntil(
				(async () => {
					const m = await this.mangaService.getManga(manga.value as string);
					const pages = await this.mangaService.getChapter(chapter.value as string);
					if (!m || !pages || !pages.length) {
						await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
							content: 'No manga or manga chapters found!',
						});
						return;
					}
					const ch = m.chapters!.find((i) => i.id === (chapter.value as string))!;
					await this.readingStatus.setStatus(userId, m, ch, 1);

					const components = createMangaReaderComponents({
						manga: m,
						chapter: ch,
						pages,
						currentPage: 1,
					});

					await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
						components: [components],
						flags: MessageFlags.IsComponentsV2,
					});
				})()
			);
			return {
				type: InteractionResponseType.DeferredChannelMessageWithSource as const,
			};
		}

		if (subcommand === 'continue') {
			this.ctx.waitUntil(
				(async () => {
					const statusList = await this.readingStatus.listStatus(userId);
					const [mv, ch, pg] = (manga.value as string).split(';');
					if (mv === 'null') {
						await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
							content: 'No reading history found.',
						});
						return;
					}
					const m = await this.mangaService.getManga(mv);
					const pages = await this.mangaService.getChapter(ch);

					if (!m || !pages || !pages.length) {
						await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
							content: 'Error loading manga data!',
						});
						return;
					}
					const chData = m.chapters!.find((i) => i.id === ch)!;

					const components = createMangaReaderComponents({
						manga: m,
						chapter: chData,
						pages,
						currentPage: parseInt(pg),
					});

					await this.rest.patch(Routes.webhookMessage(this.env.APP_ID, interaction.token), {
						components: [components],
						flags: MessageFlags.IsComponentsV2,
					});
				})()
			);
			return {
				type: InteractionResponseType.DeferredChannelMessageWithSource as const,
			};
		}

		return {
			type: InteractionResponseType.ChannelMessageWithSource as const,
			data: { content: 'Not implementd' },
		};
	}

	handler(inter: APIInteraction) {
		if (inter.type !== 2) throw new Error('hmm');
		if (inter.data.type !== ApplicationCommandType.ChatInput) throw new Error('ddsjfd');

		const command = inter.data.name;
		const options = resolveOption(inter.data.options ?? []);
		const { subcommand, subcommandGroup } = resolveSubs(inter.data.options ?? []);

		switch (command) {
			case 'test':
				return this.base(inter as APIChatInputApplicationCommandInteraction);
			case 'manga':
				return this.manga({ interaction: inter as APIChatInputApplicationCommandInteraction, options, subcommand, subcommandGroup });
			default:
				return { type: InteractionResponseType.ChannelMessageWithSource as const, data: { content: 'Unknown command' } };
		}
	}
}

export interface ApplicationCommandHandlerOptions {
	interaction: APIChatInputApplicationCommandInteraction;
	options: APIApplicationCommandInteractionDataBasicOption[];
	subcommand?: string;
	subcommandGroup?: string;
}
