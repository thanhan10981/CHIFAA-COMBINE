import {NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {supabaseConfig} from '@/lib/supabase/config';

export const dynamic='force-dynamic';

/** Hands a bank notice, byte for byte, to the database, which checks the signature. No key is kept here. */
export async function POST(request:Request){
 const config=supabaseConfig(),head=(name:string)=>request.headers.get('x-mona-'+name)??request.headers.get('x-sepay-'+name)??'';
 const signature=head('signature'),timestamp=head('timestamp');
 if(!config||!signature||!timestamp)return NextResponse.json({success:false},{status:401});
 const body=await request.text();
 if(body.length>20_000)return NextResponse.json({success:false},{status:413});
 const {data,error}=await createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc('bank_transfer_receive',{p_body:body,p_timestamp:timestamp,p_signature:signature});
 // Any answer other than success makes the service keep the notice for another try.
 if(error)return NextResponse.json({success:false},{status:error.message.includes('BAD_SIGNATURE')?401:error.message.includes('INVALID_NOTICE')?400:500});
 return NextResponse.json(data);
}
