import {apiError,apiOk,handleApiError} from '@/lib/api-error';
import {requireApiSession} from '@/lib/auth-server';
import {create,list} from '@/lib/__slug__';

export async function GET(request:Request){
  try{
    const {user}=await requireApiSession();
    return apiOk(await list(user.id,new URL(request.url).searchParams));
  }catch(error){return handleApiError(error);}
}

export async function POST(request:Request){
  try{
    const {user}=await requireApiSession();
    if(!request.headers.get('content-type')?.startsWith('application/json'))return apiError('JSON required',415);
    return apiOk(await create(user.id,await request.json()),{status:201});
  }catch(error){return error instanceof SyntaxError?apiError('Invalid JSON',400):handleApiError(error);}
}
