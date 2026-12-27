// Local-only test JPEG headers. No actual user metadata is included in these fixtures.
const ascii = s => Buffer.from(s, 'utf8')
function marker(type, payload) {
  const head = Buffer.from([255, type, 0, 0])
  head.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([head, payload])
}
function exif(date = '2026:01:02 07:30:15', software = 'Adobe Photoshop Lightroom Classic 15.1') {
  const tool = ascii(software + '\0'),
    stamp = ascii(date + '\0')
  const sub = 38,
    toolOffset = sub + 18,
    dt = toolOffset + tool.length
  const tiff = Buffer.alloc(dt + stamp.length)
  tiff.write('II')
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  tiff.writeUInt16LE(2, 8)
  function field(off, id, kind, count, value) {
    tiff.writeUInt16LE(id, off)
    tiff.writeUInt16LE(kind, off + 2)
    tiff.writeUInt32LE(count, off + 4)
    tiff.writeUInt32LE(value, off + 8)
  }
  field(10, 305, 2, tool.length, toolOffset)
  field(22, 34665, 4, 1, sub)
  tiff.writeUInt16LE(1, sub)
  field(sub + 2, 36867, 2, stamp.length, dt)
  tool.copy(tiff, toolOffset)
  stamp.copy(tiff, dt)
  return marker(225, Buffer.concat([ascii('Exif\0\0'), tiff]))
}
function xmp(xml) {
  return marker(
    225,
    ascii(
      'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><rdf:Description ' +
        xml +
        '</rdf:Description></x:xmpmeta>'
    )
  )
}
function jpg(parts, data) {
  const src = data || Buffer.from([255, 216, 255, 217])
  return Buffer.concat([src.subarray(0, 2), ...parts, src.subarray(2)])
}
module.exports = { exif, xmp, jpg, marker }
