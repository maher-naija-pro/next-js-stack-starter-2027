import {apiError,apiOk,handleApiError} from '@/lib/api-error';
import {requireApiSession} from '@/lib/auth-server';
import {member} from '@/lib/__slug__';

function handle(method:'GET'|'PATCH'|'DELETE'){
  return async (request:Request,context:{params:Promise<{id:string}>})=>{
    try{
      const {user}=await requireApiSession();
      const {id}=await context.params;
      const row=await member(user.id,id,method,method==='PATCH'?await request.json():undefined);
      return method==='DELETE'?new Response(null,{status:204}):apiOk(row);
    }catch(error){return error instanceof SyntaxError?apiError('Invalid JSON',400):handleApiError(error);}
  };
}
export const GET=handle('GET');
export const PATCH=handle('PATCH');
export const DELETE=handle('DELETE');
