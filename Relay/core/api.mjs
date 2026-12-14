import {apply,seed,tick,view} from "./desk.mjs";

export async function api(request,store){
  const real=Date.now(), headers={"cache-control":"no-store"};
  try {
    const write=request.method==="POST";
    if(write && !request.headers.get("content-type")?.startsWith("application/json"))throw Error("Expected JSON");
    const raw=write?await request.text():"";
    if(raw.length>4096)throw Error("Message is too large");
    const action=write?JSON.parse(raw):null;
    for(let i=0;i<4;i++){
      const row=await store.read();
      const data=row?JSON.parse(row.payload):seed(real);
      const changed=tick(data,real+data.offset);
      if(action && action.type!=="tick")apply(data,action,real);
      if(!row||changed||(action&&action.type!=="tick")){
        const payload=JSON.stringify(data);
        if(payload.length>1400000)throw Error("Demo storage limit reached");
        if(!await store.save(row?.revision??0,payload))continue;
      }
      return Response.json(view(data,real),{headers});
    }
    throw Error("The desk is busy. Refresh and retry.");
  }catch(e){
    return Response.json({error:e.message},{status:400,headers});
  }
}
