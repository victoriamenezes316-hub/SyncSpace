import { Clock3 as NavClock, Star as NavStar, Cloud as NavCloud, FolderOpen as NavFolder, LayoutTemplate as NavTemplate, Trash2 as NavTrash, LayoutGrid as NavGrid } from 'lucide-react'
import { useState as useWorkspaceState } from 'react'
import CloudProjects from './CloudProjects'
import './Viewer.css'
import AccountMenu from './AccountMenu'
import { useAuth } from './AuthContext'
import LivePresence from './LivePresence'
import LiveCursors, { type RemoteCursor } from './LiveCursors'
import { cloudBoards, connectBoard } from './Collaboration'
import ShareDialog from './ShareDialog'
import Konva from 'konva'
import { useState, useRef, useEffect, useLayoutEffect, useMemo, lazy, Suspense } from 'react'
import { Stage, Layer, Arrow, Line, Group, Path, Rect, Ellipse, Circle, Text, Shape as CanvasShape } from 'react-konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import {
  Scissors, MousePointer2, FilePlus, FolderOpen, Save, RefreshCw, Download,
  Pencil,
  Eraser,
  Minus,
  Plus,
  Undo2,
  Redo2,
  SprayCan,
  Paintbrush,
  Highlighter,
  Trash2,
  RotateCcw, StickyNote, Type, Workflow, ImagePlus, Copy, FlipHorizontal, FlipVertical, Layers, Eye, EyeOff, Lock, Unlock, ArrowUp, ArrowDown, X, Hand, Maximize, Focus, LayoutDashboard, ChevronDown, ChevronUp, SlidersHorizontal, FileText, Sparkles, LayoutGrid, Mail, Lightbulb, Network, Columns3, Flag, Map as MapIcon, PlusCircle, Box as BoxIcon

} from 'lucide-react'
import './App.css'
import './Shapes.css'
import './Rotation.css'
import './Polish.css'
import './Dashboard.css'
import './Workspace.css'
import './FileMenu.css'
import './Interface.css'
import './Templates.css'
import './DarkMode.css'
import './Responsive.css'
import './VisualPolish.css'
const DocumentEditor = lazy(() => import('./DocumentEditor'))

type Brush = 'pen' | 'spray' | 'oil' | 'crayon' | 'marker'

const solidFaces = {
  cube: [['M8 24 L50 5 L92 24 L50 45 Z', 0.30], ['M8 24 L50 45 V95 L8 74 Z', 0.65], ['M50 45 L92 24 V74 L50 95 Z', 0.95]],
  sphere: [['M50 5 A45 45 0 1 1 49.99 5 Z', 1]],
  cylinder: [['M12 22 V78 A38 17 0 0 0 88 78 V22 Z', 0.8], ['M12 22 A38 17 0 1 0 88 22 A38 17 0 1 0 12 22 Z', 0.35]],
  cone: [['M50 5 L8 78 A42 17 0 0 0 92 78 Z', 0.8]],
  pyramid: [['M50 5 L5 75 L50 95 Z', 0.4], ['M50 5 L95 75 L50 95 Z', 0.9]]
} as const

type Solid = keyof typeof solidFaces
function isSolid(id: string): id is Solid {
  return Object.prototype.hasOwnProperty.call(solidFaces, id)
}

const flowPaths = {
  process: 'M0 0 H100 V100 H0 Z',
  decision: 'M50 0 L100 50 L50 100 L0 50 Z',
  terminator: 'M25 0 H75 A25 50 0 0 1 75 100 H25 A25 50 0 0 1 25 0 Z',
  inputOutput: 'M20 0 H100 L80 100 H0 Z',
  database: 'M0 15 V85 A50 15 0 0 0 100 85 V15 A50 15 0 0 0 0 15 Z M0 15 A50 15 0 0 0 100 15',
  document: 'M0 0 H100 V85 Q75 65 50 85 T0 85 Z',
  predefined: 'M0 0 H100 V100 H0 Z M15 0 V100 M85 0 V100',
  manualInput: 'M0 25 L100 0 V100 H0 Z',
  junction: 'M50 0 A50 50 0 1 1 49.99 0 Z'
} as const
const isFlow = (id: string) => Object.prototype.hasOwnProperty.call(flowPaths, id)
const shapePaths = { ...flowPaths,
  line: 'M10 90 L90 10',
  cube: 'M8 24 L50 5 L92 24 V74 L50 95 L8 74 Z',
  sphere: 'M50 5 A45 45 0 1 1 49.99 5 Z',
  cylinder: 'M12 22 V78 A38 17 0 0 0 88 78 V22 Z',
  cone: 'M50 5 L8 78 A42 17 0 0 0 92 78 Z',
  pyramid: 'M50 5 L5 75 L50 95 L95 75 Z',
  square: 'M12 12 H88 V88 H12 Z',
  rectangle: 'M0 0 H100 V100 H0 Z',
  circle: 'M50 5 A45 45 0 1 1 49.99 5 Z',
  triangle: 'M50 5 L95 95 H5 Z',
  star: 'M50 4 L64 35 L98 38 L73 61 L80 95 L50 78 L20 95 L27 61 L2 38 L36 35 Z',
  heart: 'M50 92 C35 77 5 55 5 30 C5 4 38 0 50 25 C62 0 95 4 95 30 C95 55 65 77 50 92 Z',
  hexagon: 'M25 5 H75 L98 50 L75 95 H25 L2 50 Z',
  diamond: 'M50 3 L97 50 L50 97 L3 50 Z',
  arrow: 'M5 35 H58 V10 L97 50 L58 90 V65 H5 Z',
  cloud: 'M22 82 C-4 82 0 45 23 45 C18 10 60 3 70 30 C100 24 110 82 80 82 Z',
  sun: 'M50 23 A27 27 0 1 1 49.99 23 Z M50 2 V15 M50 85 V98 M2 50 H15 M85 50 H98 M16 16 L25 25 M75 75 L84 84 M16 84 L25 75 M75 25 L84 16',
  moon: 'M75 5 C12 -5 -5 80 53 94 C75 99 90 84 96 68 C48 88 25 29 75 5 Z',
  speech: 'M5 8 H95 V72 H48 L25 95 V72 H5 Z',
  pentagon: 'M50 3 L97 37 L79 95 H21 L3 37 Z',
  boy: 'M50 5 A13 13 0 1 1 49.99 5 Z M34 35 H66 V65 H34 Z M34 38 L16 60 M66 38 L84 60 M40 65 V96 M60 65 V96',
  girl: 'M50 5 A13 13 0 1 1 49.99 5 Z M37 15 L31 33 M63 15 L69 33 M42 35 H58 L73 72 H27 Z M42 38 L16 60 M58 38 L84 60 M42 72 V96 M58 72 V96'
} as const

type Geometry = keyof typeof shapePaths
type Tool = Brush | Geometry | 'select' | 'eraser' | 'sticky' | 'text' | 'connector'

const roundedBlock = (type: string) => ['rectangle','square','process','predefined'].includes(type)

function isGeometry(type: string): type is Geometry {
  return Object.prototype.hasOwnProperty.call(shapePaths, type)
}

type Particle = {
  x: number
  y: number
  radius: number
  opacity: number
}

type Shape = {
  groupId?: string
  id: string
  type: Brush | Geometry | 'sticky' | 'text' | 'connector' | 'image'
  name?: string
  hidden?: boolean
  locked?: boolean
  imageSrc?: string
  angle?: number
  blockRotation?: number
  lockRatio?: boolean
  crop?: {x:number;y:number;w:number;h:number}
  flipX?: boolean
  flipY?: boolean
  fromPort?: number
  toPort?: number
  from?: string
  to?: string
  route?: 'straight' | 'curved' | 'elbow'
  both?: boolean
  direction?: 'end' | 'start' | 'both' | 'none'
  text?: string
  placeholder?: string
  fontFamily?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  align?: 'left' | 'center' | 'right'
  rotation3D?: [number, number, number]
  filled?: boolean
  customPath?: string
  fillColor?: string
  textColor?: string
  yearBadge?: boolean
  badgeBorderWidth?: number
  badgeCornerRadius?: number
  cornerRadius?: number
  x: number
  y: number
  width: number
  height: number
  points: number[]
  particles: Particle[]
  color: string
  size: number
  opacity: number
}
type SolidModule = typeof import('./SolidRenderer')
let solidModule: SolidModule | undefined
let solidLoading: Promise<SolidModule> | undefined
function loadSolids() {
  return solidLoading ??= import('./SolidRenderer').then(module => {
    solidModule = module
    return module
  }).catch(error => { solidLoading = undefined; throw error })
}

const particleCache = new WeakMap<Particle[], { canvas: HTMLCanvasElement; x: number; y: number }>()

function getParticleImage(shape: Shape) {
  const cached = particleCache.get(shape.particles)
  if (cached) return cached
  if (!shape.particles.length) return null
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const p of shape.particles) {
    left = Math.min(left, p.x - p.radius)
    top = Math.min(top, p.y - p.radius)
    right = Math.max(right, p.x + p.radius)
    bottom = Math.max(bottom, p.y + p.radius)
  }
  const x = Math.floor(left) - 1, y = Math.floor(top) - 1
  const width = Math.ceil(right) - x + 1, height = Math.ceil(bottom) - y + 1
  if (width * height > 4000000 || width > 4096 || height > 4096) return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = shape.color
  for (const p of shape.particles) {
    ctx.globalAlpha = p.opacity
    ctx.beginPath()
    ctx.arc(p.x - x, p.y - y, p.radius, 0, Math.PI * 2)
    ctx.fill()
  }
  const result = { canvas, x, y }
  particleCache.set(shape.particles, result)
  return result
}

function CrayonIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g transform="rotate(40 32 32)">
        <path d="M24 20 L32 7 L40 20 V53 Q32 57 24 53 Z" />
        <path d="M24 22 H40 M24 43 H40" />
        <path
          d="M25 26 H39 V39 H25 Z"
          fill="currentColor"
          stroke="none"
        />
      </g>
    </svg>
  )
}
  function createParticles(
    x: number,
    y: number,
    brush: Brush,
    thickness: number
  ): Particle[] {
    const particles: Particle[] = []

    const spread = brush === 'spray'
      ? thickness * 1.8
      : thickness * 0.6

    const amount = brush === 'spray' ? 25 : 22

    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2
      const distance = Math.sqrt(Math.random()) * spread

      particles.push({
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        radius: brush === 'spray'
          ? 0.3 + Math.random() * 0.7
          : 0.4 + Math.random() * Math.max(0.6, thickness / 7),
        opacity: 0.2 + Math.random() * 0.65
      })
    }

    return particles
  }

const importedImages = new Map<string, HTMLImageElement>()

type BoardFile = { format: 'syncspace'; version: 1; kind?: 'document'; whiteCanvas?: boolean; documentText?: string; name: string; shapes: Shape[]; zoom: number; offset: {x:number;y:number} }
function boardDB(userId: string): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open('syncspace-projects-' + userId,1)
    r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('boards'))r.result.createObjectStore('boards')}
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
  })
}
async function readBoard(userId: string): Promise<BoardFile|undefined> {
  const db=await boardDB(userId)
  try {return await new Promise((resolve,reject)=>{const r=db.transaction('boards').objectStore('boards').get('current');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})} finally {db.close()}
}
export async function writeBoard(userId: string, board:BoardFile,key="current") {
  const db=await boardDB(userId)
  try {await new Promise<void>((resolve,reject)=>{const tx=db.transaction('boards','readwrite');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);tx.objectStore('boards').put(board,key)})} finally {db.close()}
}
type WorkspaceFolder = {id:string; name:string; color:string}
type CustomTemplate = {id:string; board:BoardFile}
type SavedVersion = {id:string; at:number; board:BoardFile; preview?:string}
type Project = {deletedAt?:number; versions?:SavedVersion[]; folderId?:string; id:string; board:BoardFile; updated:number; favorite:boolean; preview?:string}
async function projectStore<T>(userId: string, action:(store:IDBObjectStore)=>IDBRequest<T>, mode:IDBTransactionMode='readonly'):Promise<T>{const db=await boardDB(userId);try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction('boards',mode);const r=action(tx.objectStore('boards'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
const blankBoard=():BoardFile=>({format:'syncspace',version:1,name:'Untitled Board',shapes:[],zoom:1,offset:{x:0,y:0}})

const templates = [
  {id:'blank', name:'Blank Board', description:'Start with an empty canvas.', icon:Plus},
  {id:'document', name:'Blank Document', description:'Write on a clean A4-style page.', icon:FileText},
  {id:'vision', name:'Vision Board', description:'Collect dreams, goals and inspiration.', icon:Sparkles},
  {id:'mood', name:'Mood Board', description:'Explore colors and visual ideas.', icon:LayoutGrid},
  {id:'invitation', name:'Blank Invitation', description:'Design a card from scratch.', icon:Mail},
  {id:'brainstorm', name:'Brainstorming', description:'Collect and organize ideas.', icon:Lightbulb},
  {id:'mindmap', name:'Mind Map', description:'Explore connected ideas.', icon:Network},
  {id:'flowchart', name:'Flowchart', description:'Map a process step by step.', icon:Workflow},
  {id:'kanban', name:'Kanban', description:'Track work across three stages.', icon:Columns3},
  {id:'planning', name:'Project Planning', description:'Define goals, milestones and risks.', icon:Flag},
] as const
function templateBoard(id:string):BoardFile {
  const board=blankBoard(); board.name=templates.find(t=>t.id===id)?.name ?? board.name;
  if(id==='blank')return board;
  board.whiteCanvas=true;
  if(id==='document'){board.kind='document';board.documentText='';return board;}
  const add=(type:Shape['type'],x:number,y:number,width:number,height:number,text:string,color:string,size=18):Shape=>{
    const shape:Shape={id:crypto.randomUUID(),type,x,y,width,height,text,color,size,opacity:1,points:[],particles:[],filled:false,fontFamily:'Arial'};
    board.shapes.push(shape);return shape;
  };
  const heading=(x:number,y:number,text:string)=>add('text',x,y,650,65,text,'#831843',30);
  const note=(x:number,y:number,text:string,color='#FDE68A')=>add('sticky',x,y,180,120,text,color);
  const link=(a:Shape,b:Shape)=>{const c=add('connector',0,0,0,0,'','#64748B',2);c.from=a.id;c.to=b.id;c.route='straight';};
  const palette=['#FCE7F3','#DBEAFE','#FEF3C7','#DCFCE7','#EDE9FE','#FFEDD5','#CCFBF1','#FEE2E2'];
  const box=(x:number,y:number,w:number,h:number,fill:string,stroke='#E2E8F0')=>{const r=add('rectangle',x,y,w,h,'',stroke,1);r.filled=true;r.fillColor=fill;return r;};
  const label=(x:number,y:number,w:number,text:string,size=18)=>{const t=add('text',x,y,w,Math.max(48,size+30),text,'#334155',size);t.bold=true;return t;};
  const panel=(x:number,y:number,w:number,h:number,title:string,c:string,placeholder:string)=>{box(x,y,w,h,'#FFFFFF');box(x,y,w,48,c);label(x+5,y,w-10,title);box(x+12,y+60,w-24,h-72,'#FFFFFF','#CBD5E1');const t=add('text',x+18,y+85,w-36,60,placeholder,'#64748B',15);t.align='center';t.placeholder=placeholder;};
  if(id==='invitation'){
    box(220,45,420,595,'#FFFFFF','#E2E8F0');
    const frame=add('rectangle',240,65,380,555,'','#DB2777',3);frame.filled=false;frame.customPath='M0 0 Q12 4 25 0 T50 0 T75 0 T100 0 Q96 12 100 25 T100 50 T100 75 T100 100 Q88 96 75 100 T50 100 T25 100 T0 100 Q4 88 0 75 T0 50 T0 25 T0 0 Z';
    board.zoom=.8;return board;
  }
  heading(100,45,board.name).bold=true;
  const subtitles:Record<string,string>={vision:'Collect aspirations for the year ahead.',mood:'Collect the look and feel of your project in one place.',planning:'Track goals, milestones, risks and next steps.',brainstorm:'Capture ideas, questions and next steps.',flowchart:'Map out the steps of your process.',kanban:'Follow each task from start to finish.'};
  add('text',100,95,760,45,subtitles[id]??'Explore connected ideas.','#64748B',15);
  if(id==='vision'||id==='mood'){
    const labels=id==='vision'?['Career','Travel','Health','Relationships','2027','Learning','Dreams','Finances','Creativity']:['Colors','Textures','Typography','Photography','Ideas','Inspiration'];
    labels.forEach((name,i)=>{const x=100+(i%3)*255,y=155+Math.floor(i/3)*165;if(id==='vision'&&i===4){const t=add('text',x+45,y+45,150,65,name,'#831843',30);t.align='center';t.bold=true;t.yearBadge=true;t.fillColor='#F9A8D4';t.textColor='#831843';t.badgeBorderWidth=0;}else panel(x,y,240,150,name,palette[i%palette.length],'+ Add images or ideas');});
  }else if(id==='brainstorm'||id==='kanban'){
    const labels=id==='brainstorm'?['Ideas','Questions','Next steps']:['To do','In progress','Done'];
    labels.forEach((name,i)=>{const x=100+i*255,c=(id==='brainstorm'?[palette[2],palette[0],palette[1]]:[palette[2],palette[1],palette[3]])[i];box(x,155,240,340,'#FFFFFF');label(x+5,160,230,name);const n=note(x+12,215,id==='brainstorm'?'Add your thoughts':'Task '+(i+1),c);n.width=216;n.height=95;n.placeholder=n.text;if(id==='brainstorm'){const n2=note(x+12,320,'Another idea',c);n2.width=216;n2.height=95;n2.placeholder=n2.text;}const t=add('text',x+12,435,216,45,id==='brainstorm'?'+ Add note':'+ Add task','#64748B',15);t.align='center';t.placeholder=t.text;});
  }else if(id==='mindmap'){
    const center=note(320,270,'Main topic','#FBCFE8');
    [[100,140],[540,140],[100,430],[540,430]].forEach(([x,y],i)=>link(center,note(x,y,'Branch '+(i+1),'#BFDBFE')));
  }else if(id==='flowchart'){
    const a=add('terminator',120,180,150,80,'Start','#059669',3);a.fillColor='#ECFDF5';
    const b=add('process',340,180,150,80,'Process','#3B82F6',3);b.fillColor='#EFF6FF';
    const c=add('decision',560,170,150,100,'Decision','#DB2777',3);c.fillColor='#FDF2F8';
    const d=add('terminator',560,350,150,80,'End','#059669',3);d.fillColor='#ECFDF5';link(a,b);link(b,c);link(c,d);
  }else if(id==='planning'){
    ['Goals','Milestones','Risks','Next actions'].forEach((name,i)=>panel(100+(i%2)*380,155+Math.floor(i/2)*200,365,185,name,[palette[0],palette[1],palette[2],palette[3]][i],'+ Add details'));
  }
  board.zoom=.8;return board;
}

function validateBoard(value:unknown): BoardFile {
  const b=value as BoardFile
  if(!b||b.format!=='syncspace'||b.version!==1||typeof b.name!=='string'||!Array.isArray(b.shapes)||!Number.isFinite(b.zoom)||!Number.isFinite(b.offset?.x)||!Number.isFinite(b.offset?.y))throw new Error('Invalid project file')
  const ids=new Set<string>()
  for(const a of b.shapes){if(!a||typeof a.id!=='string'||ids.has(a.id)||!(isGeometry(a.type)||['pen','spray','oil','crayon','marker','sticky','text','connector','image'].includes(a.type))||![a.x,a.y,a.width,a.height,a.size,a.opacity].every(Number.isFinite)||!Array.isArray(a.points)||!a.points.every(Number.isFinite)||!Array.isArray(a.particles)||typeof a.color!=='string'||(a.type==='image'&&(typeof a.imageSrc!=='string'||!a.imageSrc.startsWith('data:image/'))))throw new Error('Invalid board object');ids.add(a.id)}
  return b
}
async function hydrateImages(items:Shape[]) {
  await Promise.all(items.filter(a=>a.type==='image'&&a.imageSrc&&!importedImages.has(a.imageSrc)).map(a=>new Promise<void>((resolve,reject)=>{const img=new window.Image();img.onload=()=>{importedImages.set(a.imageSrc!,img);resolve()};img.onerror=()=>reject(new Error('An image could not be restored'));img.src=a.imageSrc!})))
}

function documentPreview(text:string):string {try{const walk=(n:{text?:string;content?:unknown[];type?:string}):string=>n.text??(n.content??[]).map(c=>walk(c as Parameters<typeof walk>[0])).join(n.type==='doc'?'\n':'');return walk(JSON.parse(text))}catch{return text}}
function App() {
  const { user, isDemo } = useAuth()
  const userId = user.id
        const [shareOpen, setShareOpen] = useState(false)
        const sharedBoards = useRef(new Map<string, string>())
    const [liveRoom, setLiveRoom] = useState('')
    const [boardRole, setBoardRole] =
        useState<'owner' | 'editor' | 'viewer'>('owner')

    const readOnly = boardRole === 'viewer'
    const [liveStatus, setLiveStatus] = useState('disconnected')
    const liveSocket = useRef<ReturnType<typeof connectBoard> | null>(null)
    const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([])

    const [participants, setParticipants] = useState<{
        participantId: string
        name: string
        color: string
    }[]>([])

    const lastCursorSent = useRef(0)

    const liveBaseline = useRef<Shape[]>([])
    const liveConfirmed = useRef<Shape[]>([])
    const liveInFlight = useRef<string | null>(null)
    const liveRecovering = useRef(false)
    const liveAckTimer = useRef<number | undefined>(undefined)

    function applyLivePatch(
        base: Shape[],
        patch: { upserts: Shape[]; deleted: string[] }
    ): Shape[] {
        const merged = new Map(base.map(s => [s.id, s]))

        for (const id of patch.deleted) {
            merged.delete(id)
        }

        for (const shape of patch.upserts) {
            merged.set(shape.id, shape)
        }

        return [...merged.values()]
    }

    function getLiveDiff(base: Shape[], next: Shape[]) {
        const previous = new Map(base.map(s => [s.id, s]))
        const ids = new Set(next.map(s => s.id))

        return {
            upserts: next.filter(s =>
                JSON.stringify(previous.get(s.id)) !== JSON.stringify(s)
            ),
            deleted: [...previous.keys()].filter(id => !ids.has(id))
        }
    }

    function getLiveOptimisticState(): Shape[] {
        let result = liveConfirmed.current

        for (const patch of livePending.current.values()) {
            result = applyLivePatch(result, patch)
        }

        return result
    }

    function clearLiveAckTimer() {
        window.clearTimeout(liveAckTimer.current)
        liveAckTimer.current = undefined
    }

    function flushLiveQueue() {
        if (liveRecovering.current || liveInFlight.current || !liveSocket.current) return

        const entry = livePending.current.entries().next()
        if (entry.done) return

        const [id, patch] = entry.value

        liveInFlight.current = id

        try {
            liveSocket.current.send(patch)

            clearLiveAckTimer()

            liveAckTimer.current = window.setTimeout(() => {
                if (liveInFlight.current !== id) return

                console.error('[SYNC] ACK timeout', {
                    patchId: id,
                    pending: livePending.current.size
                })

                clearLiveAckTimer()
                liveInFlight.current = null
                liveRecovering.current = true
                liveSocket.current?.reconnect()
            }, 15000)
        } catch (error) {
            liveInFlight.current = null
            console.error('[SYNC QUEUE]', error)
        }
    }
    const livePending = useRef(new Map<string, {
        type: 'shape-patch'
        patchId: string
        upserts: Shape[]
        deleted: string[]
    }>())

    async function shareCurrentBoard(): Promise<string> {
        if (isDemo) throw new Error('Sign in to share boards.')
        const board = snapshot()
        let id = sharedBoards.current.get(projectId)
            || localStorage.getItem('syncspace-cloud-' + projectId)
            || undefined

        if (id) {
            await cloudBoards.get(id)
            sharedBoards.current.set(projectId, id)
            localStorage.setItem('syncspace-cloud-' + projectId, id)
        }

        if (!id) {
            const created = await cloudBoards.create(board.name, board)
            id = created.id
            sharedBoards.current.set(projectId, id)
            localStorage.setItem('syncspace-cloud-' + projectId, id)
        }

        const url = new URL(window.location.origin)
                setLiveRoom(id)
                url.searchParams.set('board', id)
        window.history.replaceState(null, '', url.toString())
        return url.toString()
    }
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('syncspace-theme') === 'dark')
  useEffect(() => {
    document.documentElement.dataset.syncspaceTheme = darkMode ? 'dark' : 'light'
    localStorage.setItem('syncspace-theme', darkMode ? 'dark' : 'light')
    return () => { delete document.documentElement.dataset.syncspaceTheme }
  }, [darkMode])
  const themeToggle = <button className="ss-theme-toggle" aria-pressed={darkMode} onClick={() => setDarkMode(v => !v)} title="Switch color theme">{darkMode ? '☀ Light mode' : '☾ Dark mode'}</button>

  const [settingsOpen, setSettingsOpen] = useState(true)
  const [navigatorOpen, setNavigatorOpen] = useState(true)
  const [multi,setMulti]=useState<string[]>([])
  const multiSet=useMemo(()=>new Set(multi),[multi])
  const [collapsed,setCollapsed]=useState<string[]>([])
  const groupDrag=useRef<{id:string;start:Shape[];x:number;y:number;ids:Set<string>}|null>(null)
  const groupDragFrame=useRef<number|null>(null)
  const groupDragDelta=useRef({x:0,y:0})
  useEffect(()=>()=>{if(groupDragFrame.current!==null)cancelAnimationFrame(groupDragFrame.current)},[])
  function applyGroupDrag(){
    const g=groupDrag.current;if(!g)return;
    const {x:dx,y:dy}=groupDragDelta.current;
    setShapes(()=>g.start.map(a=>g.ids.has(a.id)?{...a,x:a.x+dx,y:a.y+dy}:a));
  }

  const transformStart=useRef<Shape[]|null>(null)
  const [marquee,setMarquee]=useState<{x:number;y:number;w:number;h:number}|null>(null)
  const marqueeStart=useRef<{x:number;y:number}|null>(null)
  const [layersOpen,setLayersOpen]=useState(false)
  const [layerSearch,setLayerSearch]=useState('')
  const [layerId,setLayerId]=useState<string|null>(null)
  const [tool, setTool] = useState<Tool>('select')
  const [shapes, updateShapes] = useState<Shape[]>([])
  const [color, setColor] = useState('#db2777')
  const [size, setSize] = useState(5)
  const [opacity, setOpacity] = useState(100)
  const [zoom, setZoom] = useState(1)
  const [offset,setOffset]=useState({x:0,y:0})
  const [hand,setHand]=useState(false)
  const [space,setSpace]=useState(false)
  const pan=useRef<{x:number;y:number;ox:number;oy:number}|null>(null)
  const panFrame=useRef<number|null>(null)
  const pendingPan=useRef<{x:number;y:number}|null>(null)
  function flushPan(){if(panFrame.current!==null){cancelAnimationFrame(panFrame.current);panFrame.current=null}if(pendingPan.current){setOffset(pendingPan.current);pendingPan.current=null}}
  useEffect(()=>()=>{if(panFrame.current!==null)cancelAnimationFrame(panFrame.current)},[])
  const [viewport,setViewport]=useState({w:window.innerWidth,h:window.innerHeight-65})
  useEffect(()=>{const resize=()=>setViewport({w:window.innerWidth,h:window.innerHeight-65});const down=(e:KeyboardEvent)=>{if(e.code==='Space'&&!['INPUT','TEXTAREA','SELECT','BUTTON'].includes((e.target as HTMLElement)?.tagName)&&!(e.target as HTMLElement)?.isContentEditable){e.preventDefault();setSpace(true)}};const up=(e:KeyboardEvent)=>{if(e.code==='Space')setSpace(false)};const blur=()=>{setSpace(false);pan.current=null};window.addEventListener('resize',resize);window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);return()=>{window.removeEventListener('resize',resize);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur)}},[])
  function zoomAt(next:number,x=viewport.w/2,y=viewport.h/2){const z=Math.max(.1,Math.min(5,next));setOffset({x:x-(x-offset.x)*z/zoom,y:y-(y-offset.y)*z/zoom});setZoom(z)}
  function navigationBounds(items:Shape[]){const bs=items.filter(a=>!a.hidden&&a.type!=='connector').map(a=>{if(a.points.length>=2){const xs=a.points.filter((_,i)=>i%2===0),ys=a.points.filter((_,i)=>i%2===1);return {x:a.x+(Math.min(...xs)+Math.max(...xs))/2,y:a.y+(Math.min(...ys)+Math.max(...ys))/2,w:Math.max(1,Math.max(...xs)-Math.min(...xs)),h:Math.max(1,Math.max(...ys)-Math.min(...ys))}}return bounds(a)});if(!bs.length)return null;const x=Math.min(...bs.map(b=>b.x-b.w/2)),y=Math.min(...bs.map(b=>b.y-b.h/2));return {x,y,w:Math.max(1,Math.max(...bs.map(b=>b.x+b.w/2))-x),h:Math.max(1,Math.max(...bs.map(b=>b.y+b.h/2))-y)}}
  function fit(items:Shape[]){const b=navigationBounds(items);if(!b){setZoom(1);setOffset({x:0,y:0});return}const z=Math.max(.1,Math.min(5,(viewport.w-180)/b.w,(viewport.h-140)/b.h));setZoom(z);setOffset({x:viewport.w/2-(b.x+b.w/2)*z,y:viewport.h/2-(b.y+b.h/2)*z})}

  function fitTemplate(items:Shape[]){
    const b=navigationBounds(items);
    if(!b)return;
    const left=viewport.w>850?90:65;
    const right=viewport.w>850?300:25;
    const available=Math.max(100,viewport.w-left-right);
    const z=Math.max(.1,Math.min(5,available/b.w,Math.max(100,viewport.h-65)/b.h));
    setZoom(z);
    setOffset({x:left+available/2-(b.x+b.w/2)*z,y:viewport.h/2-(b.y+b.h/2)*z});
  }

  const [shapeMenu, setShapeMenu] = useState(false)
  const [creationMenu, setCreationMenu] = useState<'brush' | 'insert' | null>(null)
  const [shapeKind, setShapeKind] = useState<'2d' | '3d'>('2d')
  const [filled, setFilled] = useState(false)
  const [selectedSolid, setSelectedSolid] = useState<string | null>(null)
  const selected = shapes.find(s => !s.hidden && !s.locked && s.id === selectedSolid && isSolid(s.type))
  const paletteSolids = useMemo(() => tool === 'select' ? shapes.filter(s => !s.hidden && !s.locked && isSolid(s.type) && (multi.length ? multiSet.has(s.id) : s.id === selectedSolid)) : [], [shapes, tool, multi, multiSet, selectedSolid])
  const paletteColor = paletteSolids[0]?.color ?? color
  function changePaletteColor(value: string) {
    if (paletteSolids.length) {
      const ids = new Set(paletteSolids.filter(s => s.color !== value).map(s => s.id))
      if (!ids.size) return
      saveHistory()
      setShapes(prev => prev.map(s => ids.has(s.id) ? { ...s, color: value } : s))
    } else {
      setColor(value)
    }
  }
  const rotating = useRef(false)
  const [movingSolid, setMovingSolid] = useState(false)

  const past = useRef<Shape[][]>([])
  const future = useRef<Shape[][]>([])
  const current = useRef<Shape[]>([])
  const drawing = useRef(false)
  const [active, setActive] = useState<Shape | null>(null)
  const draft = useRef<Shape | null>(null)
  const frame = useRef<number | null>(null)

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
  }, [])

  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const imageObject = shapes.find(s => !s.hidden && !s.locked && s.id === selectedImage && s.type === 'image')
  const [cropDraft,setCropDraft] = useState<{id:string;x:number;y:number;w:number;h:number}|null>(null)
  const cropping = cropDraft && cropDraft.id===imageObject?.id && tool==='select' ? cropDraft : null
  useEffect(()=>{setCropDraft(null)},[selectedImage,tool])
  function startCrop(){if(imageObject)setCropDraft({id:imageObject.id,x:0,y:0,w:1,h:1})}
  function applyCrop(){
    if(!imageObject||!cropping)return
    const a=imageObject.crop??{x:0,y:0,w:1,h:1}, b=cropping
    const w=imageObject.width, h=imageObject.height, nw=w*b.w, nh=h*b.h
    const r=(imageObject.angle??0)*Math.PI/180
    const dx=(b.x+b.w/2-.5)*w, dy=(b.y+b.h/2-.5)*h
    patchImage({width:nw,height:nh,x:imageObject.x+w/2+dx*Math.cos(r)-dy*Math.sin(r)-nw/2,y:imageObject.y+h/2+dx*Math.sin(r)+dy*Math.cos(r)-nh/2,crop:{x:a.x+(imageObject.flipX?1-b.x-b.w:b.x)*a.w,y:a.y+(imageObject.flipY?1-b.y-b.h:b.y)*a.h,w:a.w*b.w,h:a.h*b.h}})
    setCropDraft(null)
  }
  const imageInput = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLElement>(null)
  function patchImage(patch: Partial<Shape>, history = true) {
    if (!imageObject) return
    if (history) saveHistory()
    setShapes(prev => prev.map(s => s.id === imageObject.id ? {...s,...patch} : s))
  }
  function importImage(file: File, point?: {x:number;y:number}) {
    if (!file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      const src = String(reader.result)
      const img = new window.Image()
      img.onload = () => {
        importedImages.set(src,img)
        const scale = Math.min(1,420/img.naturalWidth,320/img.naturalHeight)
        const width = img.naturalWidth*scale, height = img.naturalHeight*scale
        const id = crypto.randomUUID()
        const x = point?.x ?? (window.innerWidth/2-offset.x)/zoom-width/2
        const y = point?.y ?? ((window.innerHeight-65)/2-offset.y)/zoom-height/2
        saveHistory()
        setShapes(prev=>[...prev,{id,type:'image',imageSrc:src,x,y,width,height,points:[],particles:[],color:'#db2777',size:1,opacity:1}])
        setTool('select');setSelectedSolid(null);setSelectedText(null);setSelectedImage(id);setMulti([id]);setLayerId(id);setFlowMenu(false);setShapeMenu(false)
      }
      img.onerror = () => window.alert('Unable to open this image.')
      img.src = src
    }
    reader.readAsDataURL(file)
  }
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const file = Array.from(e.clipboardData?.files ?? []).find(f=>f.type.startsWith('image/'))
      if(file){e.preventDefault();importImage(file)}
    }
    window.addEventListener('paste',paste)
    return ()=>window.removeEventListener('paste',paste)
  },[zoom,offset])
  const [selectedText, setSelectedText] = useState<string | null>(null)
  const textObject = shapes.find(s => !s.hidden && !s.locked && s.id === selectedText && (s.type === 'text' || s.type === 'sticky'))
  const [editing, setEditing] = useState<{id: string; value: string} | null>(null)
  const [flowMenu, setFlowMenu] = useState(false)
  const startPort = useRef<{id:string; port:number}|null>(null)
  const [source, setSource] = useState<string | null>(null)
  const [pointer, setPointer] = useState<{x:number;y:number} | null>(null)
  const [route, setRoute] = useState<'straight'|'curved'|'elbow'>('elbow')
  const [both, setBoth] = useState(false)
  const [connectorLabel, setConnectorLabel] = useState('')
  const [dragPosition, setDragPosition] = useState<{id:string;x:number;y:number}|null>(null)
  useEffect(() => { if (tool !== 'connector') { setSource(null); startPort.current=null } }, [tool])
  const tools = [
    { id: 'sticky', icon: StickyNote, name: 'Sticky Note' },
    { id: 'text', icon: Type, name: 'Text' },
    { id: 'select', icon: MousePointer2, name: 'Select' },
    { id: 'pen', icon: Pencil, name: 'Pencil' },
    { id: 'spray', icon: SprayCan, name: 'Graffiti Spray' },
    { id: 'oil', icon: Paintbrush, name: 'Oil Brush' },
    { id: 'crayon', icon: CrayonIcon, name: 'Crayon' },
    { id: 'marker', icon: Highlighter, name: 'Marker' },
    { id: 'eraser', icon: Eraser, name: 'Eraser' }
  ] as const

  function choose(s:Shape,add=false) {
    if(s.locked||s.hidden)return
    const ids=s.groupId?current.current.filter(a=>a.groupId===s.groupId&&!a.locked&&!a.hidden).map(a=>a.id):[s.id]
    const next=add?(ids.every(id=>multiSet.has(id))?multi.filter(id=>!ids.includes(id)):[...new Set([...multi,...ids])]):ids
    setMulti(next);selectLayer(s)
    if(next.length!==1){setSelectedImage(null);setSelectedSolid(null);setSelectedText(null)}
  }
  function batch(action:string){
    const items=current.current.filter(s=>multiSet.has(s.id)&&!s.locked&&!s.hidden&&(action==='delete'||s.type!=='connector'))
    if(!items.length)return
    const ids=new Set(items.map(s=>s.id));const groupId=crypto.randomUUID()
    saveHistory()
    if(action==='delete'){setShapes(p=>p.filter(s=>!ids.has(s.id)&&!ids.has(s.from??'')&&!ids.has(s.to??'')));setMulti([]);setLayerId(null);setSelectedImage(null);setSelectedSolid(null);setSelectedText(null);return}
    if(action==='duplicate'){const copies=items.map(s=>({...s,id:crypto.randomUUID(),groupId:s.groupId?`${groupId}:${s.groupId}`:undefined,x:s.x+20,y:s.y+20}));setShapes(p=>[...p,...copies]);setMulti(copies.map(s=>s.id));setSelectedImage(null);setSelectedSolid(null);setSelectedText(null);return}
    const bs=items.map(bounds), right=Math.max(...bs.map(b=>b.x+b.w/2)), bottom=Math.max(...bs.map(b=>b.y+b.h/2))
    const left=Math.min(...items.map(s=>bounds(s).x-bounds(s).w/2)),top=Math.min(...items.map(s=>bounds(s).y-bounds(s).h/2))
    if(action==='rotateCW'||action==='rotateCCW'){
      const cx=(left+right)/2,cy=(top+bottom)/2,d=action==='rotateCW'?90:-90,r=d*Math.PI/180;
      setShapes(p=>p.map(a=>!ids.has(a.id)?a:{...a,x:cx+(a.x-cx)*Math.cos(r)-(a.y-cy)*Math.sin(r),y:cy+(a.x-cx)*Math.sin(r)+(a.y-cy)*Math.cos(r),blockRotation:(a.blockRotation??0)+d}));return
    }
    if(action==='distributeX'||action==='distributeY'){
      const horizontal=action==='distributeX', sorted=[...items].sort((a,b)=>horizontal?bounds(a).x-bounds(b).x:bounds(a).y-bounds(b).y);
      if(sorted.length<3)return;const first=bounds(sorted[0]),last=bounds(sorted[sorted.length-1]);const start=horizontal?first.x:first.y,end=horizontal?last.x:last.y;
      const shifts=new Map(sorted.map((a,i)=>[a.id,start+(end-start)*i/(sorted.length-1)-(horizontal?bounds(a).x:bounds(a).y)]));setShapes(p=>p.map(a=>shifts.has(a.id)?{...a,x:a.x+(horizontal?shifts.get(a.id)!:0),y:a.y+(horizontal?0:shifts.get(a.id)!)}:a));return
    }
    if(['right','bottom','centerX','centerY'].includes(action)){setShapes(p=>p.map(a=>{if(!ids.has(a.id))return a;const b=bounds(a);return {...a,x:a.x+(action==='right'?right-b.x-b.w/2:action==='centerX'?(left+right)/2-b.x:0),y:a.y+(action==='bottom'?bottom-b.y-b.h/2:action==='centerY'?(top+bottom)/2-b.y:0)}}));return}

    setShapes(p=>p.map(s=>!ids.has(s.id)?s:action==='group'?{...s,groupId}:action==='ungroup'?{...s,groupId:undefined}:action==='left'?{...s,x:s.x+left-(bounds(s).x-bounds(s).w/2)}:action==='top'?{...s,y:s.y+top-(bounds(s).y-bounds(s).h/2)}:s))
  }
  const copiedShapes = useRef<Shape[]>([])
  const pasteCount = useRef(0)
  function copySelection() {
    const items = current.current.filter(s => multiSet.has(s.id) && !s.hidden)
    if (!items.length) return
    copiedShapes.current = structuredClone(items)
    pasteCount.current = 0
  }
  function pasteSelection() {
    const items = copiedShapes.current
    if (!items.length) return
    const ids = new Map(items.map(s => [s.id, crypto.randomUUID()]))
    const groups = new Map<string, string>()
    const delta = 20 * ++pasteCount.current
    const copies = items.filter(s => s.type !== 'connector' || (ids.has(s.from ?? '') && ids.has(s.to ?? ''))).map(s => {
      if (s.groupId && !groups.has(s.groupId)) groups.set(s.groupId, crypto.randomUUID())
      return {...structuredClone(s), id: ids.get(s.id)!, groupId: s.groupId ? groups.get(s.groupId) : undefined, from: s.from ? ids.get(s.from) : undefined, to: s.to ? ids.get(s.to) : undefined, x:s.x+delta, y:s.y+delta, locked:false}
    })
    if (!copies.length) return
    saveHistory()
    setShapes(p => [...p, ...copies])
    setMulti(copies.map(s => s.id))
    setLayerId(null); setSelectedImage(null); setSelectedSolid(null); setSelectedText(null)
    setTool('select')
    if (copies.length === 1) selectLayer(copies[0])
  }
  function deleteSelection() { batch('delete') }

  function selectLayer(s:Shape) {
    setLayerId(s.id);setTool('select');setEditing(null)
    setSelectedImage(s.type==='image'?s.id:null)
    setSelectedSolid(isSolid(s.type)?s.id:null)
    setSelectedText(s.type==='sticky'||s.type==='text'?s.id:null)
  }
  function layerPatch(id:string,patch:Partial<Shape>) {
    saveHistory();setShapes(prev=>prev.map(s=>s.id===id?{...s,...patch}:s))
    if(patch.hidden||patch.locked){setEditing(null);setSelectedImage(null);setSelectedSolid(null);setSelectedText(null)}
  }
  function moveLayer(id:string,delta:number,target?:string) {
    const a=[...current.current],i=a.findIndex(s=>s.id===id),j=target?a.findIndex(s=>s.id===target):i+delta
    if(i<0||j<0||j>=a.length||i===j)return
    saveHistory();const [item]=a.splice(i,1);a.splice(j,0,item);setShapes(()=>a)
  }
  function layerName(s:Shape){return s.name||s.type.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())}
  const layerButton={border:0,background:'transparent',color:'#64748b',cursor:'pointer',padding:5,display:'inline-flex',alignItems:'center' as const}
  const chosenLayer=shapes.find(s=>s.id===layerId)
  const chosenConnector=chosenLayer?.type==='connector'&&!chosenLayer.locked&&!chosenLayer.hidden?chosenLayer:null
  function patchText(patch: Partial<Shape>) {
    if (!textObject) return
    saveHistory()
    setShapes(prev => prev.map(s => s.id === textObject.id ? {...s,...patch} : s))
  }
  function placeholderFor(s: Shape) {
    if (s.placeholder !== undefined) return s.placeholder
    return whiteCanvas && ['+ Add images or ideas', '+ Add details', '+ Add note', '+ Add task', 'Add your thoughts', 'Another idea'].includes(s.text ?? '') ? s.text ?? '' : ''
  }
  function beginText(s: Shape) {
    setEditing({id:s.id,value:placeholderFor(s) ? '' : s.text ?? ''})
  }
  function editedShape(s: Shape, value: string): Shape {
    const prompt = placeholderFor(s)
    return prompt && !value.trim() ? {...s,text:prompt,placeholder:prompt} : {...s,text:value,placeholder:''}
  }
  function commitText() {
    if (!editing) return
    saveHistory()
    setShapes(prev => prev.map(s => s.id === editing.id ? editedShape(s,editing.value) : s))
    setEditing(null)
  }
  function saveHistory() {
    if (readOnly) return;

    past.current.push(current.current)
    if(past.current.length>50) past.current.shift()
    future.current = []
  }

  function setShapes(action: (prev: Shape[]) => Shape[]) {
    if (readOnly) return
    const next = action(current.current)
    current.current = next
    updateShapes(next)
  }

  function undo() {
    if (readOnly) return;

    if (drawing.current) return
    const previous = past.current.pop()
    if (!previous) return

    future.current.push(current.current)
    current.current = previous
    updateShapes(previous)
  }

  function redo() {
    if (readOnly) return;

    if (drawing.current) return
    const next = future.current.pop()
    if (!next) return

    past.current.push(current.current)
    if(past.current.length>50) past.current.shift()
    current.current = next
    updateShapes(next)
  }

  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return

      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      }

      if (e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      }
    }

    window.addEventListener('keydown', keyboard)

    return () => {
      window.removeEventListener('keydown', keyboard)
    }
  }, [])

  function handleMouseDown(e: KonvaEventObject<MouseEvent>) {
    if(hand||space||e.evt.button===1){e.evt.preventDefault();pan.current={x:e.evt.clientX,y:e.evt.clientY,ox:offset.x,oy:offset.y};return}
    if (editing) commitText()
    if (tool === 'connector') {
      const p=e.target.getStage()?.getRelativePointerPosition()
      const hit=p && nearestPort(p)
      startPort.current=hit || null
      setSource(hit?.id ?? null); setPointer(p ?? null); return
    }
    if (tool === 'select' || tool === 'eraser') {
      if (e.target === e.target.getStage()) { if(tool==='select'){marqueeStart.current=e.target.getStage()?.getRelativePointerPosition()??null;setMulti([])} setSelectedSolid(null); setSelectedText(null); setSelectedImage(null);setLayerId(null) }
      return
    }
    setSelectedSolid(null)
    setSelectedText(null)
    setSelectedImage(null)

    const pos = e.target.getStage()?.getRelativePointerPosition()
    if (!pos) return

    if (tool === 'sticky' || tool === 'text') {
      const id = crypto.randomUUID()
      const note: Shape = { id, type: tool, x: pos.x, y: pos.y, width: 200, height: 150, points: [], particles: [], color: tool === 'sticky' ? '#fef08a' : color, size: 20, opacity: 1, text: '' }
      saveHistory()
      setShapes(prev => [...prev, note])
      setTool('select')
      setSelectedText(id)
      setMulti([id]); setLayerId(id)
      setEditing({ id, value: '' })
      return
    }
    saveHistory()
    drawing.current = true

    draft.current = {
        id: crypto.randomUUID(),
        type: tool,
        filled: isFlow(tool) || filled,
        x: pos.x,
        y: pos.y,
        width: 0,
        height: 0,
        points: [0, 0, 0.01, 0.01],
        particles:
          tool === 'spray' || tool === 'crayon'
            ? createParticles(0, 0, tool, size)
            : [],
        color,
        size,
        opacity: opacity / 100
    }
    setActive(draft.current)
  }

  function handleMouseMove(e: KonvaEventObject<MouseEvent>) {
    if(pan.current){const p=pan.current;pendingPan.current={x:p.ox+e.evt.clientX-p.x,y:p.oy+e.evt.clientY-p.y};if(panFrame.current===null)panFrame.current=requestAnimationFrame(flushPan);return}
    if(marqueeStart.current){const p=e.target.getStage()?.getRelativePointerPosition();const a=marqueeStart.current;if(p)setMarquee({x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),w:Math.abs(p.x-a.x),h:Math.abs(p.y-a.y)});return}
    if (tool === 'connector') { setPointer(e.target.getStage()?.getRelativePointerPosition() ?? null); return }
    if (!drawing.current) return

    const pos = e.target.getStage()?.getRelativePointerPosition()
    if (!pos) return

    {
      const last = draft.current
      if (!last) return

      const updated = { ...last }

      const x = pos.x - last.x
      const y = pos.y - last.y

      if (last.type === 'line' && e.evt.shiftKey) {
        const angle = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4)
        const length = Math.hypot(x, y)
        updated.width = Math.cos(angle) * length
        updated.height = Math.sin(angle) * length
      } else if (isGeometry(last.type)) {
        updated.width = x
        updated.height = y
      } else {
        updated.points = [...last.points, x, y]

        if (last.type === 'spray' || last.type === 'crayon') {
          const previousX = last.points[last.points.length - 2]
          const previousY = last.points[last.points.length - 1]
          const dx = x - previousX
          const dy = y - previousY
          const distance = Math.sqrt(dx * dx + dy * dy)
          const spacing = Math.max(2, last.size * 0.4)
          if (distance < 0.5) return
          const steps = Math.max(1, Math.ceil(distance / spacing))
          const newParticles: Particle[] = []

          for (let i = 1; i <= steps; i++) {
            const t = i / steps
            const px = previousX + dx * t
            const py = previousY + dy * t

            newParticles.push(
              ...createParticles(px, py, last.type, last.size)
            )
          }

          updated.particles = [
            ...last.particles,
            ...newParticles
          ]
        }
      }

      draft.current = updated
      if (frame.current === null) {
        frame.current = requestAnimationFrame(() => {
          frame.current = null
          setActive(draft.current)
        })
      }
    }
  }

  function handleMouseUp(e?: KonvaEventObject<MouseEvent>) {
    if(pan.current){flushPan();pan.current=null;return}
    if(marqueeStart.current){marqueeStart.current=null;if(marquee){setMulti(shapes.filter(s=>{if(s.hidden||s.locked||s.type==='connector')return false;const b=bounds(s);return b.x+b.w/2>=marquee.x&&b.x-b.w/2<=marquee.x+marquee.w&&b.y+b.h/2>=marquee.y&&b.y-b.h/2<=marquee.y+marquee.h}).map(s=>s.id))}setMarquee(null);return}
    if (startPort.current) {
      const start=startPort.current; startPort.current=null; setSource(null)
      const p=e?.target.getStage()?.getRelativePointerPosition()
      const end=p && e?.evt.type !== 'mouseleave' ? nearestPort(p,start.id) : null
      if(end) {
        saveHistory()
        setShapes(prev=>[...prev,{id:crypto.randomUUID(),type:'connector',from:start.id,to:end.id,fromPort:start.port,toPort:end.port,route,both,text:connectorLabel,x:0,y:0,width:0,height:0,points:[],particles:[],color,size,opacity:opacity/100}])
      }
      return
    }
    if (!drawing.current) return
    drawing.current = false
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    const finished = draft.current
    draft.current = null
    if (finished) {
      setShapes(prev => [...prev, finished])
      if (isFlow(finished.type)) setTool('select')
      if (isSolid(finished.type)) {
        setSelectedSolid(finished.id)
        setMulti([finished.id]); setLayerId(finished.id)
        setTool('select')
      }
    }
    setActive(null)
  }
  function clearBoard() {
    handleMouseUp()
    if (current.current.length === 0) return
    saveHistory()
    setShapes(() => [])
  }
  function removeShape(id: string) {
    if (tool !== 'eraser' || current.current.find(s=>s.id===id)?.locked) return

    saveHistory()
    setShapes(prev => prev.filter(s => s.id !== id && s.from !== id && s.to !== id))
  }

  function connectable(s: Shape) { return s.type === 'sticky' || s.type === 'text' || (isGeometry(s.type) && s.type !== 'line') }
  function bounds(s: Shape) {
    const p = dragPosition?.id === s.id ? dragPosition : s
    const square = isSolid(s.type) || s.type === 'square' || s.type === 'circle'
    const w = Math.max(1,square ? Math.min(Math.abs(s.width),Math.abs(s.height)) : Math.abs(s.width))
    const h = Math.max(1,square ? w : Math.abs(s.height))
    const dx=(s.width<0?-w:0)+w/2,dy=(s.height<0?-h:0)+h/2,r=(s.blockRotation??0)*Math.PI/180,c=Math.cos(r),sn=Math.sin(r)
    return {x:p.x+dx*c-dy*sn,y:p.y+dx*sn+dy*c,w:Math.abs(w*c)+Math.abs(h*sn),h:Math.abs(w*sn)+Math.abs(h*c)}
  }
  function edge(a: ReturnType<typeof bounds>, b: {x:number;y:number}) {
    const dx=b.x-a.x,dy=b.y-a.y
    const t=1/Math.max(Math.abs(dx)/(a.w/2),Math.abs(dy)/(a.h/2),0.00001)
    return {x:a.x+dx*t,y:a.y+dy*t}
  }
  function ports(s:Shape) {
    const b=bounds(s)
    return [{x:b.x,y:b.y-b.h/2},{x:b.x+b.w/2,y:b.y},{x:b.x,y:b.y+b.h/2},{x:b.x-b.w/2,y:b.y}]
  }
  function nearestPort(p:{x:number;y:number},exclude?:string) {
    let best:{id:string;port:number}|null=null, distance=24/zoom
    for(const s of current.current) if(connectable(s)&&!s.hidden&&!s.locked&&s.id!==exclude) {
      ports(s).forEach((q,i)=>{const d=Math.hypot(p.x-q.x,p.y-q.y);if(d<distance){distance=d;best={id:s.id,port:i}}})
    }
    return best as {id:string;port:number}|null
  }
  const shapeById=useMemo(()=>new Map(shapes.map(s=>[s.id,s])),[shapes])
  function renderConnector(s: Shape) {
    const a=shapeById.get(s.from??''),b=shapeById.get(s.to??'')
    if(!a||!b||s.hidden||a.hidden||b.hidden)return null
    const aa=bounds(a),bb=bounds(b),p=s.fromPort===undefined?edge(aa,bb):ports(a)[s.fromPort],q=s.toPort===undefined?edge(bb,aa):ports(b)[s.toPort],mx=(p.x+q.x)/2,my=(p.y+q.y)/2
    const points=s.route==='elbow'?[p.x,p.y,mx,p.y,mx,q.y,q.x,q.y]:s.route==='curved'?[p.x,p.y,mx,my-35,q.x,q.y]:[p.x,p.y,q.x,q.y]
    return <Group key={s.id} id={s.id} onClick={()=>{if(hand||space||s.locked)return;if(tool==='select'){choose(s);setSettingsOpen(true)}else removeShape(s.id)}}>
      <Arrow points={points} tension={s.route==='curved'?0.5:0} stroke={s.color} fill={s.color} strokeWidth={s.size} opacity={s.opacity} pointerLength={12} pointerWidth={10} pointerAtBeginning={s.direction ? s.direction==='start'||s.direction==='both' : Boolean(s.both)} pointerAtEnding={s.direction!=='start'&&s.direction!=='none'} hitStrokeWidth={18} lineJoin="round" />
      {s.text && <Text x={mx-75} y={my-22} width={150} align="center" text={s.text} fontSize={14} fill={s.color}/>}
    </Group>
  }
  function renderShape(shape: Shape, preview = false) {
    if (shape.hidden) return null
    if (shape.type === 'connector') return renderConnector(shape)
    const common = {
      id: shape.id,
      x: shape.x,
      y: shape.y,
      opacity: shape.opacity,
      rotation: shape.blockRotation??0,
      draggable: !preview && !shape.locked && tool === 'select' && !hand && !space,
      onClick: (e:KonvaEventObject<MouseEvent>) => { if(hand||space)return;if(tool==='select'){choose(shape,e.evt.shiftKey);if(!preview&&!e.evt.shiftKey&&!shape.locked&&!shape.groupId&&(shape.type==='text'||shape.type==='sticky')&&placeholderFor(shape))beginText(shape);}else if(tool==='eraser')removeShape(shape.id) },
      onDragStart: () => {
        if (isSolid(shape.type)) setMovingSolid(true)
        const ids=shape.groupId?current.current.filter(a=>a.groupId===shape.groupId&&!a.locked&&!a.hidden).map(a=>a.id):multiSet.has(shape.id)?multi:[shape.id]
        if(ids.length>1){saveHistory();groupDrag.current={id:shape.id,start:current.current,x:shape.x,y:shape.y,ids:new Set(ids)};setMulti(ids);setSelectedImage(null);setSelectedText(null);setSelectedSolid(null)}
      },
      onDragMove: (e: KonvaEventObject<DragEvent>) => { if(e.target!==e.currentTarget)return;const g=groupDrag.current;if(g?.id===shape.id){groupDragDelta.current={x:e.target.x()-g.x,y:e.target.y()-g.y};if(groupDragFrame.current===null){groupDragFrame.current=requestAnimationFrame(()=>{groupDragFrame.current=null;applyGroupDrag()})}return} if(connectable(shape)) setDragPosition({id:shape.id,x:e.target.x(),y:e.target.y()}) },
      onDragEnd: (e: KonvaEventObject<DragEvent>) => {
        setMovingSolid(false)
        setDragPosition(null)
        if (e.target !== e.currentTarget) return

        if(groupDrag.current?.id===shape.id){const g=groupDrag.current;if(groupDragFrame.current!==null){cancelAnimationFrame(groupDragFrame.current);groupDragFrame.current=null}groupDragDelta.current={x:e.target.x()-g.x,y:e.target.y()-g.y};applyGroupDrag();groupDrag.current=null;return}
        saveHistory()

        const x = e.target.x()
        const y = e.target.y()

        setShapes(prev =>
          prev.map(s =>
            s.id === shape.id ? { ...s, x, y } : !s.locked && !s.hidden && ((multiSet.has(shape.id)&&multiSet.has(s.id))||(shape.groupId&&s.groupId===shape.groupId)) ? {...s,x:s.x+x-shape.x,y:s.y+y-shape.y} : s
          )
        )
      }
    }

    if (shape.type === 'image') {
      const img = importedImages.get(shape.imageSrc ?? '')
      return <Group key={shape.id} {...common}>
        <Group x={shape.width/2} y={shape.height/2} rotation={shape.angle ?? 0} scaleX={shape.flipX ? -1 : 1} scaleY={shape.flipY ? -1 : 1}>
          <CanvasShape x={-shape.width/2} y={-shape.height/2} width={shape.width} height={shape.height} fill="white" sceneFunc={ctx=>{if(img){const c=shape.crop??{x:0,y:0,w:1,h:1};ctx.drawImage(img,c.x*img.naturalWidth,c.y*img.naturalHeight,c.w*img.naturalWidth,c.h*img.naturalHeight,0,0,shape.width,shape.height)}}} hitFunc={(ctx,node)=>{ctx.beginPath();ctx.rect(0,0,shape.width,shape.height);ctx.closePath();ctx.fillStrokeShape(node)}}/>
        </Group>
      </Group>
    }
    if (shape.type === 'sticky' || shape.type === 'text') {
      const sticky = shape.type === 'sticky'
      return <Group key={shape.id} {...common} onDblClick={() => { if (tool === 'select' && !shape.locked) beginText(shape) }}>
        <Rect width={shape.width} height={shape.height} fill={shape.yearBadge ? shape.fillColor ?? '#F9A8D4' : sticky ? shape.color : 'transparent'} stroke={shape.yearBadge ? shape.color : undefined} strokeWidth={shape.yearBadge ? shape.badgeBorderWidth ?? 0 : 0} cornerRadius={Math.max(0, Math.min(shape.cornerRadius ?? (shape.yearBadge ? shape.badgeCornerRadius ?? 0 : sticky ? 8 : 0), Math.abs(shape.width)/2, Math.abs(shape.height)/2))} shadowColor="#000" shadowBlur={sticky ? 10 : 0} shadowOpacity={sticky ? 0.12 : 0} shadowOffsetY={3}/>
        <Text x={12} y={12} width={shape.width - 24} height={shape.height - 24} text={editing?.id === shape.id ? '' : shape.text || 'Double-click to edit'} fontSize={shape.size} fontFamily={shape.fontFamily ?? 'Arial'} fontStyle={`${shape.italic ? 'italic ' : ''}${shape.bold ? 'bold' : 'normal'}`} textDecoration={shape.underline ? 'underline' : ''} align={shape.align ?? 'left'} fill={shape.yearBadge ? shape.textColor ?? '#831843' : sticky ? '#292524' : shape.color} verticalAlign={shape.yearBadge?'middle':'top'} wrap="word" />
      </Group>
    }
    if (shape.type === 'spray' || shape.type === 'crayon') {
      return (
        <Group key={shape.id} {...common}>
          <Line
            points={shape.points}
            stroke={shape.color}
            strokeWidth={shape.size}
            opacity={0.01}
            hitStrokeWidth={Math.max(15, shape.size * 3)}
          />

          <CanvasShape
            listening={false}
            sceneFunc={(context) => {
              context.save()
              const cached = preview ? null : getParticleImage(shape)
              if (cached) {
                context.drawImage(cached.canvas, cached.x, cached.y)
                context.restore()
                return
              }
              context.fillStyle = shape.color

              for (const particle of shape.particles) {
                context.globalAlpha = shape.opacity * particle.opacity
                context.beginPath()
                context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
                context.fill()
              }

              context.restore()
            }}
          />
        </Group>
      )
    }

    if (shape.type === 'oil') {
      return (
        <Group key={shape.id} {...common}>
          {Array.from({ length: 9 }, (_, i) => (
            <Line
              key={i}
              x={(i - 4) * shape.size / 8}
              y={(i - 4) * shape.size / 12}
              points={shape.points}
              stroke={shape.color}
              strokeWidth={Math.max(1, shape.size * 0.65)}
              opacity={0.25 + (i % 3) * 0.15}
              lineCap="round"
              lineJoin="round"
              tension={0.3}
            />
          ))}
        </Group>
      )
    }

    if (shape.type === 'pen' || shape.type === 'marker') {
      return (
        <Line
          key={shape.id}
          {...common}
          points={shape.points}
          stroke={shape.color}
          strokeWidth={
            shape.type === 'marker'
              ? shape.size * 3
              : shape.size
          }
          opacity={
            shape.type === 'marker'
              ? shape.opacity * 0.4
              : shape.opacity
          }
          lineCap={shape.type === 'marker' ? 'square' : 'round'}
          lineJoin="round"
          tension={0.3}
          hitStrokeWidth={15}
        />
      )
    }

    if (shape.type === 'line') {
      return (
        <Line key={shape.id} {...common}
          points={[0, 0, shape.width, shape.height]}
          stroke={shape.color} strokeWidth={shape.size}
          lineCap="round" hitStrokeWidth={Math.max(15, shape.size)}
        />
      )
    }

    if (isSolid(shape.type)) {
      const kind = shape.type
      const side = Math.max(1, Math.min(Math.abs(shape.width), Math.abs(shape.height)))
      return (
        <Group key={shape.id} {...common}>
          <CanvasShape
            x={shape.width < 0 ? -side : 0}
            y={shape.height < 0 ? -side : 0}
            width={side} height={side}
            sceneFunc={context => {
              if (solidModule) {
                context.drawImage(solidModule.getSolidImage(shape, kind), 0, 0, side, side)
              } else {
                context.fillStyle = shape.color
                context.fillRect(0, 0, side, side)
              }
            }}
            hitFunc={(context, node) => {
              context.beginPath()
              context.rect(0, 0, side, side)
              context.closePath()
              context.fillStrokeShape(node)
            }}
            fill={shape.color}
          />
        </Group>
      )
    }
    if (!isGeometry(shape.type)) return null
    const w = Math.abs(shape.width)
    const h = Math.abs(shape.height)
    const side = Math.min(w, h)
    const square = shape.type === 'square' || shape.type === 'circle'
    const width = square ? side : w
    const height = square ? side : h
    return (
      <Group key={shape.id} {...common} onDblClick={()=>{if(isFlow(shape.type)&&tool==='select'&&!shape.locked){const value=window.prompt('Shape label',shape.text ?? '');if(value!==null){saveHistory();setShapes(prev=>prev.map(s=>s.id===shape.id?{...s,text:value}:s))}}}}>
        {roundedBlock(shape.type) && !shape.customPath && shape.cornerRadius !== undefined && shape.cornerRadius > 0 ? <Group x={shape.width<0?-width:0} y={shape.height<0?-height:0}>
          <Rect x={shape.type==='square'?width*.12:0} y={shape.type==='square'?height*.12:0} width={shape.type==='square'?width*.76:width} height={shape.type==='square'?height*.76:height} cornerRadius={Math.min(shape.cornerRadius, width*(shape.type==='square'?.38:.5), height*(shape.type==='square'?.38:.5))} stroke={shape.color} strokeWidth={shape.size} hitStrokeWidth={Math.max(12,shape.size)} fill={isFlow(shape.type)?shape.fillColor??'#fdf2f8':shape.filled?shape.fillColor??shape.color:undefined}/>
          {shape.type==='predefined' && [.15,.85].map(v=><Line key={v} points={[width*v,0,width*v,height]} stroke={shape.color} strokeWidth={shape.size}/>)}
        </Group> : <Path
          data={shape.customPath ?? shapePaths[shape.type]}
          x={shape.width < 0 ? -width : 0}
          y={shape.height < 0 ? -height : 0}
          scaleX={Math.max(0.001, width / 100)}
          scaleY={Math.max(0.001, height / 100)}
          stroke={shape.color}
          strokeWidth={shape.size}
          strokeScaleEnabled={false}
          hitStrokeWidth={Math.max(12, shape.size)}
          fill={isFlow(shape.type) ? (shape.fillColor ?? '#fdf2f8') : shape.filled ? (shape.fillColor ?? shape.color) : undefined}
          lineJoin="round"
          lineCap="round"
        />}
        {isFlow(shape.type) && <Text x={shape.width<0?-width:0} y={shape.height<0?-height:0} width={width} height={height} text={shape.text ?? ''} align="center" verticalAlign="middle" fontSize={shape.size > 5 ? shape.size : 16} fill={shape.textColor ?? shape.color} listening={false}/>}
      </Group>
    )
  }

  function renderSolidControls(shape: Shape) {
    const side = Math.max(1, Math.min(Math.abs(shape.width), Math.abs(shape.height)))
    const left = shape.x + (shape.width < 0 ? -side : 0)
    const top = shape.y + (shape.height < 0 ? -side : 0)
    const cx = left + side / 2, cy = top + side / 2
    const r = side / 2 + 16 / zoom
    const colors = ['#ef4444', '#22c55e', '#3b82f6']
    return <Group>
      <Rect x={left} y={top} width={side} height={side} stroke="#db2777" strokeWidth={1 / zoom} dash={[5 / zoom, 4 / zoom]} listening={false} />
      {colors.map((stroke, axis) => (
        <Ellipse key={axis} x={cx} y={cy} radiusX={r} radiusY={axis === 2 ? r : r * .38} rotation={axis === 0 ? -45 : axis === 1 ? 45 : 0}
          stroke={stroke} strokeWidth={2 / zoom} hitStrokeWidth={12 / zoom} draggable
          onDragStart={e => { e.cancelBubble = true; saveHistory() }}
          onDragMove={e => {
            e.cancelBubble = true
            const dx = e.target.x() - cx, dy = e.target.y() - cy
            e.target.position({ x: cx, y: cy })
            setShapes(prev => prev.map(s => {
              if (s.id !== shape.id) return s
              const rotation3D: [number, number, number] = [...(s.rotation3D ?? [25, 35, 0])]
              const delta = (axis === 0 ? dy : axis === 1 ? dx : dx - dy) * zoom
              rotation3D[axis] = ((rotation3D[axis] + delta + 180) % 360 + 360) % 360 - 180
              return { ...s, rotation3D }
            }))
          }} onDragEnd={e => { e.cancelBubble = true; e.target.position({ x: cx, y: cy }) }} />
      ))}
      {[[0,0],[1,0],[0,1],[1,1]].map(([u,v], i) => <Circle key={i} x={left + u * side} y={top + v * side} radius={5 / zoom} fill="white" stroke="#db2777" strokeWidth={1.5 / zoom} draggable
        onDragStart={e => { e.cancelBubble = true; saveHistory() }}
        onDragMove={e => {
          e.cancelBubble = true
          const anchorX = left + (1-u)*side, anchorY = top + (1-v)*side
          const p = e.target.position()
          const n = Math.max(12, Math.max((p.x-anchorX)*(u?1:-1), (p.y-anchorY)*(v?1:-1)))
          setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, x: anchorX - (u?0:n), y: anchorY - (v?0:n), width:n, height:n } : s))
        }} onDragEnd={e => { e.cancelBubble = true }} />)}
    </Group>
  }

  const selectedItems=useMemo(()=>shapes.filter(s=>multiSet.has(s.id)&&!s.hidden&&!s.locked&&s.type!=='connector'),[shapes,multiSet])
  const editableGeometry=tool==='select' && selectedItems.length<=1 ? shapes.find(s=>s.id===layerId&&!s.hidden&&!s.locked&&isGeometry(s.type)&&!isSolid(s.type)&&s.type!=='line') : undefined
  const isSingleGroup=selectedItems.length>1&&Boolean(selectedItems[0].groupId)&&selectedItems.every(s=>s.groupId===selectedItems[0].groupId)
  const groupBox=isSingleGroup?(()=>{const bs=selectedItems.map(bounds);const x=Math.min(...bs.map(b=>b.x-b.w/2)),y=Math.min(...bs.map(b=>b.y-b.h/2));return {x,y,w:Math.max(1,Math.max(...bs.map(b=>b.x+b.w/2))-x),h:Math.max(1,Math.max(...bs.map(b=>b.y+b.h/2))-y)}})():null
  const groupResize=useRef<{x:number;y:number;w:number;h:number;ids:Set<string>}|null>(null)
  function renderGroupControls(){
    if(tool!=='select')return null
    if(selectedItems.length<2){
      const a=editableGeometry;if(!a)return null;const b=bounds(a);const x=b.x-b.w/2,y=b.y-b.h/2;
      return <Group><Rect x={x} y={y} width={b.w} height={b.h} stroke="#db2777" strokeWidth={1/zoom} listening={false}/><Circle x={x+b.w} y={y+b.h} radius={6/zoom} fill="white" stroke="#db2777" strokeWidth={2/zoom} draggable onMouseDown={e=>{e.cancelBubble=true}} onDragStart={e=>{e.cancelBubble=true;saveHistory()}} onDragMove={e=>{e.cancelBubble=true;const w=Math.max(15,e.target.x()-x),h=Math.max(15,e.target.y()-y);setShapes(prev=>prev.map(s=>s.id===a.id?{...s,x,y,width:w,height:h}:s))}} onDragEnd={e=>{e.cancelBubble=true}}/></Group>
    }
    if(selectedItems.length>50){
      const b=navigationBounds(selectedItems); if(!b)return null;
      return <Group listening={false}><Rect x={b.x} y={b.y} width={b.w} height={b.h} stroke="#db2777" strokeWidth={2/zoom} dash={[6/zoom,4/zoom]}/><Text x={b.x} y={b.y-18/zoom} text={`${selectedItems.length} selected`} fontSize={12/zoom} fill="#db2777"/></Group>
    }
    if(!groupBox){
      const units=new Map<string,Shape[]>()
      selectedItems.forEach(s=>{const key=s.groupId?`group:${s.groupId}`:`shape:${s.id}`;units.set(key,[...(units.get(key)??[]),s])})
      return <Group listening={false}>{Array.from(units.entries()).map(([key,items])=>{const bs=items.map(bounds);const x=Math.min(...bs.map(b=>b.x-b.w/2)),y=Math.min(...bs.map(b=>b.y-b.h/2));const w=Math.max(1,Math.max(...bs.map(b=>b.x+b.w/2))-x),h=Math.max(1,Math.max(...bs.map(b=>b.y+b.h/2))-y);return <Group key={key}><Rect x={x} y={y} width={w} height={h} stroke="#db2777" strokeWidth={1.5/zoom}/>{[[0,0],[1,0],[0,1],[1,1]].map(([u,v],i)=><Circle key={i} x={x+u*w} y={y+v*h} radius={4/zoom} fill="white" stroke="#db2777" strokeWidth={1.5/zoom}/>)}</Group>})}</Group>
    }
    const b=groupBox
    return <Group><Rect x={b.x} y={b.y} width={b.w} height={b.h} stroke="#db2777" strokeWidth={1.5/zoom} listening={false}/>
      {[[0,0],[.5,0],[1,0],[0,.5],[1,.5],[0,1],[.5,1],[1,1]].map(([u,v],i)=><Circle key={i} x={b.x+u*b.w} y={b.y+v*b.h} radius={5/zoom} fill="white" stroke="#db2777" strokeWidth={1.5/zoom} draggable onMouseDown={e=>{e.cancelBubble=true}} onDragStart={e=>{e.cancelBubble=true;saveHistory();transformStart.current=current.current;groupResize.current={...b,ids:new Set(multi)}}} onDragMove={e=>{e.cancelBubble=true;const g=groupResize.current,base=transformStart.current;if(!g||!base)return;const ax=g.x+(1-u)*g.w,ay=g.y+(1-v)*g.h;const px=e.target.x(),py=e.target.y();let kx=u===.5?1:Math.max(.05,(px-ax)/((2*u-1)*g.w)),ky=v===.5?1:Math.max(.05,(py-ay)/((2*v-1)*g.h));if(u!==.5&&v!==.5){kx=ky=Math.max(kx,ky)}setShapes(()=>base.map(a=>!g.ids.has(a.id)||a.locked||a.hidden||a.type==='connector'?a:{...a,x:ax+(a.x-ax)*kx,y:ay+(a.y-ay)*ky,width:a.width*kx,height:a.height*ky,points:a.points.map((p,i)=>p*(i%2?ky:kx)),particles:a.particles.map(p=>({...p,x:p.x*kx,y:p.y*ky,radius:p.radius*Math.min(kx,ky)})),size:a.size*Math.min(kx,ky)}))}} onDragEnd={e=>{e.cancelBubble=true;transformStart.current=null;groupResize.current=null}}/>)}
      <Text x={b.x} y={b.y-19/zoom} text={`Group · ${Math.round(b.w)} × ${Math.round(b.h)}`} fontSize={12/zoom} fill="#db2777" listening={false}/></Group>
  }
  const [folders,setFolders]=useState<WorkspaceFolder[]>([])
  const [customTemplates,setCustomTemplates]=useState<CustomTemplate[]>([])
  const [folderId,setFolderId]=useState('')
  function saveWorkspace(f:WorkspaceFolder[],t:CustomTemplate[]){
    setFolders(f);setCustomTemplates(t);
    const job=saveQueue.current.catch(()=>{}).then(async()=>{await projectStore(userId, st=>st.put({folders:f,templates:t},'workspace-organizer'),'readwrite')});saveQueue.current=job;void job.catch(e=>alert('Unable to save workspace: '+String(e)))
  }
  function addFolder(){const name=prompt('Folder name')?.trim();if(!name)return;const id=crypto.randomUUID();saveWorkspace([...folders,{id,name,color:'#F9A8D4'}],customTemplates);setFolderId(id)}
  function saveTemplate(board:BoardFile){const name=prompt('Template name',board.name)?.trim();if(name)saveWorkspace(folders,[...customTemplates,{id:crypto.randomUUID(),board:{...structuredClone(board),name}}])}
  const [projects,setProjects]=useState<Project[]>([])
  const [trashOpen,setTrashOpen]=useState(false)
  const [historyId,setHistoryId]=useState<string|null>(null)
  const [versionId,setVersionId]=useState<string|null>(null)
  const historyProject=projects.find(p=>p.id===historyId)
  const historyVersion=historyProject?.versions?.find(v=>v.id===versionId)
  function archive(p:Project):SavedVersion[]{return [{id:crypto.randomUUID(),at:p.updated,board:structuredClone(p.board),preview:p.preview},...(p.versions??[])].slice(0,20)}
  function restoreVersion(p:Project,v:SavedVersion){if(!confirm('Restore this version? The current saved version will be kept in history.'))return;changeProjects(projectList.current.map(x=>x.id===p.id?{...x,board:structuredClone(v.board),preview:v.preview,updated:Date.now(),versions:archive(x)}:x));setVersionId(null);setHistoryId(null)}
  const [dashboard,setDashboard]=useState(true)
  const [autoSave,setAutoSave]=useState(()=>localStorage.getItem('syncspace-auto-save')==='true')
  const savedSnapshot=useRef('')
  const exitChoice=useRef<((value:'save'|'discard'|'cancel')=>void)|null>(null)
  const [exitOpen,setExitOpen]=useState(false)
  useEffect(()=>{localStorage.setItem('syncspace-auto-save',String(autoSave))},[autoSave])
  function askExit(){return new Promise<'save'|'discard'|'cancel'>(resolve=>{exitChoice.current=resolve;setExitOpen(true)})}
  function resolveExit(value:'save'|'discard'|'cancel'){setExitOpen(false);exitChoice.current?.(value);exitChoice.current=null}
  const exitDialog=exitOpen&&<div style={{position:'fixed',inset:0,zIndex:99999,background:'#0005',display:'grid',placeItems:'center'}}><section role="dialog" aria-modal="true" aria-label="Unsaved changes" style={{background:'white',padding:24,borderRadius:14,color:'#831843',maxWidth:420}}><h3>Unsaved changes</h3><p>Would you like to save your changes before leaving?</p><div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{(['cancel','discard','save'] as const).map((v,i)=><button key={v} style={{padding:'10px 14px',border:'1px solid #fbcfe8',borderRadius:8,background:v==='save'?'#db2777':'white',color:v==='save'?'white':'#831843',cursor:'pointer'}} onClick={()=>resolveExit(v)}>{['Cancel',"Don’t save",'Save & exit'][i]}</button>)}</div></section></div>
  const [templateOpen,setTemplateOpen]=useState(false)
  const [projectId,setProjectId]=useState('')
  const [search,setSearch]=useState('')
  const [sort,setSort]=useState('recent')
  const [cloudView, setCloudView] = useWorkspaceState(false);
    const [favoritesOnly,setFavoritesOnly]=useState(false)
  const [switching,setSwitching]=useState(false)
  const projectList=useRef<Project[]>([])
  function storeProjects(list:Project[]){projectList.current=list;setProjects(list);const job=saveQueue.current.catch(()=>{}).then(async()=>{await projectStore(userId, st=>st.put(list,'project-list'),'readwrite')});saveQueue.current=job;return job}
  const [documentKind,setDocumentKind]=useState(false)
  const [whiteCanvas,setWhiteCanvas]=useState(false)
  const [documentText,setDocumentText]=useState('')
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      if (dashboard || documentKind || editing || target?.isContentEditable || target?.closest('input, textarea, select, [contenteditable=true]')) return
      const ctrl = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (ctrl && k === 'c' && multi.length) { e.preventDefault(); copySelection() }
      else if (ctrl && k === 'v' && copiedShapes.current.length) { e.preventDefault(); pasteSelection() }
      else if (ctrl && k === 'g' && multi.length) { e.preventDefault(); batch(e.shiftKey ? 'ungroup' : 'group') }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && multi.length) { e.preventDefault(); deleteSelection() }
      else if (e.key === 'Escape') { setMulti([]); setLayerId(null); setSelectedImage(null); setSelectedSolid(null); setSelectedText(null) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [dashboard, documentKind, editing, multi, shapes, tool])

  const [boardName,setBoardName]=useState('Untitled Board')
  const [ready,setReady]=useState(false)
  const [storageOK,setStorageOK]=useState(true)
  const [saveStatus,setSaveStatus]=useState('Restoring…')
  const [projectMenu,setProjectMenu]=useState(false)
  const projectInput=useRef<HTMLInputElement>(null)
  const saveQueue=useRef<Promise<void>>(Promise.resolve())
  function snapshot():BoardFile {return {format:'syncspace',version:1,whiteCanvas,...(documentKind?{kind:'document' as const,documentText}:{}),name:boardName.trim()||'Untitled Board',shapes:current.current.map(a=>editing?.id===a.id?editedShape(a,editing.value):a),zoom,offset}}
  async function persist(board:BoardFile){
    if (readOnly) return;

    if(!projectId)return;
    let preview:string|undefined;try{preview=exportLayer.current?.toDataURL({pixelRatio:.25})}catch{}
    const list=projectList.current.map(p=>p.id===projectId?{...p,board,versions:JSON.stringify(p.board)===JSON.stringify(board)?p.versions:archive(p),updated:Date.now(),...(preview?{preview}:{})}:p);
    try{await storeProjects(list);savedSnapshot.current=JSON.stringify(board);setSaveStatus('Saved locally')}catch(e){setSaveStatus('Save failed — export a backup');throw e}
  }
  async function allowExit(){ if(readOnly)return true;const board=snapshot();if(JSON.stringify(board)===savedSnapshot.current)return true;const choice=autoSave?'save':await askExit();if(choice==='cancel')return false;if(choice==='save')await persist(board);return true}
  function applyBoard(b:BoardFile){
    const legacy = b.shapes.find(t=>t.type==='text'&&!t.yearBadge&&t.text==='2027'&&t.align==='center'&&t.bold&&t.width===150&&t.height===60);
    const bg = legacy && b.shapes.find(r=>r.type==='rectangle'&&r.x===legacy.x&&r.y===legacy.y-3&&r.width===150&&r.height===65&&r.filled&&r.fillColor==='#F9A8D4'&&!r.groupId&&!legacy.groupId&&!r.locked&&!legacy.locked&&!r.hidden&&!legacy.hidden);
    if(legacy&&bg&&b.shapes.some(t=>t.type==='text'&&t.text==='Vision Board')) b={...b,shapes:b.shapes.filter(r=>r.id!==bg.id).map(r=>r.id===legacy.id?{...r,y:bg.y,height:bg.height,yearBadge:true,fillColor:bg.fillColor,textColor:r.color,color:bg.color,badgeBorderWidth:bg.size}:r)};
const white=b.whiteCanvas??(templates.some(t=>t.id!=='blank'&&t.id!=='document'&&t.name===b.name));setWhiteCanvas(white);setDocumentKind(b.kind==='document');setDocumentText(b.documentText??'');past.current=[];future.current=[];current.current=b.shapes;updateShapes(b.shapes);setBoardName(b.name);setZoom(Math.max(.1,Math.min(5,b.zoom)));setOffset(b.offset);if(white&&b.zoom===.8)fitTemplate(b.shapes);setMulti([]);setLayerId(null);setSelectedImage(null);setSelectedText(null);setSelectedSolid(null);setEditing(null);setActive(null);draft.current=null;drawing.current=false;setTool('select')}
  useEffect(()=>{let cancelled=false;async function restore(){try{let list=await projectStore(userId, st=>st.get('project-list')) as Project[]|undefined;if(!list){const old=await readBoard(userId);list=old?[{id:crypto.randomUUID(),board:validateBoard(old),updated:Date.now(),favorite:false}]:[];await projectStore(userId, st=>st.put(list,'project-list'),'readwrite')}const organizer=await projectStore(userId, st=>st.get('workspace-organizer')) as {folders:WorkspaceFolder[];templates:CustomTemplate[]}|undefined;if(!cancelled){projectList.current=list;setProjects(list);setFolders(organizer?.folders??[]);setCustomTemplates(organizer?.templates??[])}}catch{if(!cancelled){setStorageOK(false);setSaveStatus('Recovery failed — autosave paused')}}finally{if(!cancelled)setReady(true)}}void restore();return()=>{cancelled=true}},[])
  useEffect(()=>{if(!autoSave||!ready||!storageOK||dashboard||switching||exitOpen)return;const board=snapshot();if(JSON.stringify(board)===savedSnapshot.current)return;const timer=window.setTimeout(()=>void persist(board).catch(()=>{}),500);return()=>window.clearTimeout(timer)},[autoSave,ready,storageOK,dashboard,switching,projectId,shapes,boardName,zoom,offset,editing,documentKind,documentText,whiteCanvas,exitOpen])
    useEffect(() => {
        if (!ready) return

        const params = new URLSearchParams(window.location.search)

        if (params.has('board')) return

        const id = params.get('project')
        if (!id) return

        const project = projectList.current.find(
            p => p.id === id && !p.deletedAt
        )

        if (project) {
            void enterProject(project)
        } else {
            window.history.replaceState(
                null, '', window.location.pathname
            )
        }
    }, [ready])

    useEffect(() => {
        if (!ready) return

        if (isDemo) {
            const url = new URL(window.location.href)
            if (url.searchParams.has('board')) {
                url.searchParams.delete('board')
                window.history.replaceState(null, '', url.href)
            }
            return
        }

        const id = new URLSearchParams(window.location.search).get('board')
        if (!id) return

        let cancelled = false

        async function loadSharedBoard(boardId: string) {
            try {
                const remote = await cloudBoards.get<BoardFile>(boardId)
                const board = validateBoard(remote.content)

                if (cancelled) return

                await hydrateImages(board.shapes)
                if (cancelled) return

                const role = (remote as { role?: unknown }).role

                setBoardRole(
                    role === 'owner' || role === 'editor'
                        ? role
                        : 'viewer'
                )

                const localId = crypto.randomUUID()
                                sharedBoards.current.set(localId, boardId)
                setLiveRoom(boardId)

                applyBoard(board)
                savedSnapshot.current = JSON.stringify(board)
                setProjectId(localId)
                setDashboard(false)
                setProjectMenu(false)
            } catch (e) {
                if (!cancelled) alert('Unable to open shared board: ' + String(e))
            }
        }

        void loadSharedBoard(id)

        return () => { cancelled = true }
    }, [ready])

    useEffect(() => {
        if (dashboard || !liveRoom ||
            sharedBoards.current.get(projectId) !== liveRoom) return

        let cancelled = false
        liveBaseline.current = current.current
        liveConfirmed.current = current.current
        liveRecovering.current = true
        clearLiveAckTimer(); livePending.current.clear(); liveInFlight.current = null

        const connection = connectBoard(
            liveRoom,
            message => {
                if (cancelled || !message ||
                    typeof message !== 'object') return

                const presence = message as {
                    type?: string
                    participants?: {
                        participantId: string
                        name: string
                        color: string
                    }[]
                }

                if (presence.type === 'presence-list') {
                    if (!Array.isArray(presence.participants)) return

                    const active = presence.participants
                    const ids = new Set(active.map(p => p.participantId))

                    setParticipants(active)

                    setRemoteCursors(previous =>
                        previous.filter(cursor =>
                            ids.has(cursor.participantId)
                        )
                    )

                    return
                }

                if (presence.type === 'cursor-move') {
                    const cursor = message as RemoteCursor

                    if (
                        typeof cursor.participantId !== 'string' ||
                        typeof cursor.name !== 'string' ||
                        typeof cursor.color !== 'string' ||
                        !Number.isFinite(cursor.x) ||
                        !Number.isFinite(cursor.y)
                    ) return

                    setRemoteCursors(previous => [
                        ...previous.filter(
                            p => p.participantId !== cursor.participantId
                        ),
                        cursor
                    ])

                    return
                }

                const snapshotMessage = message as {
                    type?: string
                    shapes?: Shape[]
                    revision?: number
                }

                if (snapshotMessage.type === 'board-snapshot') {
                    const remote = snapshotMessage.shapes

                    if (!Array.isArray(remote) ||
                        !remote.every(s => s && typeof s.id === 'string')) {
                        throw new Error('Invalid board snapshot')
                    }

                    const unsent = getLiveDiff(
                        liveBaseline.current,
                        current.current
                    )

                    const processed = (message as {
                        processedIds?: string[]
                    }).processedIds

                    if (
                        !Array.isArray(processed) ||
                        !processed.every(id => typeof id === 'string')
                    ) {
                        liveRecovering.current = true
                        setLiveStatus('error')
                        throw new Error('Invalid recovery confirmation')
                    }

                    clearLiveAckTimer()
                    liveInFlight.current = null

                    for (const id of processed) {
                        livePending.current.delete(id)
                    }

                    liveConfirmed.current = remote

                    const optimistic = getLiveOptimisticState()
                    const updated = applyLivePatch(optimistic, unsent)

                    liveBaseline.current = optimistic
                    liveRecovering.current = false

                    current.current = updated
                    updateShapes(updated)

                    void hydrateImages(updated).then(() => {
                        if (!cancelled) {
                            updateShapes([...current.current])
                        }
                    }).catch(console.error)

                    console.log('[SYNC RECOVERY]', {
                        revision: snapshotMessage.revision,
                        remote: remote.length,
                        merged: updated.length
                    })

                    return
                }

                const ack = message as {
                    type?: string
                    patchId?: string
                }

                if (ack.type === 'shape-ack') {
                    if (ack.patchId) {
                        if (liveInFlight.current !== ack.patchId) return

                        clearLiveAckTimer()
                        const confirmedPatch = livePending.current.get(ack.patchId)

                        if (confirmedPatch) {
                            liveConfirmed.current = applyLivePatch(
                                liveConfirmed.current,
                                confirmedPatch
                            )
                        }

                        livePending.current.delete(ack.patchId)
                        liveInFlight.current = null
                        flushLiveQueue()

                        console.log('[SYNC ACK]', {
                            patchId: ack.patchId,
                            pending: livePending.current.size
                        })
                    }
                    return
                }

                const data = message as {
                    type?: string
                    upserts?: Shape[]
                    deleted?: string[]
                }

                if (data.type !== 'shape-patch' ||
                    !Array.isArray(data.upserts) ||
                    !Array.isArray(data.deleted)) return

                if (!data.upserts.every(s =>
                    s && typeof s.id === 'string')) return

                const unsent = getLiveDiff(
                    liveBaseline.current,
                    current.current
                )

                liveConfirmed.current = applyLivePatch(
                    liveConfirmed.current,
                    {
                        upserts: data.upserts,
                        deleted: data.deleted
                    }
                )

                const optimistic = getLiveOptimisticState()
                const updated = applyLivePatch(optimistic, unsent)

                liveBaseline.current = optimistic
                current.current = updated
                updateShapes(updated)

                void hydrateImages(data.upserts).then(() => {
                    if (!cancelled) {
                        updateShapes([...current.current])
                    }
                }).catch(error => {
                    console.error('Remote image loading failed:', error)
                })
            },
            status => {
                if (!cancelled) {
                    setLiveStatus(status)

                    if (status === 'connected') {
                        flushLiveQueue()
                    } else {
                        liveRecovering.current = true
                        clearLiveAckTimer()
                        liveInFlight.current = null
                    }

                    if (status !== 'connected') {
                        setRemoteCursors([])
                        setParticipants([])
                    }
                }
            },
            () => [...livePending.current.keys()].slice(0, 98)
        )

        liveSocket.current = connection

        return () => {
            cancelled = true
            clearLiveAckTimer(); liveSocket.current = null; liveInFlight.current = null
            connection.close()
        }
    }, [liveRoom, projectId, dashboard])

    useEffect(() => {
        if (readOnly || dashboard || liveStatus !== 'connected' ||
            !liveSocket.current ||
            sharedBoards.current.get(projectId) !== liveRoom) return

        const previous = new Map(
            liveBaseline.current.map(s => [s.id, s])
        )

        const next = current.current
        const ids = new Set(next.map(s => s.id))

        const upserts = next.filter(s =>
            JSON.stringify(previous.get(s.id)) !== JSON.stringify(s)
        )

        const deleted = [...previous.keys()].filter(
            id => !ids.has(id)
        )

        console.log('[SYNC DIFF]', {
            previous: previous.size,
            current: next.length,
            upserts: upserts.length,
            deleted: deleted.length
        })

        if (!upserts.length && !deleted.length) return

        try {
            const MAX_OPERATIONS = 200
            const MAX_BYTES = 4194304
            const encoder = new TextEncoder()

            function newPatch() {
                return {
                    type: 'shape-patch' as const,
                    patchId: crypto.randomUUID(),
                    upserts: [] as Shape[],
                    deleted: [] as string[]
                }
            }

            const batches: ReturnType<typeof newPatch>[] = []
            let patch = newPatch()

            function flush() {
                if (!patch.upserts.length && !patch.deleted.length) return
                batches.push(patch)
                patch = newPatch()
            }

            for (const shape of upserts) {
                if (encoder.encode(JSON.stringify(shape)).length > 1500000) {
                    throw new Error('Shape exceeds server size limit')
                }

                patch.upserts.push(shape)

                if (
                    patch.upserts.length + patch.deleted.length > MAX_OPERATIONS ||
                    encoder.encode(JSON.stringify(patch)).length > MAX_BYTES
                ) {
                    patch.upserts.pop()
                    flush()
                    patch.upserts.push(shape)
                }
            }

            for (const id of deleted) {
                patch.deleted.push(id)

                if (
                    patch.upserts.length + patch.deleted.length > MAX_OPERATIONS ||
                    encoder.encode(JSON.stringify(patch)).length > MAX_BYTES
                ) {
                    patch.deleted.pop()
                    flush()
                    patch.deleted.push(id)
                }
            }

            flush()

            for (const batch of batches) {
                if (encoder.encode(JSON.stringify(batch)).length > MAX_BYTES) {
                    throw new Error('Patch exceeds server size limit')
                }
            }

            const sent = new Map(
                liveBaseline.current.map(shape => [shape.id, shape])
            )

            for (const batch of batches) {
                livePending.current.set(batch.patchId, batch)
                // Batch queued; transmission starts after enqueueing.

                for (const id of batch.deleted) sent.delete(id)
                for (const shape of batch.upserts) sent.set(shape.id, shape)

                liveBaseline.current = [...sent.values()]
            }

            liveBaseline.current = next

            flushLiveQueue()

            console.log('[SYNC] Batches queued:', batches.length)
        } catch (error) {
            console.error('Collaboration error:', error)
        }
    }, [shapes, liveStatus, liveRoom, projectId, dashboard, readOnly])

  async function enterProject(p:Project){if(switching)return;setSwitching(true);try{await hydrateImages(p.board.shapes);applyBoard(p.board);savedSnapshot.current=JSON.stringify(p.board);setProjectId(p.id);setDashboard(false);setProjectMenu(false);setLiveRoom('');setBoardRole('owner');window.history.replaceState(null,'','?project='+encodeURIComponent(p.id))}catch(e){alert(String(e))}finally{setSwitching(false)}}
  async function createProject(board=blankBoard()){if(!storageOK)return;const p:Project={id:crypto.randomUUID(),board,updated:Date.now(),favorite:false,folderId:folderId||undefined};try{if(!dashboard&&!(await allowExit()))return;await storeProjects([...projectList.current,p]);await enterProject(p)}catch(e){alert(String(e))}}
  async function goDashboard(){try{if(!(await allowExit()))return;window.history.replaceState(null, '', window.location.pathname);setLiveRoom('');setBoardRole('owner');setDashboard(true);setProjectMenu(false);setExportOpen(false)}catch(e){alert('Unable to save: '+String(e))}}
  function changeProjects(list:Project[]){void storeProjects(list).catch(e=>alert(String(e)))}
  function downloadProject(){const b=snapshot();const url=URL.createObjectURL(new Blob([JSON.stringify(b)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=(b.name.replace(/[^a-zA-Z0-9 _-]/g,'_')||'board')+'.syncspace';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setProjectMenu(false)}
  async function openProject(file:File){try{const b=validateBoard(JSON.parse(await file.text()));await createProject(b)}catch(e){alert(String(e))}}
  function newProject(){void createProject()}
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(ready&&!dashboard)void persist(snapshot()).catch(()=>{})}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[ready,dashboard,projectId,shapes,boardName,zoom,offset,editing,documentKind,documentText,whiteCanvas])

  const exportLayer=useRef<Konva.Layer>(null)
  const [exportOpen,setExportOpen]=useState(false)
  const [exportFormat,setExportFormat]=useState('PNG')
  const [exportArea,setExportArea]=useState('all')
  const [exportScale,setExportScale]=useState('auto')
  const [exportTransparent,setExportTransparent]=useState(true)
  const [exportError,setExportError]=useState('')
  const [exportBusy,setExportBusy]=useState(false)
  function exportNodes(){const ids=new Set([...multi,...[layerId,selectedImage,selectedSolid,selectedText].filter(Boolean)]);return (exportLayer.current?.getChildren()??[]).filter(n=>(exportArea!=='selection'||ids.has(n.id())))}
  function exportBounds(){if(exportArea==='viewport')return {x:-offset.x/zoom,y:-offset.y/zoom,width:viewport.w/zoom,height:viewport.h/zoom};const rs=exportNodes().map(n=>n.getClientRect({relativeTo:exportLayer.current!})).filter(r=>r.width>0&&r.height>0);if(!rs.length)return null;const x=Math.floor(Math.min(...rs.map(r=>r.x)))-12,y=Math.floor(Math.min(...rs.map(r=>r.y)))-12;return {x,y,width:Math.ceil(Math.max(...rs.map(r=>r.x+r.width)))-x+12,height:Math.ceil(Math.max(...rs.map(r=>r.y+r.height)))-y+12}}
  const eb=exportOpen?exportBounds():null
  const maxRatio=eb?Math.min(8192/eb.width,8192/eb.height,Math.sqrt(24000000/(eb.width*eb.height))):1
  const er=Math.min(exportScale==='auto'?3:Number(exportScale),maxRatio)
  function saveExport(blob:Blob,ext:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(boardName.replace(/[^a-zA-Z0-9 _-]/g,'_')||'board')+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
  function vectorSVG(nodes: Konva.Node[], area: {x:number;y:number;width:number;height:number}) {
    const esc=(v:unknown)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
    const attr=(k:string,v:unknown)=>` ${k}="${esc(v)}"`;
    function serialize(n:Konva.Node, owner?:Shape, root=false):string {
      if(!root&&!n.visible())return '';
      owner=shapes.find(s=>s.id===n.id())??owner;
      const a=n.getAttrs(), kind=n.getClassName();
      const transform=`matrix(${n.getTransform().getMatrix().join(' ')})`;
      const wrap=(body:string)=>`<g${attr('transform',transform)}${attr('opacity',n.opacity())}>${body}</g>`;
      const paint=attr('fill',a.fill??'none')+attr('stroke',a.stroke??'none')+attr('stroke-width',a.strokeWidth??0)+attr('stroke-linecap',a.lineCap??'butt')+attr('stroke-linejoin',a.lineJoin??'miter')+(a.strokeScaleEnabled===false?' vector-effect="non-scaling-stroke"':'');
      if(n instanceof Konva.Container)return wrap(n.getChildren().map(c=>serialize(c,owner)).join(''));
      if(kind==='Rect')return wrap(`<rect${attr('width',a.width)}${attr('height',a.height)}${attr('rx',typeof a.cornerRadius==='number'?a.cornerRadius:0)}${paint}/>`);
      if(kind==='Path')return wrap(`<path${attr('d',a.data)}${paint}/>`);
      if(kind==='Circle'||kind==='Ellipse')return wrap(`<ellipse${attr('rx',a.radiusX??a.radius)}${attr('ry',a.radiusY??a.radius)}${paint}/>`);
      if(n instanceof Konva.Line){
        const p=n.points();let d=`M ${p[0]} ${p[1]}`;
        const t=n.tension()?n.getTensionPoints():[];
        if(t.length>=4&&!n.closed()) {d+=` Q ${t.slice(0,4).join(' ')}`;for(let i=4;i<t.length-2;i+=6)d+=` C ${t.slice(i,i+6).join(' ')}`;d+=` Q ${t.slice(-2).join(' ')} ${p.slice(-2).join(' ')}`;}
        else for(let i=2;i<p.length;i+=2)d+=` L ${p[i]} ${p[i+1]}`;
        if(n.closed())d+=' Z';
        let arrows='';if(n instanceof Konva.Arrow){const tip=(x:number,y:number,px:number,py:number)=>{const r=Math.atan2(y-py,x-px),l=n.pointerLength(),w=n.pointerWidth()/2;return `<polygon points="${x},${y} ${x-l*Math.cos(r)+w*Math.sin(r)},${y-l*Math.sin(r)-w*Math.cos(r)} ${x-l*Math.cos(r)-w*Math.sin(r)},${y-l*Math.sin(r)+w*Math.cos(r)}"${attr('fill',a.fill??a.stroke)}/>`};if(n.pointerAtEnding())arrows+=tip(p[p.length-2],p[p.length-1],p[p.length-4],p[p.length-3]);if(n.pointerAtBeginning())arrows+=tip(p[0],p[1],p[2],p[3]);}
        return wrap(`<path${attr('d',d)}${paint}${n.closed()?'':' style="fill:none"'}/>`+arrows);
      }
      if(n instanceof Konva.Text){const fs=n.fontSize(),pad=n.padding(),lh=fs*n.lineHeight();const lines=(n as unknown as {textArr?:{text:string;width:number}[]}).textArr??n.text().split('\n').map(text=>({text,width:0}));const align=n.align(),x=align==='center'?n.width()/2:align==='right'?n.width()-pad:pad;const y=pad+(n.verticalAlign()==='middle'?(n.height()-2*pad-lines.length*lh)/2:n.verticalAlign()==='bottom'?n.height()-2*pad-lines.length*lh:0)+lh/2;return wrap(`<text${attr('font-family',n.fontFamily())}${attr('font-size',fs)}${attr('font-weight',n.fontStyle().includes('bold')?'bold':'normal')}${attr('font-style',n.fontStyle().includes('italic')?'italic':'normal')}${attr('text-decoration',n.textDecoration())}${attr('fill',n.fill())}${attr('text-anchor',align==='center'?'middle':align==='right'?'end':'start')} dominant-baseline="central" xml:space="preserve">${lines.map((l,i)=>`<tspan${attr('x',x)}${attr('y',y+i*lh)}>${esc(l.text)}</tspan>`).join('')}</text>`);}
      if(owner&&(owner.type==='spray'||owner.type==='crayon'))return wrap(owner.particles.map(p=>`<circle${attr('cx',p.x)}${attr('cy',p.y)}${attr('r',p.radius)}${attr('fill',owner!.color)}${attr('opacity',p.opacity)}/>`).join(''));
      // Raster content is embedded individually, never flattening the entire board.
      if(owner?.type==='image'||(owner&&isSolid(owner.type))){const clone=n.clone({x:0,y:0,rotation:0,scaleX:1,scaleY:1,opacity:1});try{const w=Math.max(1,n.width()),h=Math.max(1,n.height());const data=clone.toDataURL({x:0,y:0,width:w,height:h,pixelRatio:2});return wrap(`<image${attr('width',w)}${attr('height',h)}${attr('href',data)}/>`);}finally{clone.destroy();}}
      return '';
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${area.width}" height="${area.height}" viewBox="${area.x} ${area.y} ${area.width} ${area.height}">${exportTransparent?'':`<rect x="${area.x}" y="${area.y}" width="${area.width}" height="${area.height}" fill="white"/>`}${nodes.map(n=>serialize(n,undefined,true)).join('')}</svg>`;
  }
  async function runExport(){setExportBusy(true);setExportError('');let stage:Konva.Stage|undefined;try{
    if(exportFormat!=='JSON' && shapes.some(s=>!s.hidden&&isSolid(s.type))) await loadSolids();
    const nodes=exportNodes();if(exportFormat==='JSON'){const ids=new Set(nodes.map(n=>n.id()));const b=snapshot();if(exportArea==='viewport')throw new Error('JSON supports all objects or selection only.');if(exportArea==='selection')b.shapes=b.shapes.filter(a=>ids.has(a.id));saveExport(new Blob([JSON.stringify(b,null,2)],{type:'application/json'}),'json');return}
    if(!eb||!nodes.length)throw new Error('No objects to export.');if(exportFormat==='SVG'){saveExport(new Blob([vectorSVG(nodes,eb)],{type:'image/svg+xml'}),'svg');return;}if(!Number.isFinite(er)||er<=0)throw new Error('Invalid export dimensions.');
    const host=document.createElement('div');stage=new Konva.Stage({container:host,width:Math.max(1,Math.ceil(eb.width*er)),height:Math.max(1,Math.ceil(eb.height*er))});const layer=new Konva.Layer();stage.add(layer);
    if(!exportTransparent||exportFormat==='JPEG')layer.add(new Konva.Rect({width:stage.width(),height:stage.height(),fill:'white'}));
    const group=new Konva.Group({x:-eb.x*er,y:-eb.y*er,scaleX:er,scaleY:er});layer.add(group);nodes.forEach(n=>group.add(n.clone({draggable:false,listening:false,visible:true})));layer.draw();
    const canvas=stage.toCanvas({pixelRatio:1});{const jpeg=exportFormat==='JPEG';const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Export failed')),jpeg?'image/jpeg':'image/png',.95));saveExport(blob,jpeg?'jpg':'png')}
  }catch(e){setExportError(e instanceof Error?e.message:'Export failed')}finally{stage?.destroy();setExportBusy(false)}}
  const needsSolids = !dashboard && !documentKind && (isSolid(tool) || shapes.some(s => !s.hidden && isSolid(s.type)))
  const [solidRevision, setSolidRevision] = useState(0)
  useEffect(() => {
    if (!needsSolids) { solidModule?.disposeSolidRenderer(); return }
    let cancelled = false
    void loadSolids().then(() => {
      if (!cancelled) setSolidRevision(v => v + 1)
    }).catch(error => { if (!cancelled) { console.error(error); alert('Unable to load 3D objects. Reopen the board to retry.') } })
    return () => { cancelled = true }
  }, [needsSolids])
  useEffect(() => { exportLayer.current?.batchDraw() }, [solidRevision])
  const navigatorBounds = useMemo(()=>navigationBounds(shapes),[shapes,dragPosition])
  const navigatorSamples=useMemo(()=>shapes.filter(a=>!a.hidden&&a.type!=='connector').filter((_,i)=>i%Math.max(1,Math.ceil(shapes.length/300))===0).map(a=>({a,q:navigationBounds([a])})),[shapes,dragPosition]);
  const completed = useMemo(() => shapes.map(shape => renderShape(shape)), [shapes, tool, editing?.id, source, route, both, connectorLabel, dragPosition, multi, hand, space, whiteCanvas, solidRevision])

  // Keep the full scene mounted for export and editing; skip offscreen drawing/hit testing.
  const sceneBounds=useRef<{node:Konva.Node;rect:{x:number;y:number;width:number;height:number}}[]>([])
  useLayoutEffect(()=>{
    const layer=exportLayer.current;
    sceneBounds.current=layer&&shapes.length>200?layer.getChildren().map(node=>({node,rect:node.getClientRect({relativeTo:layer})})):[];
  },[completed,dashboard,documentKind]);
  useLayoutEffect(()=>{
    const layer=exportLayer.current;if(!layer)return;
    const pad=160/zoom,left=-offset.x/zoom-pad,top=-offset.y/zoom-pad,right=(viewport.w-offset.x)/zoom+pad,bottom=(viewport.h-offset.y)/zoom+pad;
    let changed=false;
    if(shapes.length<=200||exportOpen){for(const node of layer.getChildren()){if(!node.visible()){node.visible(true);changed=true}}}
    else for(const {node,rect:r} of sceneBounds.current){
      const keep=node.isDragging()||multiSet.has(node.id())||node.id()===layerId||node.id()===selectedImage||node.id()===selectedText||node.id()===selectedSolid;
      const visible=keep||!Number.isFinite(r.x+r.y+r.width+r.height)|| (r.x+r.width>=left&&r.x<=right&&r.y+r.height>=top&&r.y<=bottom);
      if(node.visible()!==visible){node.visible(visible);changed=true}
    }
    if(changed)layer.batchDraw();
  },[completed,dashboard,documentKind,offset,zoom,viewport,exportOpen,shapes.length,multiSet,layerId,selectedImage,selectedText,selectedSolid]);

  // Adaptive display resolution for dense, zoomed-out boards. Export uses its own canvas.
  const denseOverview = shapes.length > 1000 && zoom < 0.4 && !exportOpen;
  useLayoutEffect(() => {
    const layer = exportLayer.current;
    if (!layer) return;
    const canvas = layer.getCanvas();
    const ratio = denseOverview ? 1 : Konva.pixelRatio;
    if (canvas.getPixelRatio() !== ratio) {
      canvas.setPixelRatio(ratio);
      layer.batchDraw();
    }
  }, [denseOverview, dashboard, documentKind]);
  // Avoid subpixel dot grids at overview zoom levels; retain alignment to world coordinates.
  const gridStep = 22 * zoom * Math.pow(2, Math.max(0, Math.ceil(Math.log2(10 / (22 * zoom)))));

  if(dashboard)return <div className="project-dashboard"><header>
    <h2>SyncSpace</h2>
    <div className="ss-dashboard-account-actions">
        {themeToggle}
        <DashboardAccount />
    </div>
</header>
<aside className="ss-workspace-sidebar">
    <div className="ss-sidebar-brand">SyncSpace</div>
    <span className="ss-sidebar-label">WORKSPACE</span>

    <button className={!cloudView && !favoritesOnly ? 'ss-nav-active' : ''} onClick={()=>{setCloudView(false);setFavoritesOnly(false);setSearch('')}}>
        <NavGrid size={19} strokeWidth={1.8} aria-hidden='true'/> All projects
    </button>

    <button onClick={()=>{setCloudView(false);setFavoritesOnly(false);setSort('recent')}}>
        <NavClock size={19} strokeWidth={1.8} aria-hidden='true'/> Recent
    </button>

    <button className={!cloudView && favoritesOnly ? 'ss-nav-active' : ''} onClick={()=>{setCloudView(false);setFavoritesOnly(true)}}>
        <NavStar size={19} strokeWidth={1.8} aria-hidden='true'/> Favorites
    </button>

    <button className={cloudView ? "ss-nav-active" : ""} onClick={()=>{if(isDemo){alert("Cloud projects are available in the full version of SyncSpace.");return}setCloudView(true)}}>
        <NavCloud size={19} strokeWidth={1.8} aria-hidden='true'/> Cloud projects
    </button>

    <span className="ss-sidebar-label">LIBRARY</span>

    <button onClick={()=>{setCloudView(false);requestAnimationFrame(()=>document.querySelector('.workspace-folders')?.scrollIntoView({block:'start'}))}}>
        <NavFolder size={19} strokeWidth={1.8} aria-hidden='true'/> Folders
    </button>

    <button onClick={()=>setTemplateOpen(true)}>
        <NavTemplate size={19} strokeWidth={1.8} aria-hidden='true'/> Templates
    </button>

    <button onClick={()=>setTrashOpen(true)}>
        <NavTrash size={19} strokeWidth={1.8} aria-hidden='true'/> Trash
    </button>

    <div className="ss-sidebar-bottom">
        <button className="ss-sidebar-create" disabled={!ready||!storageOK||switching} onClick={()=>setTemplateOpen(true)}>
            + New board
        </button>
        <small>Your creative workspace</small>
    </div>
</aside>
<main><div className="dashboard-heading"><div><h1>{cloudView ? "Cloud projects" : "My workspace"}</h1><p>Create, organize and collaborate.</p></div><div className="dashboard-heading-actions"><button onClick={()=>setTrashOpen(true)}>Trash ({projects.filter(p=>p.deletedAt).length})</button><button onClick={()=>projectInput.current?.click()}>Import</button><button disabled={!ready||!storageOK||switching} className="dashboard-primary" onClick={()=>setTemplateOpen(true)}>+ New board</button></div></div><div className="dashboard-controls"><input aria-label="Search boards" placeholder="Search boards..." value={search} onChange={e=>setSearch(e.target.value)}/><select value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Recently edited</option><option value="name">A–Z</option></select><button onClick={()=>setFavoritesOnly(v=>!v)}>{favoritesOnly?'★ Favorites':'☆ Favorites'}</button><input ref={projectInput} type="file" hidden accept=".syncspace,.json" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void openProject(f)}}/></div>{!storageOK&&<p role="alert">{saveStatus}</p>}{cloudView ? <CloudProjects search={search}/> : <><h2>Local projects</h2><section className="workspace-folders">
  <div className="workspace-folder-controls">
    <button className="workspace-new-folder" onClick={addFolder} disabled={!ready||!storageOK}>New folder</button>
    <button className="workspace-all" aria-pressed={!folderId} onClick={()=>setFolderId('')}>All Projects</button>
    <div className="workspace-folder-select">
      
      <select aria-label="Choose a folder" value={folderId} onChange={e=>setFolderId(e.target.value)}><option value="">Choose a folder</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>
      <ChevronDown size={15} className="workspace-chevron"/>
    </div>
    <button className="workspace-icon" title="Rename folder" aria-label="Rename folder" disabled={!folderId||!storageOK} onClick={()=>{const f=folders.find(a=>a.id===folderId);if(!f)return;const name=prompt('Folder name',f.name)?.trim();if(name)saveWorkspace(folders.map(a=>a.id===f.id?{...a,name}:a),customTemplates)}}>Rename</button>
    <button className="workspace-icon workspace-delete" title="Delete folder" aria-label="Delete folder" disabled={!folderId||!storageOK} onClick={()=>{if(folderId&&confirm('Delete folder? Boards will be kept.')){changeProjects(projectList.current.map(p=>p.folderId===folderId?{...p,folderId:undefined}:p));saveWorkspace(folders.filter(a=>a.id!==folderId),customTemplates);setFolderId('')}}}>Delete</button>
    {folderId&&<label className="workspace-color" title="Change folder color" style={{background:folders.find(f=>f.id===folderId)?.color||'#F9A8D4'}}><input type="color" aria-label="Folder color" value={folders.find(f=>f.id===folderId)?.color||'#F9A8D4'} onChange={e=>saveWorkspace(folders.map(f=>f.id===folderId?{...f,color:e.target.value}:f),customTemplates)}/></label>}
  </div>
</section><div className="dashboard-grid">{projects.filter(p=>!p.deletedAt&&(!folderId||p.folderId===folderId)&&(!favoritesOnly||p.favorite)&&p.board.name.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==='name'?a.board.name.localeCompare(b.board.name):b.updated-a.updated).map(p=><article key={p.id}><button className="board-preview" disabled={switching} onClick={()=>void enterProject(p)}>{p.preview?<img src={p.preview} alt="Board preview"/>:<span className="empty-preview">{p.board.shapes.length ? "Board preview" : p.board.kind==='document' ? "Document" : "Empty board"}</span>}</button><div className="board-info"><button className="board-title" onClick={()=>void enterProject(p)}>{p.board.name}</button><button aria-label="Favorite" onClick={()=>changeProjects(projectList.current.map(x=>x.id===p.id?{...x,favorite:!x.favorite}:x))}>{p.favorite?'★':'☆'}</button></div><small>{new Date(p.updated).toLocaleDateString('pt-PT')} · {p.board.kind==='document'?'Document':`${p.board.shapes.length} objects`}</small><div className="board-folder-row"><select aria-label="Move board to folder" value={p.folderId??''} onChange={e=>changeProjects(projectList.current.map(a=>a.id===p.id?{...a,folderId:e.target.value||undefined}:a))}><option value="">No folder</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></div><details className="board-menu"><summary aria-label="Board actions">More actions</summary><div className="board-actions"><button onClick={()=>saveTemplate(p.board)}>Save as template</button><button onClick={()=>{setHistoryId(p.id);setVersionId(null)}}>Version history</button><button onClick={()=>{const name=prompt('Board name',p.board.name)?.trim();if(name)changeProjects(projectList.current.map(x=>x.id===p.id?{...x,board:{...x.board,name}}:x))}}>Rename</button><button onClick={()=>changeProjects([...projectList.current,{...p,id:crypto.randomUUID(),versions:[],board:{...p.board,name:p.board.name+' copy'},updated:Date.now()}])}>Duplicate</button><button onClick={()=>{if(confirm('Move this board to Trash?'))changeProjects(projectList.current.map(x=>x.id===p.id?{...x,deletedAt:Date.now()}:x))}}>Delete</button></div></details></article>)}<button className="new-board-card" disabled={!ready||!storageOK||switching} onClick={()=>setTemplateOpen(true)}>＋<br/>Create new board</button></div></>}{trashOpen&&<div className="template-overlay"><section className="template-dialog" role="dialog" aria-modal="true" aria-label="Trash"><header><h2>Trash</h2><button onClick={()=>setTrashOpen(false)}>Close</button></header>{!projects.some(p=>p.deletedAt)&&<p>Trash is empty.</p>}{projects.filter(p=>p.deletedAt).map(p=><article key={p.id} style={{padding:12,borderBottom:'1px solid #fbcfe8',display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}><strong style={{flex:1}}>{p.board.name}</strong><small>{new Date(p.deletedAt!).toLocaleString()}</small><button onClick={()=>changeProjects(projectList.current.map(x=>x.id===p.id?{...x,deletedAt:undefined}:x))}>Restore</button><button onClick={()=>{if(confirm('Permanently delete this project and its history?'))changeProjects(projectList.current.filter(x=>x.id!==p.id))}}>Delete permanently</button></article>)}</section></div>}{historyProject&&<div className="template-overlay"><section className="template-dialog" role="dialog" aria-modal="true" aria-label="Version history"><header><div><h2>Version history</h2><p>{historyProject.board.name}</p></div><button onClick={()=>{setHistoryId(null);setVersionId(null)}}>Close</button></header><p>Current version · {new Date(historyProject.updated).toLocaleString()}</p>{!historyProject.versions?.length&&<p>No previous saved versions yet.</p>}{historyProject.versions?.map(v=><div key={v.id} style={{display:'flex',alignItems:'center',gap:10,padding:10,borderBottom:'1px solid #fbcfe8'}}><span style={{flex:1}}>{new Date(v.at).toLocaleString()} · {v.board.name}</span><button onClick={()=>setVersionId(v.id)}>Preview</button><button onClick={()=>restoreVersion(historyProject,v)}>Restore</button></div>)}{historyVersion&&<div style={{padding:16,background:'#fdf2f8',borderRadius:12,marginTop:12}}><h3>{historyVersion.board.name}</h3>{historyVersion.preview?<img src={historyVersion.preview} alt="Saved board preview" style={{maxWidth:'100%',maxHeight:320,objectFit:'contain'}}/>:historyVersion.board.kind==='document'?<pre style={{whiteSpace:'pre-wrap',maxHeight:260,overflow:'auto'}}>{documentPreview(historyVersion.board.documentText??'')}</pre>:<p>{historyVersion.board.shapes.length} objects · No saved thumbnail</p>}<button onClick={()=>restoreVersion(historyProject,historyVersion)}>Restore this version</button></div>}</section></div>}{templateOpen&&<div className="template-overlay" onClick={()=>setTemplateOpen(false)}><section className="template-dialog" role="dialog" aria-modal="true" aria-label="Choose a template" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape')setTemplateOpen(false)}}><header><div><h2>Start something new</h2><p>Choose a template or start from scratch.</p></div><button autoFocus aria-label="Close templates" onClick={()=>setTemplateOpen(false)}><X size={20}/></button></header><div className="template-grid">{templates.map(t=><button key={t.id} disabled={switching} onClick={()=>{setTemplateOpen(false);void createProject(templateBoard(t.id))}}><span className={'template-preview template-'+t.id}><t.icon size={32} strokeWidth={1.8}/></span><strong>{t.name}</strong><small>{t.description}</small></button>)}</div><h3>My Templates</h3>{!customTemplates.length&&<p>No custom templates yet. Save a board as a template from your workspace.</p>}<div className="template-grid">{customTemplates.map(t=><div key={t.id} style={{background:'white',border:'1px solid #FBCFE8',borderRadius:12,padding:12}}><button disabled={switching} onClick={()=>{setTemplateOpen(false);void createProject(structuredClone(t.board))}}><span className="template-preview"><LayoutGrid size={32}/></span><strong>{t.board.name}</strong><small>Use template</small></button><div style={{display:'flex',flexWrap:'wrap',gap:4}}><button onClick={()=>{const name=prompt('Template name',t.board.name)?.trim();if(name)saveWorkspace(folders,customTemplates.map(a=>a.id===t.id?{...a,board:{...a.board,name}}:a))}}>Rename</button><button onClick={()=>saveWorkspace(folders,[...customTemplates,{id:crypto.randomUUID(),board:{...structuredClone(t.board),name:t.board.name+' copy'}}])}>Duplicate</button><button onClick={()=>{if(confirm('Delete this template?'))saveWorkspace(folders,customTemplates.filter(a=>a.id!==t.id))}}>Delete</button></div></div>)}</div></section></div>}</main></div>
  if(documentKind)return <><Suspense fallback={<div role="status" style={{padding:24}}>Loading document…</div>}><DocumentEditor readOnly={readOnly} themeToggle={themeToggle} name={boardName} text={documentText} onName={value=>{if(!readOnly)setBoardName(value)}} onText={value=>{if(!readOnly)setDocumentText(value)}} onBack={()=>void goDashboard()} onDownload={downloadProject} autoSave={autoSave} onAutoSave={setAutoSave} onSave={()=>void persist(snapshot()).catch(()=>{})}/></Suspense>{exitDialog}</>
  return (
    <div className="workspace">
      <header className="topbar">
    {readOnly && <span className="ss-view-only">View only</span>}
        {exitDialog}<h2 style={{cursor:"pointer"}} onClick={()=>void goDashboard()} title="Back to dashboard">SyncSpace</h2>
        <div style={{display:'flex',alignItems:'center',gap:12}}><div className="ss-file-wrap"><button className="ss-file-trigger" disabled={!ready} aria-expanded={projectMenu} onClick={()=>setProjectMenu(v=>!v)}>File <ChevronDown size={13}/></button>{projectMenu&&<><div className="ss-file-dismiss" onClick={()=>setProjectMenu(false)}/><div className="ss-file-menu"><button onClick={newProject}><FilePlus size={16}/>New project</button><button onClick={()=>projectInput.current?.click()}><FolderOpen size={16}/>Open project...</button><hr/><button onClick={()=>{void persist(snapshot()).then(()=>setStorageOK(true)).catch(()=>{});setProjectMenu(false)}}><Save size={16}/>Save project <span className="ss-shortcut">Ctrl+S</span></button><button role="switch" aria-checked={autoSave} onClick={()=>setAutoSave(!autoSave)}><RefreshCw size={16}/>Auto Save <span className={'ss-switch'+(autoSave?' on':'')}><span/></span></button><hr/><button onClick={downloadProject}><Download size={16}/>Download .syncspace</button></div></>}</div><input ref={projectInput} type="file" accept=".syncspace,.json" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void openProject(f)}}/><div><input aria-label="Project name" disabled={!ready} value={boardName} onChange={e=>setBoardName(e.target.value)} style={{border:0,background:'transparent',fontWeight:600,fontSize:14,color:'#374151',width:180}}/><div style={{fontSize:11,color:saveStatus.includes('failed')?'#dc2626':'#64748b'}} role="status">{saveStatus.includes('failed')?saveStatus:''}</div></div></div>
        <div style={{display:'flex',gap:12,alignItems:'center'}}>{themeToggle}<button className="dashboard-return" title="Back to dashboard" onClick={()=>void goDashboard()}><LayoutDashboard size={18}/><span>Dashboard</span></button><button title="Layers" onClick={()=>setLayersOpen(v=>!v)} style={{...layerButton,color:'#db2777',background:layersOpen?'#fce7f3':'transparent',borderRadius:8,padding:10}}><Layers size={22}/></button><button className="share" style={{background:'white',color:'#db2777',border:'1px solid #db2777'}} onClick={()=>{setExportError('');setExportOpen(true)}}>Export</button>{liveRoom && liveStatus === 'connected' && (
    <LivePresence participants={participants}/>
)}
<button className="share" onClick={()=>{if(isDemo){alert("Real-time collaboration is available in the full version of SyncSpace.");return}setShareOpen(true)}}>Share</button>{shareOpen && <ShareDialog onClose={()=>setShareOpen(false)} onShare={shareCurrentBoard}/>} </div>
      </header>

      {exportOpen&&<div style={{position:'fixed',inset:0,zIndex:200,background:'#0005',display:'grid',placeItems:'center'}} onClick={()=>!exportBusy&&setExportOpen(false)}><section role="dialog" aria-modal="true" aria-label="Export board" onClick={e=>e.stopPropagation()} style={{width:360,maxWidth:'95vw',background:'white',padding:24,borderRadius:16,boxShadow:'0 16px 60px #0003',display:'grid',gap:12,color:'#334155'}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><strong style={{fontSize:19,color:'#db2777'}}>Export board</strong><button style={layerButton} disabled={exportBusy} onClick={()=>setExportOpen(false)}><X size={20}/></button></div><label>Format</label><select value={exportFormat} onChange={e=>{setExportFormat(e.target.value);if(e.target.value==='JSON'&&exportArea==='viewport')setExportArea('all')}}>{['PNG','JPEG','SVG','JSON'].map(f=><option key={f}>{f}</option>)}</select><label>Export area</label><select value={exportArea} onChange={e=>setExportArea(e.target.value)}><option value="all">All objects</option><option value="selection">Selected objects</option>{exportFormat!=='JSON'&&<option value="viewport">Current viewport</option>}</select>{exportFormat!=='JSON'&&<><label>Resolution</label><select value={exportScale} onChange={e=>setExportScale(e.target.value)}><option value="auto">Auto (recommended)</option>{[1,2,3,4].map(n=><option key={n} value={n}>{n}×</option>)}</select>{exportFormat!=='JPEG'&&<label><input type="checkbox" checked={exportTransparent} onChange={e=>setExportTransparent(e.target.checked)}/> Transparent background</label>}<small>{eb?`${Math.ceil(eb.width*er)} × ${Math.ceil(eb.height*er)} px`:'No objects in selection'}{er<(exportScale==='auto'?3:Number(exportScale))?' · limited for memory safety':''}</small>{exportFormat==='SVG'&&<small>Editable vector shapes and text. Photos and 3D objects remain raster. Resolution does not affect SVG vectors.</small>}</>}{exportError&&<small role="alert" style={{color:'#dc2626'}}>{exportError}</small>}<button className="share" disabled={exportBusy||(!eb&&exportFormat!=='JSON')} onClick={()=>void runExport()}>{exportBusy?'Exporting…':`Export ${exportFormat}`}</button></section></div>}
      <main inert={!ready} className="canvas" style={{...(whiteCanvas?{backgroundColor:'#FFFFFF',backgroundImage:'none'}:{}),backgroundPosition:`${offset.x}px ${offset.y}px`,backgroundSize:`${gridStep}px ${gridStep}px`,cursor:hand||space?"grab":undefined}} ref={canvasRef} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}} onDrop={e=>{e.preventDefault();const r=canvasRef.current?.getBoundingClientRect();const f=Array.from(e.dataTransfer.files as FileList).find(f=>f.type.startsWith('image/'));if(f&&r)importImage(f,{x:(e.clientX-r.left-offset.x)/zoom,y:(e.clientY-r.top-offset.y)/zoom})}}>
        {!readOnly && layersOpen && <aside style={{position:'absolute',top:20,left:80,width:265,maxHeight:'calc(100% - 40px)',overflow:'auto',zIndex:30,background:'white',border:'1px solid #e5e7eb',borderRadius:14,padding:12,boxShadow:'0 8px 24px #0001'}}>
          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:12,color:'#db2777'}}><Layers size={20}/><strong>Layers</strong><span style={{marginLeft:'auto',fontSize:12,color:'#64748b'}}>{shapes.length} objects</span><button style={layerButton} onClick={()=>setLayersOpen(false)} title="Close"><X size={17}/></button></div>
          <input value={layerSearch} onChange={e=>setLayerSearch(e.target.value)} placeholder="Search layers..." style={{width:'100%',padding:9,border:'1px solid #e5e7eb',borderRadius:8,marginBottom:10}}/>
          {Array.from(new Set(shapes.map(s=>s.groupId).filter((g):g is string=>Boolean(g)))).map((g,i)=><div key={g} style={{display:'flex',gap:6,alignItems:'center',padding:6,background:'#fdf2f8',borderRadius:6,marginBottom:4}}><button style={layerButton} onClick={()=>setCollapsed(p=>p.includes(g)?p.filter(a=>a!==g):[...p,g])}>{collapsed.includes(g)?'▸':'▾'}</button><button style={{...layerButton,flex:1,textAlign:'left'}} onClick={()=>{const a=shapes.find(s=>s.groupId===g&&!s.hidden&&!s.locked);if(a)choose(a)}}>Group {i+1}</button><span style={{fontSize:11,color:'#64748b'}}>{shapes.filter(s=>s.groupId===g).length}</span></div>)}
          {[...shapes].reverse().filter(s=>!s.groupId||!collapsed.includes(s.groupId)).filter(s=>layerName(s).toLowerCase().includes(layerSearch.toLowerCase())).map(s=><div key={s.id} draggable onDragStart={e=>{e.dataTransfer.setData('application/x-syncspace-layer',s.id);e.dataTransfer.effectAllowed='move'}} onDragOver={e=>{e.preventDefault();e.stopPropagation()}} onDrop={e=>{e.preventDefault();e.stopPropagation();const id=e.dataTransfer.getData('application/x-syncspace-layer');if(id)moveLayer(id,0,s.id)}} style={{display:'flex',alignItems:'center',gap:3,padding:5,borderRadius:7,background:multiSet.has(s.id)||layerId===s.id?'#fce7f3':'white',opacity:s.hidden ? 0.6 : 1}}>
            <span style={{cursor:'grab',color:'#94a3b8'}}>⠿</span><button title="Select; double click to rename" onClick={e=>choose(s,e.shiftKey)} onDoubleClick={()=>{const name=window.prompt('Layer name',layerName(s));if(name?.trim())layerPatch(s.id,{name:name.trim()})}} style={{...layerButton,flex:1,minWidth:0,textAlign:'left',overflow:'hidden',whiteSpace:'nowrap',color:'#334155'}}>{s.groupId?"↳ ":""}{layerName(s)}</button>
            <button style={layerButton} title={s.hidden?'Show':'Hide'} onClick={()=>layerPatch(s.id,{hidden:!s.hidden})}>{s.hidden?<EyeOff size={16}/>:<Eye size={16}/>}</button><button style={layerButton} title={s.locked?'Unlock':'Lock'} onClick={()=>layerPatch(s.id,{locked:!s.locked})}>{s.locked?<Lock size={16}/>:<Unlock size={16}/>}</button>
          </div>)}
          {!shapes.length&&<p style={{fontSize:13,color:'#94a3b8'}}>Your board is empty.</p>}
          <div style={{display:'flex',justifyContent:'space-around',borderTop:'1px solid #eee',marginTop:10,paddingTop:8}}>
            <button style={layerButton} title="Move up" disabled={!chosenLayer} onClick={()=>layerId&&moveLayer(layerId,1)}><ArrowUp size={18}/></button><button style={layerButton} title="Move down" disabled={!chosenLayer} onClick={()=>layerId&&moveLayer(layerId,-1)}><ArrowDown size={18}/></button>
            <button style={layerButton} title="Duplicate" disabled={!chosenLayer||chosenLayer.type==='connector'} onClick={()=>{if(!chosenLayer||chosenLayer.type==='connector')return;saveHistory();const item={...chosenLayer,id:crypto.randomUUID(),name:layerName(chosenLayer)+' copy',x:chosenLayer.x+20,y:chosenLayer.y+20,locked:false,hidden:false};setShapes(prev=>[...prev,item]);selectLayer(item)}}><Copy size={18}/></button>
            <button style={{...layerButton,color:'#dc2626'}} title="Delete" disabled={!chosenLayer||chosenLayer.locked} onClick={()=>{if(!chosenLayer||chosenLayer.locked)return;saveHistory();setShapes(prev=>prev.filter(s=>s.id!==layerId&&s.from!==layerId&&s.to!==layerId));setLayerId(null);setSelectedImage(null);setSelectedSolid(null);setSelectedText(null)}}><Trash2 size={18}/></button>
          </div>
        </aside>}
        {tool==='select'&&multi.length>1&&<div style={{position:'absolute',top:12,left:'50%',transform:'translateX(-50%)',zIndex:25,display:'flex',flexWrap:'wrap',maxWidth:'75vw',gap:6,alignItems:'center',padding:8,background:'white',border:'1px solid #e5e7eb',borderRadius:10,boxShadow:'0 4px 15px #0001'}}><strong style={{fontSize:12,color:'#db2777'}}>{multi.length} selected</strong>{[['group','Group'],['ungroup','Ungroup'],['left','Align left'],['top','Align top'],['right','Align right'],['bottom','Align bottom'],['centerX','Center X'],['centerY','Center Y'],['distributeX','Distribute X'],['distributeY','Distribute Y'],['rotateCW','Rotate ↻'],['rotateCCW','Rotate ↺'],['duplicate','Duplicate'],['delete','Delete']].map(([a,label])=><button key={a} style={{...layerButton,fontSize:12}} onClick={()=>batch(a)}>{label}</button>)}</div>}
        <input ref={imageInput} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];if(f)importImage(f);e.target.value=''}}/>
        <Stage
          width={viewport.w}
          height={viewport.h}
          x={offset.x} y={offset.y}
          onWheel={e=>{e.evt.preventDefault();const p=e.target.getStage()?.getPointerPosition();if(p)zoomAt(zoom*Math.exp(-e.evt.deltaY*.0015),p.x,p.y)}}
          scaleX={zoom}
          scaleY={zoom}
          onMouseDown={readOnly ? undefined : handleMouseDown}
          onMouseMove={e => {
              handleMouseMove(e)

              if (liveStatus !== 'connected' ||
                  !liveSocket.current) return

              const now = performance.now()

              if (now - lastCursorSent.current < 33) return

              const stage = e.target.getStage()
              const point = stage?.getPointerPosition()

              if (!stage || !point) return

              const position = stage
                  .getAbsoluteTransform()
                  .copy()
                  .invert()
                  .point(point)

              lastCursorSent.current = now

              try {
                  liveSocket.current.send({
                      type: 'cursor-move',
                      x: position.x,
                      y: position.y
                  })
              } catch {
                  // Ignore transient cursor updates during disconnect.
              }
          }}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <Layer ref={exportLayer} listening={!hand && !space && (tool==='select' || tool==='eraser' || tool==='connector')}>
            {completed}

          </Layer>
          <Layer listening={false}>

            {marquee&&<Rect x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} fill="#db277722" stroke="#db2777" strokeWidth={1/zoom}/>}
            {active && renderShape(active, true)}
            {tool === 'connector' && shapes.filter(s=>!s.hidden&&!s.locked&&connectable(s)).map(s=><Group key={s.id}>{ports(s).map((p,i)=><Circle key={i} x={p.x} y={p.y} radius={6/zoom} fill={pointer && Math.hypot(pointer.x-p.x,pointer.y-p.y)<24/zoom?'#db2777':'white'} stroke="#db2777" strokeWidth={2/zoom}/>)}</Group>)}
            {tool==='connector' && source && pointer && (()=>{const a=shapes.find(s=>s.id===source);if(!a)return null;const p=ports(a)[startPort.current?.port ?? 0];return <Arrow points={[p.x,p.y,pointer.x,pointer.y]} stroke={color} fill={color} strokeWidth={size} dash={[6,4]} pointerLength={10} pointerWidth={10} pointerAtBeginning={both} pointerAtEnding={true}/>})()}

          </Layer>
          <Layer>{renderGroupControls()}{selected && tool === 'select' && !active && !movingSolid && renderSolidControls(selected)}</Layer>
        </Stage>

        {liveRoom && liveStatus === 'connected' && (
            <LiveCursors
                cursors={remoteCursors.filter(cursor =>
                    participants.some(p =>
                        p.participantId === cursor.participantId
                    )
                )}
                zoom={zoom}
                offset={offset}
            />
        )}

        {textObject && tool === 'select' && <div className="text-transform" style={{position:'absolute', left: offset.x+textObject.x * zoom, top: offset.y+textObject.y * zoom, width: textObject.width * zoom, height: textObject.height * zoom, border:'1px dashed #db2777', pointerEvents:'none', zIndex:22}}>
          <div style={{position:'absolute', bottom:'100%', left:0, marginBottom:8, display:'flex', alignItems:'center', gap:5, padding:7, borderRadius:10, background:'white', boxShadow:'0 4px 18px #0002', pointerEvents:'auto', whiteSpace:'nowrap'}}>
            <select aria-label="Font" value={textObject.fontFamily ?? 'Arial'} onChange={e => patchText({fontFamily:e.target.value})}>{['Arial','Georgia','Verdana','Courier New','Times New Roman'].map(f => <option key={f}>{f}</option>)}</select>
            <select aria-label="Font size" value={textObject.size} onChange={e => patchText({size:Number(e.target.value)})}>{[12,14,16,18,20,24,28,30,32,40,48,64].map(n => <option key={n}>{n}</option>)}</select>
            <button title="Bold" onClick={() => patchText({bold:!textObject.bold})} style={{fontWeight:700,background:textObject.bold?'#fce7f3':'white'}}>B</button>
            <button title="Italic" onClick={() => patchText({italic:!textObject.italic})} style={{fontStyle:'italic',background:textObject.italic?'#fce7f3':'white'}}>I</button>
            <button title="Underline" onClick={() => patchText({underline:!textObject.underline})} style={{textDecoration:'underline',background:textObject.underline?'#fce7f3':'white'}}>U</button>
            <select aria-label="Alignment" value={textObject.align ?? 'left'} onChange={e => patchText({align:e.target.value as Shape['align']})}><option>left</option><option>center</option><option>right</option></select>
            <input aria-label="Color" type="color" value={textObject.yearBadge ? textObject.textColor ?? '#831843' : textObject.color} onChange={e => patchText(textObject.yearBadge ? {textColor:e.target.value} : {color:e.target.value})}/>
            <button onClick={() => editing ? commitText() : beginText(textObject)}>{editing ? 'Done' : 'Edit'}</button>
          </div>
          {editing?.id === textObject.id && <textarea autoFocus value={editing.value} onChange={e => setEditing({...editing,value:e.target.value})} onKeyDown={e => {e.stopPropagation(); if(e.key === 'Escape' || (e.key === 'Enter' && e.ctrlKey)) {e.preventDefault(); commitText()}}} placeholder="Write something..." style={{position:'absolute',inset:0,width:'100%',height:'100%',padding:12*zoom,resize:'none',border:0,outline:0,background:'transparent',pointerEvents:'auto',fontFamily:textObject.fontFamily ?? 'Arial',fontSize:textObject.size*zoom,fontWeight:textObject.bold?'bold':'normal',fontStyle:textObject.italic?'italic':'normal',textDecoration:textObject.underline?'underline':'none',textAlign:textObject.align ?? 'left',color:textObject.yearBadge?textObject.textColor??'#831843':textObject.type==='sticky'?'#292524':textObject.color}}/>}
          {textObject.type === 'sticky' && <div style={{position:'absolute',top:'100%',left:0,display:'flex',gap:6,padding:7,background:'white',borderRadius:8,pointerEvents:'auto'}}>{['#fef08a','#fbcfe8','#bfdbfe','#bbf7d0','#ddd6fe','#fed7aa'].map(c => <button key={c} title={c} onClick={() => patchText({color:c})} style={{width:22,height:22,borderRadius:'50%',background:c,border:'1px solid #ddd'}}/>)}</div>}
          <div title="Resize" style={{position:'absolute',right:-5,bottom:-5,width:10,height:10,background:'white',border:'2px solid #db2777',cursor:'nwse-resize',pointerEvents:'auto'}} onPointerDown={e => {e.currentTarget.setPointerCapture(e.pointerId);saveHistory(); const startX=e.clientX,startY=e.clientY,w=textObject.width,h=textObject.height; const node=e.currentTarget; node.onpointermove=ev=>setShapes(prev=>prev.map(s=>s.id===textObject.id?{...s,width:Math.max(80,w+(ev.clientX-startX)/zoom),height:Math.max(50,h+(ev.clientY-startY)/zoom)}:s)); node.onpointerup=node.onpointercancel=()=>{node.onpointermove=null}}}/>
        </div>}
        {imageObject && tool==='select' && <div style={{position:'absolute',left:offset.x+imageObject.x*zoom,top:offset.y+imageObject.y*zoom,width:imageObject.width*zoom,height:imageObject.height*zoom,outline:cropping?'none':'1.5px solid #db2777',transform:`rotate(${(imageObject.angle??0)+(imageObject.blockRotation??0)}deg)`,pointerEvents:'none',zIndex:22}}>
          <div style={{visibility:cropping?'hidden':'visible',position:'absolute',bottom:'100%',left:'50%',transform:`translateX(-50%) rotate(${- (imageObject.angle??0)}deg)`,marginBottom:14,display:'flex',gap:6,padding:8,background:'white',borderRadius:10,boxShadow:'0 4px 18px #0002',pointerEvents:'auto'}}>
            <button title="Crop image" aria-label="Crop image" onClick={startCrop}><Scissors size={18}/></button>
            <button title="Rotate 90°" onClick={()=>patchImage({angle:((imageObject.angle??0)+90)%360})}><RotateCcw size={18}/></button>
            <button title="Flip horizontal" onClick={()=>patchImage({flipX:!imageObject.flipX})}><FlipHorizontal size={18}/></button>
            <button title="Flip vertical" onClick={()=>patchImage({flipY:!imageObject.flipY})}><FlipVertical size={18}/></button>
            <button title="Duplicate" onClick={()=>{saveHistory();const id=crypto.randomUUID();setShapes(prev=>[...prev,{...imageObject,id,x:imageObject.x+20,y:imageObject.y+20}]);setSelectedImage(id)}}><Copy size={18}/></button>
            <button title="Delete image" onClick={()=>{saveHistory();setShapes(prev=>prev.filter(s=>s.id!==imageObject.id));setSelectedImage(null)}}><Trash2 size={18}/></button>
          </div>
          {!cropping && [-1,0,1].flatMap(hx=>[-1,0,1].filter(hy=>hx!==0||hy!==0).map(hy=><div key={`${hx},${hy}`} title="Resize image" style={{position:'absolute',left:`${(hx+1)*50}%`,top:`${(hy+1)*50}%`,transform:'translate(-50%,-50%)',width:hx&&hy?11:8,height:hx&&hy?11:8,borderRadius:'50%',background:'white',border:'1.5px solid #db2777',cursor:hx===0?'ns-resize':hy===0?'ew-resize':hx===hy?'nwse-resize':'nesw-resize',pointerEvents:'auto',touchAction:'none'}} onPointerDown={e=>{
            e.currentTarget.setPointerCapture(e.pointerId);saveHistory();const sx=e.clientX,sy=e.clientY,w=imageObject.width,h=imageObject.height,x=imageObject.x,y=imageObject.y,angle=(imageObject.angle??0)*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle),node=e.currentTarget;
            node.onpointermove=ev=>{const dx=(ev.clientX-sx)/zoom,dy=(ev.clientY-sy)/zoom,u=dx*c+dy*sn,v=-dx*sn+dy*c;let nw=hx?Math.max(24,w+hx*u):w,nh=hy?Math.max(24,h+hy*v):h;if(imageObject.lockRatio!==false){const k=Math.max(24/w,24/h,1+(hx*u*w+hy*v*h)/((hx?w*w:0)+(hy?h*h:0)));nw=w*k;nh=h*k}const du=hx*(nw-w)/2,dv=hy*(nh-h)/2;patchImage({width:nw,height:nh,x:x+w/2+du*c-dv*sn-nw/2,y:y+h/2+du*sn+dv*c-nh/2},false)};node.onpointerup=node.onpointercancel=()=>{node.onpointermove=null}
          }}/>))}
          {cropping && <div style={{position:'absolute',inset:0,pointerEvents:'auto',touchAction:'none'}}>
            {[{left:0,top:0,width:1,height:cropping.y},{left:0,top:cropping.y,width:cropping.x,height:cropping.h},{left:cropping.x+cropping.w,top:cropping.y,width:1-cropping.x-cropping.w,height:cropping.h},{left:0,top:cropping.y+cropping.h,width:1,height:1-cropping.y-cropping.h}].map((b,i)=><div key={i} style={{position:'absolute',left:`${b.left*100}%`,top:`${b.top*100}%`,width:`${b.width*100}%`,height:`${b.height*100}%`,background:'#0008',pointerEvents:'none'}}/>)}
            <div style={{position:'absolute',left:`${cropping.x*100}%`,top:`${cropping.y*100}%`,width:`${cropping.w*100}%`,height:`${cropping.h*100}%`,outline:'2px solid white',pointerEvents:'none'}}/>
            {[-1,0,1].flatMap(hx=>[-1,0,1].filter(hy=>hx||hy).map(hy=><div key={`crop-${hx}-${hy}`} style={{position:'absolute',left:`${(cropping.x+(hx+1)*cropping.w/2)*100}%`,top:`${(cropping.y+(hy+1)*cropping.h/2)*100}%`,width:12,height:12,background:'white',border:'2px solid #db2777',transform:'translate(-50%,-50%)',cursor:hx===0?'ns-resize':hy===0?'ew-resize':hx===hy?'nwse-resize':'nesw-resize',touchAction:'none'}} onPointerDown={e=>{
              e.stopPropagation();const node=e.currentTarget;node.setPointerCapture(e.pointerId);const sx=e.clientX,sy=e.clientY,a={...cropping},r=((imageObject.angle??0)+(imageObject.blockRotation??0))*Math.PI/180;
              node.onpointermove=ev=>{const dx=ev.clientX-sx,dy=ev.clientY-sy,u=(dx*Math.cos(r)+dy*Math.sin(r))/(imageObject.width*zoom),v=(-dx*Math.sin(r)+dy*Math.cos(r))/(imageObject.height*zoom);let l=a.x,t=a.y,rr=a.x+a.w,bb=a.y+a.h;if(hx<0)l=Math.max(0,Math.min(rr-.02,l+u));if(hx>0)rr=Math.min(1,Math.max(l+.02,rr+u));if(hy<0)t=Math.max(0,Math.min(bb-.02,t+v));if(hy>0)bb=Math.min(1,Math.max(t+.02,bb+v));setCropDraft({...a,x:l,y:t,w:rr-l,h:bb-t})};node.onpointerup=node.onpointercancel=()=>{node.onpointermove=null}
            }}/>))}
            <div style={{position:'absolute',bottom:'100%',left:'50%',transform:'translateX(-50%)',display:'flex',gap:8,background:'white',padding:8,borderRadius:8,whiteSpace:'nowrap'}}><button onClick={()=>setCropDraft(null)}>Cancel</button><button style={{background:'#db2777',color:'white'}} onClick={applyCrop}>Apply Crop</button></div>
          </div>}
          <div style={{display:cropping?'none':'block',position:'absolute',top:'100%',left:'50%',transform:'translateX(-50%)',marginTop:8,background:'#db2777',color:'white',fontSize:11,padding:'3px 7px',borderRadius:5,whiteSpace:'nowrap'}}>{Math.round(imageObject.width)} × {Math.round(imageObject.height)}</div>
          <button hidden={Boolean(cropping)} title="Drag to rotate" style={{position:'absolute',top:'100%',left:'50%',marginTop:34,transform:'translateX(-50%)',width:28,height:28,borderRadius:'50%',background:'white',border:'1.5px solid #db2777',color:'#db2777',display:cropping?'none':'grid',placeItems:'center',pointerEvents:'auto',cursor:'grab',touchAction:'none'}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);saveHistory();const r=canvasRef.current?.getBoundingClientRect();if(!r)return;const cx=r.left+offset.x+(imageObject.x+imageObject.width/2)*zoom,cy=r.top+offset.y+(imageObject.y+imageObject.height/2)*zoom,start=Math.atan2(e.clientY-cy,e.clientX-cx),angle=imageObject.angle??0,node=e.currentTarget;node.onpointermove=ev=>patchImage({angle:Math.round((angle+(Math.atan2(ev.clientY-cy,ev.clientX-cx)-start)*180/Math.PI)%360)},false);node.onpointerup=node.onpointercancel=()=>{node.onpointermove=null}}}><RotateCcw size={16}/></button>
        </div>}
        <aside className="toolbar" style={readOnly ? {display:"none"} : undefined}>
          <button title="Undo (Ctrl+Z)" onClick={undo}>
            <Undo2 size={22} />
          </button>

          <button title="Redo (Ctrl+Y)" onClick={redo}>
            <Redo2 size={22} />
          </button>

          <hr className="tool-divider" />
          <button title="Select" className={tool==='select'?'active':''} onClick={()=>{commitText();setTool('select');setCreationMenu(null);setShapeMenu(false);setFlowMenu(false)}}><MousePointer2 size={21}/></button>
          <button title="Brushes" className={creationMenu==='brush'?'active':''} onClick={()=>{setCreationMenu(v=>v==='brush'?null:'brush');setShapeMenu(false);setFlowMenu(false)}}><Paintbrush size={21}/></button>
          <button title="2D Shapes" className={shapeMenu&&shapeKind==='2d'?'active':''} onClick={()=>{setShapeMenu(v=>!v||shapeKind!=='2d');setShapeKind('2d');setFlowMenu(false);setCreationMenu(null)}}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="2" y="2" width="9" height="9" rx="1"/><circle cx="17" cy="17" r="5"/><path d="M14 2 L22 10 H14 Z"/></svg></button>
          <button title="3D Shapes" className={shapeMenu&&shapeKind==='3d'?'active':''} onClick={()=>{setShapeMenu(v=>!v||shapeKind!=='3d');setShapeKind('3d');setFlowMenu(false);setCreationMenu(null)}}><BoxIcon size={21}/></button>
          <button title="Flowchart & Connectors" className={flowMenu||tool==='connector'?'active':''} onClick={()=>{setFlowMenu(v=>!v);setShapeMenu(false);setCreationMenu(null)}}><Workflow size={21}/></button>
          <button title="Insert elements" className={creationMenu==='insert'?'active':''} onClick={()=>{setCreationMenu(v=>v==='insert'?null:'insert');setShapeMenu(false);setFlowMenu(false)}}><PlusCircle size={21}/></button>
          <hr className="tool-divider" />
          <button title="Eraser" className={tool==='eraser'?'active':''} onClick={()=>{commitText();setTool('eraser');setCreationMenu(null);setShapeMenu(false);setFlowMenu(false)}}><Eraser size={21}/></button>
          <button title={multi.length ? "Delete selection" : "Clear Board"} className="delete-all" onClick={()=>{if(multi.length)deleteSelection();else if(current.current.length && window.confirm("Clear the entire board?"))clearBoard()}}><Trash2 size={21}/></button>
        </aside>
        {creationMenu && <div className="shape-menu creation-menu">
          <div className="shape-heading"><strong>{creationMenu==='brush'?'Brushes':'Insert elements'}</strong><button aria-label="Close menu" onClick={()=>setCreationMenu(null)}><X size={18}/></button></div>
          <div className="shape-grid">{tools.filter(item=>creationMenu==='brush'?['pen','spray','oil','crayon','marker'].includes(item.id):['sticky','text'].includes(item.id)).map(item=><button key={item.id} className={tool===item.id?'active':''} onClick={()=>{commitText();setSelectedText(null);setSelectedSolid(null);setTool(item.id);setCreationMenu(null)}}><item.icon size={25}/><span>{item.name}</span></button>)}{creationMenu==='insert'&&<button onClick={()=>{setCreationMenu(null);imageInput.current?.click()}}><ImagePlus size={25}/><span>Image</span></button>}</div>
        </div>}
        {flowMenu && <div className="shape-menu"><div className="shape-heading"><strong>Flowchart &amp; Connectors</strong><button onClick={()=>setFlowMenu(false)}>×</button></div><div className="shape-grid">{(Object.keys(flowPaths) as (keyof typeof flowPaths)[]).map(id=><button key={id} onClick={()=>{setTool(id);setFlowMenu(false);setSelectedSolid(null);setSelectedText(null)}}><svg viewBox="-5 -5 110 110" width="26" height="26"><path d={flowPaths[id]} fill="#fce7f3" stroke="currentColor" strokeWidth="5"/></svg><span>{id}</span></button>)}</div><div className="shape-heading" style={{marginTop:16}}><strong>Connectors</strong></div><div className="shape-grid">{(['straight','curved','elbow'] as const).map(style=><button key={style} onClick={()=>{commitText();setTool('connector');setRoute(style);setFlowMenu(false);setSelectedSolid(null);setSelectedText(null)}}><svg viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2"><path d={style==='straight'?'M4 26 L27 5':style==='curved'?'M4 26 Q4 5 27 5':'M4 26 H16 V5 H27'}/><path d="M20 5 H27 V12"/></svg><span>{style==='elbow'?'Angular':style==='curved'?'Curved':'Straight'}</span></button>)}</div></div>}
        {shapeMenu && (
          <div className="shape-menu">
            <div className="shape-heading"><strong>{shapeKind==='2d'?'2D Shapes':'3D Shapes'}</strong><button onClick={() => setShapeMenu(false)} aria-label="Close shapes">×</button></div>
            <div className="shape-grid" hidden={shapeKind!=='2d'}>
              {(Object.keys(shapePaths) as Geometry[]).filter(id => !isSolid(id) && !isFlow(id)).map(id => (
                <button key={id} title={id} className={tool === id ? 'active' : ''} onClick={() => { commitText(); setSelectedText(null); setTool(id); setSelectedSolid(null); setShapeMenu(false) }}>
                  <svg viewBox="-5 -5 110 110" width="26" height="26"><path d={shapePaths[id]} fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round"/></svg>
                  <span>{id === 'line' ? 'Line' : id}</span>
                </button>
              ))}
            </div>
            <div className="shape-grid" hidden={shapeKind!=='3d'}>
              {(Object.keys(solidFaces) as Solid[]).map(id => (
                <button key={id} title={id} className={tool === id ? 'active' : ''} onClick={() => { commitText(); setSelectedText(null); setTool(id); setSelectedSolid(null); setShapeMenu(false) }}>
                  <svg viewBox="-5 -5 110 110" width="26" height="26">
                    {solidFaces[id].map(([data, shade], i) => <path key={i} d={data} fill="currentColor" fillOpacity={shade} stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />)}
                  </svg>
                  <span>{id}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="right-dock">
        <div className="brush-panel">
          <h3 style={{margin:0}}><button type="button" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(v=>!v)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",background:"transparent",border:0,padding:0,font:"inherit",cursor:"pointer"}}><SlidersHorizontal size={18}/><span className="panel-title">{imageObject && tool==='select'?'Image settings':tool==='connector'||chosenConnector?'Smart Connectors':'Tool settings'}</span>{settingsOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</button></h3>
          <div hidden={!settingsOpen} style={{paddingTop:settingsOpen?14:0}}>
          {imageObject && tool==='select' && <div style={{display:'grid',gap:8,marginBottom:16}}>
            <label><input type="checkbox" checked={imageObject.lockRatio!==false} onChange={e=>patchImage({lockRatio:e.target.checked})}/> Lock proportions</label>
            <button className="rotation-reset" onClick={startCrop}><Scissors size={16}/> Crop image</button>
            <button className="rotation-reset" onClick={()=>{const c=imageObject.crop;if(c)patchImage({crop:undefined,width:imageObject.width/c.w,height:imageObject.height/c.h})}}>Reset crop</button>
            <label>Rotation: {imageObject.angle??0}°</label><input type="range" min={-360} max={360} value={imageObject.angle??0} onPointerDown={saveHistory} onChange={e=>patchImage({angle:Number(e.target.value)},false)}/>
            <label>Image opacity: {Math.round(imageObject.opacity*100)}%</label><input type="range" min={5} max={100} value={imageObject.opacity*100} onPointerDown={saveHistory} onChange={e=>patchImage({opacity:Number(e.target.value)/100},false)}/>
            <button className="rotation-reset" onClick={()=>patchImage({angle:0,flipX:false,flipY:false,opacity:1})}><RotateCcw size={16}/> Reset image</button>
          </div>}
          {tool==='select' && chosenConnector && <div style={{display:'grid',gap:10,marginBottom:15,fontSize:13}}>
            <label>Direction</label>
            <select value={chosenConnector.direction ?? (chosenConnector.both?'both':'end')} onChange={e=>layerPatch(chosenConnector.id,{direction:e.target.value as Shape['direction']})}>
              <option value="end">Forward →</option><option value="start">Reverse ←</option><option value="both">Both ↔</option><option value="none">No arrows</option>
            </select>
            <label>Line style</label><select value={chosenConnector.route ?? 'straight'} onChange={e=>layerPatch(chosenConnector.id,{route:e.target.value as Shape['route']})}><option value="straight">Straight</option><option value="curved">Curved</option><option value="elbow">Angular</option></select>
            <label>Color <input type="color" value={chosenConnector.color} onChange={e=>layerPatch(chosenConnector.id,{color:e.target.value})}/></label>
            <label>Thickness <input type="number" min={1} max={20} value={chosenConnector.size} onChange={e=>layerPatch(chosenConnector.id,{size:Math.max(1,Math.min(20,Number(e.target.value)||1))})}/></label>
            <input placeholder="Connection label" value={chosenConnector.text??''} onChange={e=>layerPatch(chosenConnector.id,{text:e.target.value})}/>
            <button className="rotation-reset" onClick={()=>{saveHistory();setShapes(p=>p.filter(s=>s.id!==chosenConnector.id));setLayerId(null);setMulti([])}}><Trash2 size={16}/> Remove connector</button>
          </div>}
          {tool==='connector' && <div style={{display:'grid',gap:10,marginBottom:15,fontSize:13}}>
            <div style={{background:'#fce7f3',color:'#be185d',padding:10,borderRadius:8}}>{source?'Release near a destination port':'Drag from a pink connection point to another'}</div>
            <label>Line style</label><select value={route} onChange={e=>setRoute(e.target.value as typeof route)} style={{padding:8,borderRadius:8,border:'1px solid #ddd'}}><option value="straight">Straight</option><option value="curved">Curved</option><option value="elbow">Angular</option></select>
            <label><input type="checkbox" checked={both} onChange={e=>setBoth(e.target.checked)}/> Double arrow</label>
            <input placeholder="Connection label" value={connectorLabel} onChange={e=>setConnectorLabel(e.target.value)} style={{padding:8,borderRadius:8,border:'1px solid #ddd',width:'100%'}}/>
          </div>}
          {selected && (
            <div style={{ borderBottom: '1px solid #e5e7eb', paddingBottom: 12, marginBottom: 12 }}>
              <strong>3D Transform</strong>
              <p className="rotation-hint">Drag the colored rings or adjust the sliders.</p>
              {(['X', 'Y', 'Z'] as const).map((axis, i) => (
                <div key={axis}>
                  <div className="setting"><label>{axis} axis</label><span>{(selected.rotation3D ?? [25, 35, 0])[i]}°</span></div>
                  <input type="range" min={-180} max={180} value={(selected.rotation3D ?? [25, 35, 0])[i]}
                    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); saveHistory(); rotating.current = true }}
                    onPointerUp={() => { rotating.current = false }}
                    onPointerCancel={() => { rotating.current = false }}
                    onChange={e => {
                      if (!rotating.current) saveHistory()
                      const value = Number(e.target.value)
                      setShapes(prev => prev.map(s => {
                        if (s.id !== selected.id) return s
                        const rotation3D: [number, number, number] = [...(s.rotation3D ?? [25, 35, 0])]
                        rotation3D[i] = value
                        return { ...s, rotation3D }
                      }))
                    }} />
                </div>
              ))}
              <button className="rotation-reset" onClick={() => { saveHistory(); setShapes(prev => prev.map(s => s.id === selected.id ? { ...s, rotation3D: [25, 35, 0] } : s)) }}><RotateCcw size={16} /> Reset rotation</button>
            </div>
          )}
          {tool==='select' && textObject?.yearBadge && <div className="selected-shape-panel">
            <strong>Year badge</strong>
            <label className="shape-label-field">Label<input value={textObject.text??''} onChange={e=>patchText({text:e.target.value})}/></label>
            <div className="setting"><label>Background</label><input aria-label="Background" type="color" value={textObject.fillColor??'#F9A8D4'} onChange={e=>patchText({fillColor:e.target.value})}/></div>
            <div className="setting"><label>Text color</label><input aria-label="Text color" type="color" value={textObject.textColor??'#831843'} onChange={e=>patchText({textColor:e.target.value})}/></div>
            <div className="setting"><label>Border</label><input aria-label="Border" type="color" value={textObject.color} onChange={e=>patchText({color:e.target.value})}/></div>
            <label><input type="checkbox" checked={!!textObject.badgeBorderWidth} onChange={e=>patchText({badgeBorderWidth:e.target.checked?1:0})}/> Show border</label>
          </div>}
          {tool==='select' && textObject && (textObject.yearBadge || textObject.type==='sticky') && <div className="selected-shape-panel">
            <div className="setting"><label>Corner radius</label><span>{Math.round(textObject.cornerRadius ?? (textObject.yearBadge ? textObject.badgeCornerRadius ?? 0 : 8))} px</span></div>
            <input aria-label="Corner radius" type="range" min={0} max={Math.floor(Math.min(Math.abs(textObject.width),Math.abs(textObject.height))/2)} value={Math.min(textObject.cornerRadius ?? (textObject.yearBadge ? textObject.badgeCornerRadius ?? 0 : 8),Math.floor(Math.min(Math.abs(textObject.width),Math.abs(textObject.height))/2))} onChange={e=>patchText({cornerRadius:Number(e.target.value)})}/>
          </div>}
          {editableGeometry && <div className="selected-shape-panel">
            <strong>Selected shape</strong>
            {isFlow(editableGeometry.type) && <label className="shape-label-field">Label<input value={editableGeometry.text ?? ''} onChange={e => layerPatch(editableGeometry.id, {text:e.target.value})}/></label>}
            <span className="shape-property-label">Size</span>
            <div className="shape-dimensions">
              <label>W<input aria-label="Width" type="number" min={15} value={Math.round(Math.abs(editableGeometry.width))} onChange={e => layerPatch(editableGeometry.id,{width:Math.max(15,Number(e.target.value))})}/></label>
              <label>H<input aria-label="Height" type="number" min={15} value={Math.round(Math.abs(editableGeometry.height))} onChange={e => layerPatch(editableGeometry.id,{height:Math.max(15,Number(e.target.value))})}/></label>
            </div>
            {roundedBlock(editableGeometry.type) && !editableGeometry.customPath && <>
              <div className="setting"><label>Corner radius</label><span>{editableGeometry.cornerRadius ?? 0} px</span></div>
              <input aria-label="Corner radius" type="range" min={0} max={Math.floor(Math.min(Math.abs(editableGeometry.width),Math.abs(editableGeometry.height))*(editableGeometry.type==='square'?.38:.5))} value={Math.min(editableGeometry.cornerRadius ?? 0,Math.floor(Math.min(Math.abs(editableGeometry.width),Math.abs(editableGeometry.height))*(editableGeometry.type==='square'?.38:.5)))} onChange={e=>layerPatch(editableGeometry.id,{cornerRadius:Number(e.target.value)})}/>
            </>}
            <span className="shape-property-label">Colors</span>
            <div className="shape-color-group">
              {[
                {label:'Background',value:editableGeometry.fillColor ?? (isFlow(editableGeometry.type)?'#FDF2F8':editableGeometry.color),change:(v:string)=>layerPatch(editableGeometry.id,{fillColor:v,filled:true})},
                {label:'Border',value:editableGeometry.color,change:(v:string)=>layerPatch(editableGeometry.id,{color:v})},
                ...(isFlow(editableGeometry.type)?[{label:'Text',value:editableGeometry.textColor??editableGeometry.color,change:(v:string)=>layerPatch(editableGeometry.id,{textColor:v})}]:[]),
                {label:'Color',value:color,change:setColor}
              ].map(item=><label key={item.label} className="shape-color-row"><span>{item.label}</span><small>{item.value.toUpperCase()}</small><input aria-label={item.label} type="color" value={item.value} onChange={e=>item.change(e.target.value)}/></label>)}
            </div>
            {!isFlow(editableGeometry.type)&&<label className="shape-fill"><input type="checkbox" checked={!!editableGeometry.filled} onChange={e=>layerPatch(editableGeometry.id,{filled:e.target.checked})}/> Fill shape</label>}
          </div>}
          {isGeometry(tool) && !isSolid(tool) && tool !== 'line' && <label className="shape-fill"><input type="checkbox" checked={filled} onChange={e => setFilled(e.target.checked)} /> Fill shape</label>}

          <div className="setting">
            <label>Color</label>

            <input
              type="color"
              value={paletteColor}
              onChange={e => changePaletteColor(e.target.value)}
            />
          </div>

          <div className="color-palette">
            {[
              '#111111',
              '#64748b',
              '#cbd5e1',
              '#ffffff',
              '#92400e',
              '#dc2626',
              '#f97316',
              '#facc15',
              '#84cc16',
              '#22c55e',
              '#059669',
              '#14b8a6',
              '#06b6d4',
              '#3b82f6',
              '#1d4ed8',
              '#6366f1',
              '#9333ea',
              '#c084fc',
              '#ec4899',
              '#f9a8d4',
            ].map(c => (
              <button
                key={c}
                title={c}
                style={{ backgroundColor: c }}
                className={paletteColor === c ? 'selected-color' : ''}
                onClick={() => changePaletteColor(c)}
              />
            ))}
          </div>

          <div className="setting">
            <label>Size</label>
            <span>{size}px</span>
          </div>

          <input
            type="range"
            min="1"
            max="50"
            value={size}
            onChange={e => setSize(Number(e.target.value))}
          />

          <div className="setting">
            <label>Opacity</label>
            <span>{opacity}%</span>
          </div>

          <input
            type="range"
            min="5"
            max="100"
            value={opacity}
            onChange={e => setOpacity(Number(e.target.value))}
          />

          <div className="brush-preview">
            <div
              style={{
                backgroundColor: color,
                height: size,
                opacity: opacity / 100
              }}
            />
          </div>
          </div>
        </div>

        <div className="navigator-panel">
          <button type="button" aria-expanded={navigatorOpen} onClick={()=>setNavigatorOpen(v=>!v)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",width:"100%",border:0,background:"transparent",color:"#64748b",fontSize:12,cursor:"pointer",padding:4}}><MapIcon size={18}/><span className="panel-title">Navigator</span>{navigatorOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</button>
          <div hidden={!navigatorOpen}>
          {navigatorOpen&&(()=>{const b=navigatorBounds;const vx=-offset.x/zoom,vy=-offset.y/zoom,vw=viewport.w/zoom,vh=viewport.h/zoom;const x=Math.min(vx,b?.x??vx),y=Math.min(vy,b?.y??vy),w=Math.max(vx+vw,b?b.x+b.w:vx+vw)-x,h=Math.max(vy+vh,b?b.y+b.h:vy+vh)-y;const k=Math.min(160/w,95/h),ox=(160-w*k)/2,oy=(95-h*k)/2;return <svg viewBox="0 0 160 95" style={{width:'100%',display:'block',background:'#f8f9fc',cursor:'crosshair'}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();setOffset({x:viewport.w/2-(x+((e.clientX-r.left)*160/r.width-ox)/k)*zoom,y:viewport.h/2-(y+((e.clientY-r.top)*95/r.height-oy)/k)*zoom})}}>{navigatorSamples.map(({a,q})=>{return q&&<rect key={a.id} x={ox+(q.x-x)*k} y={oy+(q.y-y)*k} width={Math.max(1,q.w*k)} height={Math.max(1,q.h*k)} fill={a.color} opacity={.7}/>})}<rect x={ox+(vx-x)*k} y={oy+(vy-y)*k} width={vw*k} height={vh*k} fill="#db277711" stroke="#db2777" strokeWidth={1}/></svg>})()}
          </div>
        </div>
        </div>
        <div className="zoom">
          <button title="Hand tool (Space)" style={{color:hand?'#db2777':undefined}} onClick={()=>setHand(v=>!v)}><Hand size={18}/></button>
          <button title="Fit all" onClick={()=>fit(shapes)}><Maximize size={18}/></button>
          <button title="Zoom to selection" onClick={()=>fit(shapes.filter(a=>multiSet.has(a.id)||a.id===layerId||a.id===selectedImage||a.id===selectedText||a.id===selectedSolid))}><Focus size={18}/></button>
          <button onClick={() => zoomAt(zoom/1.2)}>
            <Minus size={18} />
          </button>

          <button title="Reset view" style={{fontSize:14}} onClick={()=>{setZoom(1);setOffset({x:0,y:0})}}>{Math.round(zoom * 100)}%</button>

          <button onClick={() => zoomAt(zoom*1.2)}>
            <Plus size={18} />
          </button>
        </div>
      </main>
    </div>
  )
}

export default App
















function DashboardAccount() {
    const { user, logout } = useAuth()

    return (
        <AccountMenu
            user={user}
            onLogout={logout}
        />
    )
}























