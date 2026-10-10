// 用 resvg 把 spec.json 里的 Tabler SVG 光栅化为 PNG
// 运行：<fnm node> build.cjs   （捆绑 node 因硬化运行时无法加载原生模块）
// 说明：Tabler 标准描边为 2，此处按项目需要加粗到 2.25（小尺寸显示更清楚）
const { Resvg } = require('@resvg/resvg-js')
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs')

const STROKE = '2.25'
const spec = JSON.parse(readFileSync('spec.json', 'utf8'))
mkdirSync('new', { recursive: true })

let ok = 0
const fail = []
for (const item of spec) {
  try {
    let svg = readFileSync(`svg/${item.variant}/${item.glyph}.svg`, 'utf8')
      .split('currentColor').join(item.color)
    svg = svg.replace(/stroke-width="[\d.]+"/, `stroke-width="${STROKE}"`)
    const r = new Resvg(svg, {
      fitTo: { mode: 'width', value: item.size },
      background: 'rgba(0,0,0,0)',
    })
    writeFileSync(`new/${item.out}`, r.render().asPng())
    ok++
  } catch (e) {
    fail.push(`${item.out}: ${e.message}`)
  }
}
console.log(`光栅化完成：成功 ${ok} / 共 ${spec.length}（描边 ${STROKE}）`)
if (fail.length) console.log('失败:\n  ' + fail.join('\n  '))
