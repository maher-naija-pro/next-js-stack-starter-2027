import { z } from 'zod';
import { AppError } from '@/lib/api-error';
import { prisma } from '@/lib/prisma';

export const input = z.object({ name: z.string().trim().min(1).max(120) });
export const idSchema = z.uuid();

export async function list(userId: string, query: URLSearchParams) {
  const page = z.coerce.number().int().min(1).max(100000).catch(1).parse(query.get('page'));
  const q = (query.get('q') ?? '').trim().slice(0, 120);
  const where = { userId, name: { contains: q, mode: 'insensitive' as const } };
  const [rows,total] = await prisma.$transaction([
    prisma.__delegate__.findMany({ where, take: 20, skip: (page-1)*20, orderBy: {id:'desc'} }),
    prisma.__delegate__.count({where}),
  ]);
  return {rows,total,page,q};
}

export function create(userId: string, raw: unknown) {
  return prisma.__delegate__.create({ data: {userId, ...input.parse(raw)} });
}

export async function member(userId:string,id:string,method:'GET'|'DELETE'|'PATCH',raw?:unknown){
  const where={userId,id:idSchema.parse(id)};
  const row=method==='GET' ? await prisma.__delegate__.findFirst({where})
    : method==='PATCH' ? (await prisma.__delegate__.updateManyAndReturn({where,data:input.parse(raw)}))[0]
    : (await prisma.__delegate__.deleteMany({where})).count;
  if(!row) throw new AppError('Not found',404,'NOT_FOUND');
  return row;
}
