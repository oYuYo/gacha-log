import type { SubmitFunction } from '$app/forms';
import { fromAction } from 'svelte/attachments';
import { enhance } from '$app/forms';

/** SvelteKit の enhance を {@attach ...} で使えるようにする */
export const enhanceForm = (submit?: SubmitFunction) =>
	fromAction<HTMLFormElement, SubmitFunction | undefined>(enhance, () => submit);
