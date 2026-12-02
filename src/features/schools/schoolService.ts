import type { SupabaseClient } from "@supabase/supabase-js";

export type SchoolRole = "owner" | "admin" | "teacher";

export type SchoolSummary = {
  id: string;
  name: string;
  role: SchoolRole;
};

export async function getUserSchool(
  client: SupabaseClient,
  userId: string,
): Promise<SchoolSummary | null> {
  const { data: membership, error: membershipError } = await client
    .from("school_memberships")
    .select("school_id, role")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (membershipError) throw membershipError;
  if (!membership) return null;

  const { data: school, error: schoolError } = await client
    .from("schools")
    .select("id, name")
    .eq("id", membership.school_id)
    .single();

  if (schoolError) throw schoolError;

  return {
    id: school.id,
    name: school.name,
    role: membership.role as SchoolRole,
  };
}
