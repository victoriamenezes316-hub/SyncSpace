import { useEditor, EditorContent, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TextStyle, FontSize, Color, FontFamily } from '@tiptap/extension-text-style'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import Highlight from '@tiptap/extension-highlight'
import CharacterCount from '@tiptap/extension-character-count'
import { useRef, useState, useEffect, type CSSProperties } from 'react'
import { Node, Extension } from '@tiptap/core'
import { TableMap } from '@tiptap/pm/tables'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Undo2, Redo2, AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, Link2, Image as ImageIcon, Table2, Search, ChevronDown, Highlighter, SeparatorHorizontal } from 'lucide-react'
import './DocumentEditor.css'
import './DocumentHeader.css'

const paginationKey = new PluginKey<DecorationSet>('syncspacePagination')
const PAGE_HEIGHT = 297 * 96 / 25.4
const PAGE_GAP = 24

// Keep one ProseMirror document; page spacers are visual decorations only.
const Pagination = Extension.create({
    name: 'syncspacePagination',
    addProseMirrorPlugins() {
        return [new Plugin<DecorationSet>({
            key: paginationKey,
            state: {
                init: () => DecorationSet.empty,
                apply(tr, previous) {
                    return tr.getMeta(paginationKey) ?? previous.map(tr.mapping, tr.doc)
                },
            },
            props: { decorations: state => paginationKey.getState(state) },
            view(view) {
                let frame = 0
                let signature = ''
                let destroyed = false
                const measure = () => {
                    if (destroyed || view.dom.classList.contains('table-resizing')) return
                    const root = view.dom
                    const margin = parseFloat(getComputedStyle(root).paddingTop) || 96
                    const usable = PAGE_HEIGHT - 2 * margin
                    const decorations: Decoration[] = []
                    const keys: string[] = []
                    let used = 0
                    let pages = 1
                    view.state.doc.forEach((node, offset) => {
                        const dom = view.nodeDOM(offset)
                        if (!(dom instanceof HTMLElement)) return
                        const css = getComputedStyle(dom)
                        const height = dom.getBoundingClientRect().height + (parseFloat(css.marginTop) || 0) + (parseFloat(css.marginBottom) || 0)
                        const manual = node.type.name === 'manualBreak'
                        if (manual || (used > 0 && used + height > usable + 0.5)) {
                            const gap = Math.max(0, usable - used) + 2 * margin + PAGE_GAP
                            const at = offset
                            keys.push(`${at}:${gap.toFixed(2)}:${manual}`)
                            decorations.push(Decoration.widget(at, () => {
                                const spacer = document.createElement('div')
                                spacer.className = manual ? 'pagination-spacer manual-spacer' : 'pagination-spacer automatic-spacer'
                                spacer.style.height = `${gap}px`
                                spacer.contentEditable = 'false'
                                spacer.setAttribute('aria-hidden', 'true')
                                return spacer
                            }, { side: -1, key: `${at}:${gap.toFixed(2)}:${manual}` }))
                            used = 0
                            pages++
                        }
                        if (!manual) used += height
                    })
                    root.style.setProperty('--page-count', String(pages))
                    const next = keys.join('|')
                    if (next !== signature) {
                        signature = next
                        view.dispatch(view.state.tr.setMeta(paginationKey, DecorationSet.create(view.state.doc, decorations)).setMeta('addToHistory', false))
                    }
                }
                const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
                const observer = new ResizeObserver(schedule)
                observer.observe(view.dom)
                view.dom.addEventListener('load', schedule, true)
                schedule()
                return {
                    update: schedule,
                    destroy() { destroyed = true; cancelAnimationFrame(frame); observer.disconnect(); view.dom.removeEventListener('load', schedule, true) },
                }
            },
        })]
    },
})

const CellAppearance = Extension.create({
    name: 'cellAppearance',
    addGlobalAttributes() {
        return [{ types: ['tableCell', 'tableHeader'], attributes: {
            cellHeight: { default: null, parseHTML: el => parseFloat(el.style.height) || null, renderHTML: a => a.cellHeight ? { 'data-cell-height': String(a.cellHeight), style: `height: ${a.cellHeight}px` } : {} },
            cellBackground: { default: null, parseHTML: el => el.style.backgroundColor || null, renderHTML: a => a.cellBackground ? { style: `background-color: ${a.cellBackground}` } : {} },
            cellBorderColor: { default: null, parseHTML: el => el.style.borderColor || null, renderHTML: a => a.cellBorderColor ? { style: `border-color: ${a.cellBorderColor}` } : {} },
            cellBorderWidth: { default: null, parseHTML: el => parseFloat(el.style.borderWidth) || null, renderHTML: a => a.cellBorderWidth ? { style: `border-width: ${a.cellBorderWidth}px` } : {} },
            cellVerticalAlign: { default: null, parseHTML: el => el.style.verticalAlign || null, renderHTML: a => a.cellVerticalAlign ? { 'data-cell-align': a.cellVerticalAlign, style: `vertical-align: ${a.cellVerticalAlign}` } : {} },
        } }]
    },
})

// Drag handles are external to ProseMirror, so they never enter saved content.
const FreeTableResize = Extension.create({
    name: 'freeTableResize',
    addProseMirrorPlugins() {
        return [new Plugin({
            view(view) {
                const overlay = document.createElement('div')
                overlay.className = 'table-free-overlay'
                document.body.appendChild(overlay)
                let active: HTMLTableElement | null = null
                let frame = 0
                let cleanupDrag: (() => void) | null = null
                const render = () => {
                    if (cleanupDrag) return
                    overlay.replaceChildren()
                    if (active && !active.isConnected) {
                        const dom = view.domAtPos(view.state.selection.from).node
                        active = (dom instanceof Element ? dom : dom.parentElement)?.closest('table') ?? null
                    }
                    if (!active || !active.isConnected) return
                    const table = active
                    const rect = table.getBoundingClientRect()
                    const firstCell = table.rows[0]?.cells[0]
                    if (!firstCell) return
                    const resolved = view.state.doc.resolve(view.posAtDOM(firstCell, 0))
                    let depth = resolved.depth
                    while (depth > 0 && resolved.node(depth).type.name !== 'table') depth--
                    if (!depth) return
                    const tablePos = resolved.before(depth)
                    const node = view.state.doc.nodeAt(tablePos)
                    if (!node || node.type.name !== 'table') return
                    const map = TableMap.get(node)
                    const widths = Array.from({ length: map.width }, (_, i) => {
                        const cell = node.nodeAt(map.map[i])
                        const dom = view.nodeDOM(tablePos + 1 + map.map[i]) as HTMLElement | null
                        const bounds = map.findCell(map.map[i])
                        return Number(cell?.attrs.colwidth?.[i - bounds.left]) || (dom?.getBoundingClientRect().width || rect.width / map.width) / (bounds.right - bounds.left)
                    })
                    const heights = Array.from(table.rows, row => row.getBoundingClientRect().height)
                    const add = (x: number, y: number, col: number, row: number, whole = false) => {
                        const handle = document.createElement('div')
                        handle.className = `table-free-handle ${whole ? 'whole' : col < 0 ? 'vertical' : row < 0 ? 'horizontal' : 'diagonal'}`
                        handle.style.left = `${x}px`
                        handle.style.top = `${y}px`
                        if (!whole && row < 0) handle.style.height = `${rect.height}px`
                        if (!whole && col < 0) handle.style.width = `${rect.width}px`
                        handle.title = whole ? 'Resize entire table' : 'Drag to resize'
                        overlay.appendChild(handle)
                        handle.onpointerdown = event => {
                            event.preventDefault(); event.stopPropagation()
                            const startX = event.clientX, startY = event.clientY
                            let dx = 0, dy = 0
                            let previewFrame = 0
                            view.dom.classList.add('table-resizing')
                            const dimensions = () => ({
                                nextWidths: widths.map((w, i) => Math.max(32, Math.round(whole ? w * Math.max(.1, (rect.width + dx) / rect.width) : w + (i === col ? dx : 0)))),
                                nextHeights: heights.map((h, i) => Math.max(18, Math.round(whole ? h * Math.max(.1, (rect.height + dy) / rect.height) : h + (i === row ? dy : 0)))),
                            })
                            const cols = Array.from(table.querySelectorAll('colgroup > col')) as HTMLElement[]
                            const cells = Array.from(new Set(map.map)).map(offset => ({ offset, dom: view.nodeDOM(tablePos + 1 + offset) as HTMLElement | null }))
                            // Preview via an external stylesheet: never mutate ProseMirror's DOM.
                            const preview = document.createElement('style')
                            document.head.appendChild(preview)
                            const selector = (el: Element): string => {
                                const parts: string[] = []
                                let current: Element | null = el
                                while (current && current !== document.documentElement) {
                                    const parent: Element | null = current.parentElement
                                    if (!parent) break
                                    parts.unshift(`${current.tagName.toLowerCase()}:nth-child(${Array.from(parent.children).indexOf(current) + 1})`)
                                    current = parent
                                }
                                return 'html > ' + parts.join(' > ')
                            }
                            const tableSelector = selector(table)
                            const colSelectors = cols.map(selector)
                            const cellSelectors = cells.map(({ offset, dom }) => ({ offset, selector: dom ? selector(dom) : null }))
                            const paint = () => {
                                previewFrame = 0
                                const { nextWidths, nextHeights } = dimensions()
                                const rules: string[] = []
                                if (col >= 0) {
                                    const total = nextWidths.reduce((a, v) => a + v, 0)
                                    rules.push(`${tableSelector}{width:${total}px!important;min-width:${total}px!important}`)
                                    colSelectors.forEach((sel, i) => rules.push(`${sel}{width:${nextWidths[i]}px!important;min-width:${nextWidths[i]}px!important}`))
                                }
                                if (row >= 0) cellSelectors.forEach(({ offset, selector: sel }) => {
                                    if (!sel) return
                                    const b = map.findCell(offset)
                                    if (!whole && !(b.top <= row && b.bottom > row)) return
                                    rules.push(`${sel}{height:${nextHeights.slice(b.top, b.bottom).reduce((a, v) => a + v, 0)}px!important}`)
                                })
                                preview.textContent = rules.join('\n')
                                const actual = table.getBoundingClientRect()
                                const actualRow = row >= 0 ? table.rows[row]?.getBoundingClientRect() : null
                                handle.style.transform = `translate(${col >= 0 ? (whole ? actual.right - rect.right : nextWidths.slice(0, col + 1).reduce((a,v)=>a+v,0) - widths.slice(0,col+1).reduce((a,v)=>a+v,0)) : 0}px, ${row >= 0 ? (whole ? actual.bottom - rect.bottom : (actualRow?.bottom ?? rect.bottom) - (rect.top + heights.slice(0,row+1).reduce((a,v)=>a+v,0))) : 0}px)`
                            }
                            const move = (e: PointerEvent) => {
                                dx = e.clientX - startX; dy = e.clientY - startY
                                if (!previewFrame) previewFrame = requestAnimationFrame(paint)
                            }
                            const stop = (event: PointerEvent) => {
                                dx = event.clientX - startX; dy = event.clientY - startY
                                cleanupDrag?.()
                                if (!view.state.doc.nodeAt(tablePos)?.eq(node)) { schedule(); return }
                                const { nextWidths, nextHeights } = dimensions()
                                const tr = view.state.tr
                                for (const offset of new Set(map.map)) {
                                    const cell = node.nodeAt(offset)
                                    if (!cell) continue
                                    const b = map.findCell(offset)
                                    const attrs = { ...cell.attrs }
                                    if (col >= 0) attrs.colwidth = nextWidths.slice(b.left, b.right)
                                    if (row >= 0 && (whole || (b.top <= row && b.bottom > row))) attrs.cellHeight = nextHeights.slice(b.top, b.bottom).reduce((a, v) => a + v, 0)
                                    tr.setNodeMarkup(tablePos + 1 + offset, undefined, attrs)
                                }
                                if (tr.docChanged) view.dispatch(tr)
                                schedule()
                            }
                            const cancel = () => { cleanupDrag?.(); schedule() }
                            cleanupDrag = () => {
                                window.removeEventListener('pointermove', move)
                                window.removeEventListener('pointerup', stop)
                                window.removeEventListener('pointercancel', cancel)
                                cancelAnimationFrame(previewFrame)
                                preview.remove()
                                view.dom.classList.remove('table-resizing')
                                cleanupDrag = null
                            }
                            window.addEventListener('pointermove', move)
                            window.addEventListener('pointerup', stop)
                            window.addEventListener('pointercancel', cancel)
                        }
                    }
                    Array.from(table.rows).forEach((row, r) => {
                        add(rect.left, row.getBoundingClientRect().bottom, -1, r)
                    })
                    let x = rect.left
                    widths.forEach((w, col) => {
                        x += w
                        add(x, rect.top, col, -1)
                    })
                    add(rect.right, rect.bottom, map.width - 1, heights.length - 1, true)
                }
                const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(render) }
                const select = (e: PointerEvent) => {
                    if (cleanupDrag || overlay.contains(e.target as globalThis.Node)) return
                    const target = e.target as HTMLElement
                    active = target.closest('table') as HTMLTableElement | null
                    if (active && !view.dom.contains(active)) active = null
                    schedule()
                }
                document.addEventListener('pointerdown', select)
                window.addEventListener('scroll', schedule, true)
                window.addEventListener('resize', schedule)
                return { update: schedule, destroy() {
                    cleanupDrag?.(); cancelAnimationFrame(frame); overlay.remove()
                    document.removeEventListener('pointerdown', select)
                    window.removeEventListener('scroll', schedule, true)
                    window.removeEventListener('resize', schedule)
                } }
            },
        })]
    },
})

const ManualBreak = Node.create({
    name: 'manualBreak',
    group: 'block',
    atom: true,
    parseHTML: () => [{ tag: 'div[data-page-break]' }],
    renderHTML: () => ['div', { 'data-page-break': '', class: 'document-page-break' }],
})

const LineSpacing = Extension.create({
    name: 'lineSpacing',
    addGlobalAttributes() {
        return [{ types: ['paragraph', 'heading'], attributes: {
            lineSpacing: {
                default: '1.7',
                parseHTML: element => element.style.lineHeight || '1.7',
                renderHTML: attributes => ({ style: `line-height: ${attributes.lineSpacing}` }),
            },
        } }]
    },
})

type Props = {
    readOnly?: boolean
    themeToggle?: import("react").ReactNode
    name: string
    text: string
    onName: (value: string) => void
    onText: (value: string) => void
    onBack: () => void
    onDownload: () => void
    autoSave: boolean
    onAutoSave: (value: boolean) => void
    onSave: () => void
}

function initialContent(text: string) {
    try {
        const value = JSON.parse(text)
        if (value?.type === 'doc') {
            return value
        }
    } catch { /* Legacy plain text */ }
    return { type: 'doc', content: text.split('\n').map(line => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })) }
}

export default function DocumentEditor({ name, text, onName, onText, onBack, onDownload, autoSave, onAutoSave, onSave, themeToggle, readOnly = false }: Props) {
    const file = useRef<HTMLInputElement>(null)
    const [margin, setMargin] = useState(96)
    const [search, setSearch] = useState('')
    const [replacement, setReplacement] = useState('')
    const [findOpen, setFindOpen] = useState(false)
    const [message, setMessage] = useState('')
    const editor = useEditor({
        editable: !readOnly,
        extensions: [StarterKit, ManualBreak, Pagination, LineSpacing, TextStyle, FontSize, Color, FontFamily, TextAlign.configure({ types: ['heading', 'paragraph'] }), Image.configure({ allowBase64: true }), TableKit.configure({ table: { resizable: true, handleWidth: 1, cellMinWidth: 32 } }), CellAppearance, FreeTableResize, Highlight.configure({ multicolor: true }), CharacterCount],
        content: initialContent(text),
        onUpdate: ({ editor }) => {
            if (editor.isEditable) {
                onText(JSON.stringify(editor.getJSON()))
            }
        },
        editorProps: { attributes: { class: 'document-page', 'aria-label': 'Document text' } },
    })
    useEffect(() => {
        editor?.setEditable(!readOnly, false)
    }, [editor, readOnly])

    const state = useEditorState({ editor, selector: ({ editor: e }) => ({ inTable: e?.isActive('table'), fontSize: String(parseFloat(e?.getAttributes('textStyle').fontSize || String(e?.isActive('heading', { level: 1 }) ? 24 : e?.isActive('heading', { level: 2 }) ? 20 : e?.isActive('heading', { level: 3 }) ? 18 : 16))), bold: e?.isActive('bold'), italic: e?.isActive('italic'), underline: e?.isActive('underline'), words:e?.storage.characterCount?.words?.() ?? 0, chars:e?.storage.characterCount?.characters?.() ?? 0 }) })
    useEffect(() => {
        const style = document.createElement('style')
        style.textContent = `@page { size: A4; margin: ${margin / 96}in; }`
        document.head.appendChild(style)
        return () => style.remove()
    }, [margin])
    if (!editor) return null
    const chain = () => editor.chain().focus()
    function matches() {
        const result: { from: number; to: number }[] = []
        if (!search || !editor) return result
        editor.state.doc.descendants((node, pos) => {
            if (!node.isText || !node.text) return
            let start = 0
            while (true) {
                const index = node.text.indexOf(search, start)
                if (index < 0) break
                result.push({ from: pos + index, to: pos + index + search.length })
                start = index + search.length
            }
        })
        return result
    }
    function findNext() {
        const found = matches()
        const next = found.find(m => m.from >= editor!.state.selection.to) ?? found[0]
        setMessage(`${found.length} matches`)
        if (next) chain().setTextSelection(next).run()
    }
    function replaceAll() {
        const found = matches()
        if (!found.length) { setMessage('0 matches'); return }
        const tr = editor!.state.tr
        for (const m of found.reverse()) tr.insertText(replacement, m.from, m.to)
        editor!.view.dispatch(tr)
        setMessage(`${found.length} replaced`)
    }
    async function exportWord() {
        try {
            const { exportDocumentWord } = await import('./WordExport')
            if (!editor || editor.isDestroyed) return
            await exportDocumentWord(editor, margin, name, offset => (paginationKey.getState(editor.state)?.find(offset, offset) ?? []).some(d => d.from === offset && String(d.spec.key).endsWith(':false')))
        } catch (error) { console.error(error); setMessage(`Word export failed: ${error instanceof Error ? error.message : String(error)}`); setFindOpen(true) }
    }
    function addLink() {
        const url = window.prompt('Link URL', editor?.getAttributes('link').href || 'https://')
        if (url === null) return
        if (!url) { chain().extendMarkRange('link').unsetLink().run(); return }
        if (/^https?:\/\//i.test(url)) chain().extendMarkRange('link').setLink({ href: url }).run()
    }
    return (
        <main className="document-workspace">
            <header className="document-header">
    {readOnly && <span className="ss-view-only">View only</span>}
                <button onClick={onBack} title="Back to dashboard" style={{border:0,background:'transparent',cursor:'pointer',padding:0,color:'#db2777',fontWeight:700,fontSize:20}}>SyncSpace</button>
                <input aria-label="Document name" value={name} onChange={e => onName(e.target.value)} />
                {themeToggle}
                <button className="document-header-action" onClick={onBack}>Dashboard</button>
                <button className="document-header-action" onClick={onSave} title="Save (Ctrl+S)">Save</button>
                <label className="document-autosave">
                    <input type="checkbox" role="switch" checked={autoSave} onChange={e => onAutoSave(e.target.checked)} />
                    <span className="document-switch" aria-hidden="true" />
                    <span>Auto Save</span>
                </label>
                <details className="document-export">
                    <summary>Exportar <ChevronDown size={14} /></summary>
                    <div className="document-export-menu">
                        <button onClick={onDownload}>Download</button>
                        <button onClick={exportWord}>Word (.docx)</button>
                        <button onClick={() => window.print()}>Print / PDF</button>
                    </div>
                </details>
            </header>
            <div className="document-tools" hidden={readOnly} style={readOnly ? {display:"none"} : undefined} role="toolbar" aria-label="Text formatting">
                <div className="document-tool-row"><div className="document-tool-group"><button onClick={() => chain().undo().run()} title="Undo" aria-label="Undo"><Undo2 size={16} /></button>
                <button onClick={() => chain().redo().run()} title="Redo" aria-label="Redo"><Redo2 size={16} /></button>
                </div><div className="document-tool-group"><select aria-label="Paragraph style" onChange={e => { const n = Number(e.target.value); if (n === 1 || n === 2 || n === 3) chain().setHeading({ level: n }).run(); else chain().setParagraph().run() }} defaultValue="0"><option value="0">Normal text</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option></select>
                <select aria-label="Font" onChange={e => chain().setFontFamily(e.target.value).run()}>{['Arial','Georgia','Times New Roman','Verdana','Courier New'].map(f => <option key={f}>{f}</option>)}</select>
                <select aria-label="Font size" value={state?.fontSize ?? '16'} onChange={e => chain().setFontSize(`${e.target.value}px`).run()}>{[10,12,14,16,18,20,24,28,32,40,48,64].map(n => <option key={n}>{n}</option>)}</select>
                </div><div className="document-tool-group"><button aria-pressed={!!state?.bold} onClick={() => chain().toggleBold().run()}><b>B</b></button>
                <button aria-pressed={!!state?.italic} onClick={() => chain().toggleItalic().run()}><i>I</i></button>
                <button aria-pressed={!!state?.underline} onClick={() => chain().toggleUnderline().run()}><u>U</u></button>
                <label title="Text color">A <input aria-label="Text color" type="color" onChange={e => chain().setColor(e.target.value).run()} /></label>
                <label title="Highlight color"><Highlighter size={15} /> <input aria-label="Highlight color" type="color" defaultValue="#fce7f3" onChange={e => chain().setHighlight({ color: e.target.value }).run()} /></label>
                </div><div className="document-tool-group">{([{ a: 'left', Icon: AlignLeft }, { a: 'center', Icon: AlignCenter }, { a: 'right', Icon: AlignRight }, { a: 'justify', Icon: AlignJustify }]).map(({a, Icon}) => <button key={a} title={a} aria-label={`Align ${a}`} onClick={() => chain().setTextAlign(a).run()}><Icon size={16} /></button>)}
                </div><div className="document-tool-group"><button onClick={() => chain().toggleBulletList().run()} title="Bullet list" aria-label="Bullet list"><List size={16} /></button>
                <button onClick={() => chain().toggleOrderedList().run()} title="Numbered list" aria-label="Numbered list"><ListOrdered size={16} /></button>
                </div></div><div className="document-tool-row"><div className="document-tool-group"><button onClick={addLink} title="Link" aria-label="Link"><Link2 size={15} aria-label="Link" /></button>
                <button onClick={() => file.current?.click()} title="Image" aria-label="Image"><ImageIcon size={15} aria-label="Image" /></button>
                <input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; if (!f) return; const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === 'string') chain().setImage({ src: reader.result }).run() }; reader.readAsDataURL(f); e.target.value = '' }} />
                <button onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} title="Table" aria-label="Table"><Table2 size={15} aria-label="Table" /></button>
                <button onClick={() => chain().addRowAfter().run()}>+ Row</button>
                <button onClick={() => chain().addColumnAfter().run()}>+ Column</button>
                <button onClick={() => chain().deleteTable().run()}>Delete table</button>
                </div><div className="document-tool-group">
                <label>Margins <select value={margin} onChange={e => setMargin(Number(e.target.value))}><option value={48}>Narrow</option><option value={96}>Normal</option><option value={120}>Wide</option></select></label>
                <label>Spacing <select defaultValue="1.7" onChange={e => { const value = e.target.value; chain().updateAttributes(editor.isActive('heading') ? 'heading' : 'paragraph', { lineSpacing: value }).run() }}>{['1','1.15','1.5','1.7','2'].map(n => <option key={n}>{n}</option>)}</select></label>
                <button onClick={() => chain().insertContent([{ type: 'manualBreak' }, { type: 'paragraph' }]).run()} title="Page break" aria-label="Page break"><SeparatorHorizontal size={15} aria-label="Page break" /></button></div><div className="document-tool-group"><button onClick={() => setFindOpen(!findOpen)} title="Find and replace" aria-label="Find and replace"><Search size={15} aria-label="Find and replace" /></button></div></div>
            </div>
            {!readOnly && state?.inTable && <div className="table-context" role="toolbar" aria-label="Table settings">
                <strong>Table settings</strong>
                <button onClick={() => chain().mergeCells().run()} disabled={!editor.can().mergeCells()}>Merge cells</button>
                <button onClick={() => chain().splitCell().run()} disabled={!editor.can().splitCell()}>Split cell</button>
                <button onClick={() => chain().deleteRow().run()}>Delete row</button>
                <button onClick={() => chain().deleteColumn().run()}>Delete column</button>
                <label>Width <input type="number" min="32" max="600" defaultValue="120" onBlur={e => { const n = Number(e.target.value); if (n >= 32 && n <= 600) { const attrs = editor.getAttributes(editor.isActive('tableHeader') ? 'tableHeader' : 'tableCell'); editor.commands.setCellAttribute('colwidth', Array(Math.max(1, Number(attrs.colspan) || 1)).fill(n)) } }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /> px</label>
                <label>Height <input type="number" min="24" max="800" defaultValue="40" onBlur={e => { const n = Number(e.target.value); if (n >= 24 && n <= 800) editor.commands.setCellAttribute('cellHeight', n) }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /> px</label>
                <label>Fill <input type="color" defaultValue="#ffffff" onChange={e => editor.commands.setCellAttribute('cellBackground', e.target.value)} /></label>
                <label>Border <input type="color" defaultValue="#94a3b8" onChange={e => editor.commands.setCellAttribute('cellBorderColor', e.target.value)} /></label>
                <label>Border width <select defaultValue="1" onChange={e => editor.commands.setCellAttribute('cellBorderWidth', Number(e.target.value))}>{[1,2,3,4,5].map(n => <option key={n}>{n}</option>)}</select></label>
                <label>Vertical <select defaultValue="top" onChange={e => editor.commands.setCellAttribute('cellVerticalAlign', e.target.value)}><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option></select></label>
            </div>}
            {findOpen && <div className="document-find">
                <input aria-label="Find text" placeholder="Find text" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') findNext() }} />
                <input aria-label="Replace with" placeholder="Replace with" value={replacement} onChange={e => setReplacement(e.target.value)} />
                <button onClick={findNext}>Find next</button>
                <button onClick={replaceAll}>Replace all</button>
                <span role="status">{message}</span>
                <button onClick={() => setFindOpen(false)} title="Close" aria-label="Close">×</button>
            </div>}
            <div className="document-scroll" style={{ '--document-margin': `${margin}px` } as CSSProperties}><EditorContent editor={editor} /></div>
            <footer className="document-footer">{state?.words ?? 0} words · {state?.chars ?? 0} characters</footer>
        </main>
    )
}


