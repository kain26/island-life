import {basename} from 'node:path'
import {readFileSync,writeFileSync,cpSync,mkdirSync,rmSync,existsSync} from 'node:fs'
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

// Give the entry point and its dependency graph content-based URLs. Keep
// existing module paths available for tabs opened before this release.
const {metafile}=await build({
  entryPoints:['public/main.mjs'],outdir:out,bundle:true,splitting:true,
  format:'esm',entryNames:'game-[hash]',chunkNames:'part-[hash]',
  external:['./engine/*','./rtk.mjs'],metafile:true
})
const entry=Object.keys(metafile.outputs).find(file=>metafile.outputs[file].entryPoint==='public/main.mjs')
const html=readFileSync(out+'/index.html','utf8')
writeFileSync(out+'/index.html',html.replace('src="main.mjs"','src="'+basename(entry)+'"'))
