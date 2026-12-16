import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lines,destination} from '../public/guide.mjs'
import {SPACES} from '../public/life-rules.mjs'

test('每个落点和逆流出口都有中文提示和有效音频',()=>{
  for(const t of SPACES){
    assert.equal(destination({departure:t,path:[{layer:t.layer,pos:t.i}]}),t.kind)
    assert.ok(lines[t.kind])
  }
  assert.equal(destination({departure:{layer:'rough'},path:[{layer:'plain',pos:6}]}),'exit')
  for(const key of Object.keys(lines)){
    const wav=readFileSync(new URL('../public/voice/'+key+'.wav',import.meta.url))
    assert.equal(wav.toString('ascii',0,4),'RIFF')
    assert.ok(wav.length>22050)
  }
})
