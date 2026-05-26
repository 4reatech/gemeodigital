import { z } from "zod";

export const uuidParam = z.object({ id: z.string().uuid() });
export const alertIdParam = z.object({ alertId: z.string().uuid() });
export const examIdParam = z.object({ examId: z.string().uuid() });
export const therapyParam = z.object({ id: z.string().uuid(), tid: z.string().uuid() });

export const paginationQuery = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
});

export function paginate(query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  return { page, limit, offset: (page - 1) * limit };
}

export function paginatedResponse(rows, total, page, limit) {
  return {
    data: rows,
    pagination: { page, limit, total: Number(total), totalPages: Math.ceil(Number(total) / limit) || 1 }
  };
}
