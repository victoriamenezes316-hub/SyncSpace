import { Document, Packer, Paragraph, TextRun, AlignmentType, PageBreak, ExternalHyperlink, Table, TableRow, TableCell, ImageRun, LevelFormat } from 'docx'
import type { JSONContent, Editor } from '@tiptap/core'

function wordRuns(node: JSONContent, level = 0): (TextRun | ExternalHyperlink)[] {
    if (node.type === 'hardBreak') return [new TextRun({ break: 1 })]
    if (node.type !== 'text') return (node.content ?? []).flatMap(child => wordRuns(child, level))
    const marks = node.marks ?? []
    const style = marks.find(m => m.type === 'textStyle')?.attrs ?? {}
    const run = new TextRun({ text: node.text ?? '', bold: level > 0 || marks.some(m => m.type === 'bold'), italics: marks.some(m => m.type === 'italic'), underline: marks.some(m => m.type === 'underline') ? {} : undefined, color: typeof style.color === 'string' && /^#[0-9a-f]{6}$/i.test(style.color) ? style.color.slice(1) : '1E293B', font: style.fontFamily || 'Arial', size: style.fontSize ? Math.round(parseFloat(style.fontSize) * (String(style.fontSize).endsWith('pt') ? 2 : 1.5)) : ([24, 36, 30, 27, 24, 21, 18][level] || 24) })
    const href = marks.find(m => m.type === 'link')?.attrs?.href
    return href ? [new ExternalHyperlink({ link: href, children: [run] })] : [run]
}

type WordList = { ordered: boolean; level: number; reference: string }

function wordBlocks(node: JSONContent, images: Map<string, ImageRun>, list?: WordList): (Paragraph | Table)[] {
    if (node.type === 'manualBreak') return [new Paragraph({ children: [new PageBreak()] })]
    if (node.type === 'bulletList' || node.type === 'orderedList') {
        const context = { ordered: node.type === 'orderedList', level: Math.min(8, list ? list.level + 1 : 0), reference: 'syncspace-numbering' }
        return (node.content ?? []).flatMap(item => wordBlocks(item, images, context))
    }
    if (node.type === 'table') return [new Table({ rows: (node.content ?? []).map(row => new TableRow({ children: (row.content ?? []).map(cell => new TableCell({ children: (cell.content ?? []).flatMap(child => wordBlocks(child, images)) })) })) })]
    if (node.type === 'paragraph' || node.type === 'heading') {
        const level = Number(node.attrs?.level ?? 1)
        const alignment = ({ left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED } as const)[(node.attrs?.textAlign ?? 'left') as 'left' | 'center' | 'right' | 'justify']
        return [new Paragraph({ children: wordRuns(node, node.type === 'heading' ? level : 0), alignment, spacing: { before: 0, after: 120, line: Math.round(Number(node.attrs?.lineSpacing || 1.7) * 240) }, ...(list ? list.ordered ? { numbering: { reference: list.reference, level: list.level } } : { bullet: { level: list.level } } : {}) })]
    }
    if (node.type === 'image') {
        const image = images.get(String(node.attrs?.src ?? ''))
        if (!image) throw new Error('An image could not be exported')
        return [new Paragraph({ children: [image] })]
    }
    return (node.content ?? []).flatMap(child => wordBlocks(child, images, list))
}

async function prepareWordImages(root: HTMLElement, maxWidth: number) {
    const images = new Map<string, ImageRun>()
    for (const img of root.querySelectorAll('img')) {
        await img.decode()
        const width = Math.min(maxWidth, img.getBoundingClientRect().width || img.naturalWidth)
        const height = width * img.naturalHeight / img.naturalWidth
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Image conversion unavailable')
        ctx.drawImage(img, 0, 0)
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image conversion failed')), 'image/png'))
        images.set(img.getAttribute('src') ?? img.src, new ImageRun({ type: 'png', data: new Uint8Array(await blob.arrayBuffer()), transformation: { width: Math.round(width), height: Math.round(height) } }))
    }
    return images
}

export async function exportDocumentWord(editor: Editor, margin: number, name: string, getBreaks: (offset: number) => boolean) {
            const m = margin * 15
            const images = await prepareWordImages(editor.view.dom, 210 * 96 / 25.4 - 2 * margin)
            const children: (Paragraph | Table)[] = []
            editor.state.doc.forEach((node, offset) => {
                const breaks = getBreaks(offset)
                if (node.type.name !== 'manualBreak' && breaks) children.push(new Paragraph({ children: [new PageBreak()] }))
                children.push(...wordBlocks(node.toJSON(), images))
            })
            const doc = new Document({ numbering: { config: [{ reference: 'syncspace-numbering', levels: Array.from({ length: 9 }, (_, level) => ({ level, format: LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720 + level * 360, hanging: 360 } } } })) }] }, styles: { default: { document: { run: { font: 'Arial', size: 24, color: '1E293B' } } } }, sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: m, bottom: m, left: m, right: m } } }, children }] })
            const blob = await Packer.toBlob(doc)
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `${name || 'Document'}.docx`
            a.click()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
}
