'use server';

import { revalidatePath } from 'next/cache';
import { create, member } from '@/lib/__slug__';
import { requireAuth } from '@/lib/auth-server';

export async function save(form:FormData) {
  const {user}=await requireAuth('/__slug__');
  const id=form.get('id');
  const data={name:form.get('name')};
  if(id) await member(user.id,String(id),form.has('delete')?'DELETE':'PATCH',data);
  else await create(user.id,data);
  revalidatePath('/__slug__');
}
