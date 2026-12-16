import {cpSync,mkdirSync,rmSync,existsSync} from 'node:fs'
import {lines} from '../public/guide.mjs'
const out='.cf-assets'
rmSync(out,{force:true,recursive:true})
cpSync('public',out,{recursive:true})
mkdirSync(out+'/engine')
for(const name of ['three.module.min.js','three.core.min.js'])
  cpSync('node_modules/three/build/'+name,out+'/engine/'+name)
for(const key of Object.keys(lines)){
  const base=out+'/voice/'+key
  cpSync(base+(existsSync(base+'.mp3')?'.mp3':'.wav'),base)
}
// Bundle locally so connecting to a room does not load third-party scripts.
const {build}=await import('esbuild')
await build({entryPoints:['@cloudflare/realtimekit'],bundle:true,minify:true,format:'esm',outfile:out+'/rtk.mjs'})
