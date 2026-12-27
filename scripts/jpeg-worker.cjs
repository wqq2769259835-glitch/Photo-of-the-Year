// Local adaptation of jpeg-js 0.4.4. Preserve the copyright block and license.
const fs = require('node:fs')
const raw = fs.readFileSync('node_modules/jpeg-js/lib/encoder.js', 'utf8').replace(/\r/g, '')
function before(m) {
  const pos = raw.indexOf(m)
  if (pos < 0) throw Error(m)
  return pos
}
const code =
  raw.slice(0, before('this.encode = function(image,quality)')) +
  String.raw`
 // Yearly Photo adaptation: incremental scan lines, persistent DC and bit state.
 var DCY=0,DCU=0,DCV=0,width,heightTotal,nextY=0
 this.start=function(w,h,q){
  width=w;heightTotal=h;setQuality(q);byteout=[];bytenew=0;bytepos=7;
  writeWord(0xFFD8);writeAPP0();writeDQT();writeSOF0(w,h);writeDHT();writeSOS();
 }
 this.write=function(imageData,height){
  if(height<1||height+nextY>heightTotal||imageData.length!==width*height*4||(nextY+height<heightTotal&&height%8!==0))throw Error('编码行数异常')
  nextY+=height
` +
  raw.slice(
    before('var quadWidth = width*4'),
    before('// Do the bit alignment of the EOI marker')
  ) +
  String.raw`
 if(nextY===heightTotal){
` +
  raw.slice(
    before('// Do the bit alignment of the EOI marker'),
    before("if (typeof module === 'undefined') return new Uint8Array(byteout);")
  ) +
  String.raw`
 }
 const data=new Uint8Array(byteout);byteout=[];return data
 }
` +
  raw.slice(
    before('function setQuality(quality)'),
    before("if (typeof module !== 'undefined') {")
  ) +
  String.raw`
let enc
self.onmessage=({data:m})=>{
 try{
  if(m.w){enc=new JPEGEncoder(m.q);enc.start(m.w,m.h,m.q);self.postMessage({ready:true})}
  else{const chunk=enc.write(m.bytes,m.rows);self.postMessage({chunk},[chunk.buffer])}
 }catch(e){self.postMessage({error:e.message})}
}
`
fs.writeFileSync('dist/engine/lines.js', code)
