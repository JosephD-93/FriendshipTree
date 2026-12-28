import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const dummy="00000000-0000-0000-0000-000000000000";
export function makeDeploymentConfig(template,databaseId,branch){
 if(branch!=="main")throw Error("Production deploy is allowed only from the main branch (WORKERS_CI_BRANCH).");
 if(typeof databaseId!=="string"||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(databaseId))||databaseId===dummy)throw Error("Set FT_D1_DATABASE_ID in Cloudflare Build variables to the existing friendshiptree-inbox database UUID. No deployment performed.");
 if(!/^name = "friendshiptree-ai"$/m.test(template)||!/^main = "worker.mjs"$/m.test(template)||!/^binding = "INBOX"$/m.test(template)||!template.includes('database_id = "'+dummy+'"'))throw Error("Unexpected Worker template; deployment stopped.");
 // Runtime variables and secrets are owned by the existing Worker. Never publish example values.
 const config=template.replace(/\[vars\]\r?\n[\s\S]*?(?=^\[|$(?![\s\S]))/m,"").replace('database_id = "'+dummy+'"','database_id = "'+databaseId+'"');
 if(config.includes("YOUR-")||config.includes(dummy)||/^\[vars\]/m.test(config))throw Error("Placeholder runtime configuration remains; deployment stopped.");
 return config.replace(/^workers_dev = true$/m,"workers_dev = true\nkeep_vars = true");
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 try{
  const template=readFileSync(new URL("./wrangler.example.toml",import.meta.url),"utf8");
  const config=makeDeploymentConfig(template,process.env.FT_D1_DATABASE_ID,process.env.WORKERS_CI_BRANCH);
  writeFileSync(new URL("./wrangler.ci.toml",import.meta.url),config,{mode:0o600});
  console.log("Prepared explicit Worker configuration. Existing runtime variables will be retained.");
 }catch(e){console.error(e.message);process.exitCode=1;}
}
