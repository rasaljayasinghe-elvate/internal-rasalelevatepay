export type GuestPublic = {
  code: string;
  name: string;
  company: string | null;
  photoUrl: string | null;
  linkedinUrl: string | null;
  confirmed: boolean;
  isWalkIn: boolean;
  checkedInAt: string | null;
};

export type GuestUpsert = {
  code: string;
  name: string;
  company?: string | null;
  confirmed?: boolean;
  /** When null/undefined/empty on upsert of an existing guest, existing photo is preserved. */
  photoUrl?: string | null;
  /** When null/undefined/empty on upsert of an existing guest, existing LinkedIn is preserved. */
  linkedinUrl?: string | null;
};
