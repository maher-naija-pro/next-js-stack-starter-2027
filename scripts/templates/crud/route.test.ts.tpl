import {describe,expect,it,vi} from 'vitest';
import {prisma} from '@/lib/prisma';
import {POST} from './route';

vi.mock('@/lib/auth-server',()=>({requireApiSession:async()=>({user:{id:'owner'}})}));
vi.mock('@/lib/prisma',()=>({prisma:{__delegate__:{create:vi.fn().mockResolvedValue({name:'Demo'})}}}));
const send=(name:string)=>POST(new Request('http://localhost/api/__slug__',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,userId:'other'}),
}));

describe('__Model__',()=>{
  it('rejects blank names',async()=>{expect((await send(' ')).status).toBe(400);});
  it('uses the authenticated owner',async()=>{
    expect((await send('Demo')).status).toBe(201);
    expect(prisma.__delegate__.create).toHaveBeenCalledWith({data:{userId:'owner',name:'Demo'}});
  });
});
