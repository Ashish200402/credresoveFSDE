import { env } from "cloudflare:workers";
import { api } from "../../../core/api.mjs";

export const dynamic="force-dynamic";
export async function GET(request:Request){
  const db = env.DB!;
  return api(request,{
    read:()=>db.prepare("SELECT revision,payload FROM desk WHERE id=1").first(),
    async save(revision:number,payload:string){
      const query=revision?
        db.prepare("UPDATE desk SET payload=?, revision=revision+1 WHERE id=1 AND revision=?").bind(payload,revision):
        db.prepare("INSERT OR IGNORE INTO desk(id,revision,payload) VALUES(1,1,?)").bind(payload);
      return (await query.run()).meta.changes===1;
    }
  });
}
export const POST=GET;
