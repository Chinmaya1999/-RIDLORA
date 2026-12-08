'use client';

import { Button } from '@platform/ui';
import { useActionState, useId } from 'react';
import { joinNewsletter } from '../app/actions';

export function NewsletterForm() {
  const [state, action, pending] = useActionState(joinNewsletter, { ok: false, message: '' });
  const id = useId(); // the checkout form has its own email field
  return (
    <form action={action} className="w-full max-w-md">
      <label htmlFor={id} className="text-xs uppercase tracking-[0.25em]">Hear about new collections</label>
      <div className="mt-3 flex gap-2">
        <input
          id={id} name="email" type="email" required autoComplete="email" placeholder="Email address"
          className="h-11 min-w-0 flex-1 border-b border-current bg-transparent text-sm outline-none focus-visible:border-b-2"
        />
        <Button type="submit" disabled={pending} variant="outline">{pending ? 'Joining' : 'Join'}</Button>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-muted">{state.message}</p>
    </form>
  );
}
