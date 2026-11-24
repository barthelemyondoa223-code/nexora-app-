import { getDemoVideoSources, seedDemoVideos, type DemoVideoStyle } from '../server/demoVideosSeed.js';
import { pool } from '../server/db.js';

const styleAliases:Record<string,DemoVideoStyle>={
  histoire:'history',
  history:'history',
  'origines-culture':'origins-culture',
  'coulisses-creations':'behind-scenes',
  'produit-boutique':'product-shop',
};

function parseStyles(args:string[]):{styles?:DemoVideoStyle[];help:boolean}{
  const values:string[]=[];
  let help=false;
  for(let index=0;index<args.length;index++){
    const arg=args[index];
    if(arg==='--help'||arg==='-h'){help=true;continue;}
    if(arg==='--style'){
      const value=args[++index];
      if(!value)throw new Error('Ajoutez une valeur après --style.');
      values.push(value);
      continue;
    }
    if(arg.startsWith('--style=')){
      values.push(arg.slice('--style='.length));
      continue;
    }
    throw new Error(`Option inconnue : ${arg}`);
  }
  const styles=values.map(value=>{
    const style=styleAliases[value];
    if(!style)throw new Error(`Style inconnu : ${value}. Consultez --help.`);
    return style;
  });
  return {styles:styles.length?[...new Set(styles)]:undefined,help};
}

async function verifyMp4(url:string){
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||!parsed.pathname.toLowerCase().endsWith('.mp4')){
    throw new Error(`La vidéo doit être un fichier HTTPS .mp4 : ${url}`);
  }
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15_000);
  try{
    const response=await fetch(url,{headers:{Range:'bytes=0-1'},signal:controller.signal});
    const contentType=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    await response.body?.cancel();
    if(![200,206].includes(response.status)||contentType!=='video/mp4'){
      throw new Error(`Source vidéo indisponible (${response.status}, ${contentType??'sans type MIME'}) : ${url}`);
    }
    console.log(`Vérifiée ${response.status} ${contentType} · ${parsed.hostname}`);
  }finally{clearTimeout(timeout);}
}

async function main(){
  let parsed:{styles?:DemoVideoStyle[];help:boolean};
  try{parsed=parseStyles(process.argv.slice(2));}
  catch(error){
    console.error(error instanceof Error?error.message:'Arguments invalides.');
    process.exitCode=1;
    await pool.end();
    return;
  }
  if(parsed.help){
    console.log('Usage: npm run seed:videos -- [--style histoire|origines-culture|coulisses-creations|produit-boutique]');
    console.log('Sans --style, vérifie puis assure toutes les vidéos du catalogue idempotent.');
    await pool.end();
    return;
  }
  try{
    const urls=getDemoVideoSources(parsed.styles);
    await Promise.all(urls.map(verifyMp4));
    const count=await seedDemoVideos(parsed.styles);
    console.log(`${count} entrée${count===1?'':'s'} vidéo assurée${count===1?'':'s'} dans PostgreSQL; relancer le script ne crée pas de doublons.`);
  }catch(error){
    console.error(error instanceof Error?error.message:'Le seed vidéo a échoué.');
    process.exitCode=1;
  }finally{await pool.end();}
}

void main();
