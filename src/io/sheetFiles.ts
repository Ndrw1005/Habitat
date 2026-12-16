import { download } from './download'

function svgData(el: SVGSVGElement) {
  if (el.querySelector('[data-paper-controls]')) {
    el = el.cloneNode(true) as SVGSVGElement
    el.querySelectorAll('[data-paper-controls]').forEach((element) => element.remove())
  }
  return new XMLSerializer().serializeToString(el)
}

export function exportSVG(el: SVGSVGElement, name: string) {
  download(svgData(el), name + '.svg', 'image/svg+xml')
}
export async function exportPacket(paper: HTMLDivElement, name: string) {
  const pages = Array.from(paper.querySelectorAll<SVGSVGElement>(':scope > svg'))
  const { zipSync, strToU8 } = await import('three/examples/jsm/libs/fflate.module.js')
  const files: Record<string, Uint8Array> = {}
  for (const el of pages) {
    const safe = (el.dataset.filename ?? 'Sheet').replace(/[^\p{L}\p{N} ._-]/gu, '-').slice(0, 96)
    files['A-' + el.dataset.number + ' ' + safe + '.svg'] = strToU8(svgData(el))
  }
  const bytes = zipSync(files, { level: 4 })
  download(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }), name + '.zip')
}
export async function exportPNG(el: SVGSVGElement, name: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 4200
  canvas.height = 2970
  const image = new Image()
  const svg = el.cloneNode(true) as SVGSVGElement
  svg.setAttribute('width', String(canvas.width))
  svg.setAttribute('height', String(canvas.height))
  const url = URL.createObjectURL(new Blob([svgData(svg)], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    image.src = url
    await image.decode()
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error()
    ctx.drawImage(image, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw Error()
    download(blob, name + '.png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
