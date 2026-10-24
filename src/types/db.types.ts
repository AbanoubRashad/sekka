// Placeholder until `pnpm db:types` generates the real file from the local database.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type AnyTable = {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; role: Database["public"]["Enums"]["user_role"]; full_name: string | null };
        Insert: { id: string; full_name?: string | null };
        Update: { full_name?: string | null };
        Relationships: [];
      };
      [key: string]: AnyTable;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: { user_role: "customer" | "partner" | "courier" | "admin" };
    CompositeTypes: Record<string, never>;
  };
};
