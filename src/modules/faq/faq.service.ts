import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export interface ListFaqsQuery {
  categorySlug?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function listFaqs(query: ListFaqsQuery = {}) {
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(query.pageSize ?? 20)));
  const search = query.search?.trim();

  const where: Prisma.FaqArticleWhereInput = {
    isPublished: true,
    category: {
      isActive: true,
      ...(query.categorySlug ? { slug: query.categorySlug } : {}),
    },
    ...(search
      ? {
          OR: [
            { question: { contains: search, mode: "insensitive" } },
            { answerText: { contains: search, mode: "insensitive" } },
            { plainTextSearch: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [categories, items, total] = await Promise.all([
    prisma.faqCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        slug: true,
        sortOrder: true,
      },
    }),
    prisma.faqArticle.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: {
          select: {
            id: true,
            code: true,
            name: true,
            slug: true,
          },
        },
      },
    }),
    prisma.faqArticle.count({ where }),
  ]);

  return {
    categories,
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
