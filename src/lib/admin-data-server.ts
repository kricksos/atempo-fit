import type { User } from "@supabase/supabase-js";

import type { createAdminClient } from "@/lib/supabase/admin";

export async function loadAdminPages<T>(load: (from: number, to: number) => PromiseLike<{ data: T[] | null; count: number | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;
  for (;;) {
    const { data, count, error } = await load(rows.length, rows.length + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!data || count === null) throw new Error("No se pudieron cargar los datos de administración.");
    rows.push(...data);
    if (rows.length >= count) return rows;
    if (!data.length) throw new Error("No se pudieron cargar todas las páginas de administración.");
  }
}

export async function loadAdminUsers(db: ReturnType<typeof createAdminClient>) {
  const users: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
}
