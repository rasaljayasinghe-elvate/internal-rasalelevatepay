export type GuestPublic = {
  code: string;
  name: string;
  company: string | null;
  confirmed: boolean;
  isWalkIn: boolean;
  checkedInAt: string | null;
};

export type GuestUpsert = {
  code: string;
  name: string;
  company?: string | null;
  confirmed?: boolean;
};
