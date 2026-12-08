export interface Owner {
  userId?: string;
  guest?: string;
}

/** A record belongs to the signed-in account that made it, or to the browser that made it. */
export function owns(owner: Owner, record: { userId: string | null; guestHash: string | null }): boolean {
  return (!!owner.userId && record.userId === owner.userId) || (!!owner.guest && record.guestHash === owner.guest);
}
