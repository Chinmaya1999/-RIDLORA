'use server';

import { subscribeToNewsletter } from '../lib/api';

export interface NewsletterState {
  message: string;
  ok: boolean;
}

export async function joinNewsletter(_previous: NewsletterState, form: FormData): Promise<NewsletterState> {
  const email = String(form.get('email') ?? '').trim();
  const ok = !!email && (await subscribeToNewsletter(email));
  return ok
    ? { ok, message: 'Thank you. You are on the list.' }
    : { ok, message: 'We could not add that address. Check it and try again.' };
}
