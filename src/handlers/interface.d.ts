import { APIInteractionResponse } from 'discord-api-types/v10';

export type IInteractionHandler<T> = {
	[K in keyof T]: T[K] extends (...args: any[]) => any
		? (...args: any[]) => Promise<APIInteractionResponse> | APIInteractionResponse
		: T[K];
};
