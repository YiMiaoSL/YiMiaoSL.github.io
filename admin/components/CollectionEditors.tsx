"use client";

import { Plus, Trash2 } from "lucide-react";
import ImageUpload from "@/components/ImageUpload";
import { Empty } from "@/components/Feedback";
import { parseImageInput, type CollectionData } from "@/lib/content/collections";

type EditorProps<T> = { value: T; onChange: (value: T) => void };
type LinkData = CollectionData["link"];
type EssayData = CollectionData["essay"];
type EquipmentData = CollectionData["equipment"];
type AlbumData = CollectionData["album"];
type MusicData = CollectionData["music"];
type BangumiData = CollectionData["bangumi"];

function Field({ label, children, full = false, hint }: { label: string; children: React.ReactNode; full?: boolean; hint?: string }) {
  return <div className={`field ${full ? "field-full" : ""}`}><label>{label}</label>{children}{hint && <small className="field-hint">{hint}</small>}</div>;
}
function RecordCard({ index, title, onRemove, children }: { index: number; title: string; onRemove: () => void; children: React.ReactNode }) {
  return <div className="record-card"><div className="record-heading"><span className="record-number">{index + 1}</span><strong>{title}</strong><button className="icon-button text-danger" type="button" title="删除此项" onClick={onRemove}><Trash2 size={15} /></button></div><div className="form-grid">{children}</div></div>;
}
function ImageList({ images, onChange }: { images: string[]; onChange: (images: string[]) => void }) {
  return <Field label="图片列表" full hint="每行一个地址，也支持中英文逗号分隔；可上传后自动追加。"><textarea value={images.join("\n")} onChange={(event) => onChange(parseImageInput(event.target.value))} placeholder="/uploads/2026/12/photo.jpg" /><ImageUpload label="上传并追加图片" value="" onChange={(url) => onChange([...images, url].slice(0, 30))} /></Field>;
}
function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="button button-secondary" onClick={onClick}><Plus size={16} />{label}</button>;
}
function EmptyList({ action }: { action: React.ReactNode }) {
  return <Empty title="还没有内容" description="点下方按钮添加" action={action} />;
}

export function LinkEditor({ value, onChange }: EditorProps<LinkData>) {
  const group = value[0];
  const updateGroup = (patch: Partial<typeof group>) => onChange([{ ...group, ...patch }]);
  const updateItem = (index: number, patch: Partial<LinkData[0]["link_list"][number]>) => updateGroup({ link_list: group.link_list.map((item, i) => i === index ? { ...item, ...patch } : item) });
  const addItem = () => updateGroup({ link_list: [...group.link_list, { name: "", link: "", avatar: "", descr: "", recommend: false }] });
  return <>
    <section className="card form-section">
      <h2 className="form-section-title">友链分组</h2>
      <div className="form-grid">
        <Field label="分组名称"><input value={group.class_name} onChange={(event) => updateGroup({ class_name: event.target.value })} placeholder="友情链接" /></Field>
        <Field label="展示样式" hint="主题支持的友链样式名，保持 anzhiyu 即可。"><input value={group.flink_style} onChange={(event) => updateGroup({ flink_style: event.target.value })} placeholder="anzhiyu" /></Field>
        <Field label="分组说明" full><input value={group.class_desc} onChange={(event) => updateGroup({ class_desc: event.target.value })} placeholder="和优秀的朋友们保持连接" /></Field>
      </div>
    </section>
    <div className="section-heading"><div><h2>友情链接</h2><p>共 {group.link_list.length} 个网站</p></div><AddButton label="添加友链" onClick={addItem} /></div>
    <div className="record-list">{group.link_list.length === 0 ? <EmptyList action={<AddButton label="添加友链" onClick={addItem} />} /> : group.link_list.map((item, index) => <RecordCard key={index} index={index} title={item.name || "新友链"} onRemove={() => updateGroup({ link_list: group.link_list.filter((_, i) => i !== index) })}><Field label="网站名称"><input value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} /></Field><Field label="网站地址"><input value={item.link} onChange={(event) => updateItem(index, { link: event.target.value })} placeholder="https://example.com" /></Field><div className="field-full"><ImageUpload label="头像" value={item.avatar} onChange={(avatar) => updateItem(index, { avatar })} /></div><Field label="网站描述" full><textarea value={item.descr} onChange={(event) => updateItem(index, { descr: event.target.value })} /></Field><div className="field-full"><label className="checkbox-field"><input type="checkbox" checked={item.recommend} onChange={(event) => updateItem(index, { recommend: event.target.checked })} /><span><strong>推荐友链</strong><small>在支持的主题中突出展示</small></span></label></div></RecordCard>)}</div>
  </>;
}

export function EssayEditor({ value, onChange }: EditorProps<EssayData>) {
  const page = value[0];
  const updatePage = (patch: Partial<typeof page>) => onChange([{ ...page, ...patch }]);
  const updateItem = (index: number, patch: Partial<EssayData[0]["essay_list"][number]>) => updatePage({ essay_list: page.essay_list.map((item, i) => i === index ? { ...item, ...patch } : item) });
  const addItem = () => updatePage({ essay_list: [{ content: "", date: "", image: [], link: "", from: "", address: "" }, ...page.essay_list] });
  return <>
    <section className="card form-section">
      <h2 className="form-section-title">闲言碎语页面</h2>
      <div className="form-grid">
        <Field label="页面标题"><input value={page.title} onChange={(event) => updatePage({ title: event.target.value })} placeholder="闲言碎语" /></Field>
        <Field label="副标题"><input value={page.subTitle} onChange={(event) => updatePage({ subTitle: event.target.value })} /></Field>
        <Field label="按钮文字"><input value={page.buttonText} onChange={(event) => updatePage({ buttonText: event.target.value })} /></Field>
        <Field label="按钮链接" hint="站内页面填 /about/ 这类路径，也可以填 http(s) 外链。"><input value={page.buttonLink} onChange={(event) => updatePage({ buttonLink: event.target.value })} placeholder="/about/" /></Field>
        <Field label="条数上限" hint="首页展示的动态条数，1 ~ 200。"><input type="number" min={1} max={200} value={page.limit} onChange={(event) => updatePage({ limit: Number(event.target.value) })} /></Field>
        <Field label="页面提示" full><textarea value={page.tips} onChange={(event) => updatePage({ tips: event.target.value })} /></Field>
        <div className="field-full"><ImageUpload label="顶部背景" value={page.top_background} onChange={(top_background) => updatePage({ top_background })} /></div>
      </div>
    </section>
    <div className="section-heading"><div><h2>动态列表</h2><p>记录那些不必写成长文的瞬间</p></div><AddButton label="写一条动态" onClick={addItem} /></div>
    <div className="record-list">{page.essay_list.length === 0 ? <EmptyList action={<AddButton label="写一条动态" onClick={addItem} />} /> : page.essay_list.map((item, index) => <RecordCard key={index} index={index} title={item.content.slice(0, 24) || "新动态"} onRemove={() => updatePage({ essay_list: page.essay_list.filter((_, i) => i !== index) })}><Field label="内容" full><textarea value={item.content} onChange={(event) => updateItem(index, { content: event.target.value })} /></Field><Field label="日期"><input value={item.date} onChange={(event) => updateItem(index, { date: event.target.value })} placeholder="2026-12-11 20:00:00" /></Field><Field label="来源"><input value={item.from} onChange={(event) => updateItem(index, { from: event.target.value })} placeholder="例如：即刻" /></Field><Field label="位置"><input value={item.address} onChange={(event) => updateItem(index, { address: event.target.value })} /></Field><Field label="相关链接"><input value={item.link} onChange={(event) => updateItem(index, { link: event.target.value })} /></Field><ImageList images={item.image} onChange={(image) => updateItem(index, { image })} /></RecordCard>)}</div>
  </>;
}

export function EquipmentEditor({ value, onChange }: EditorProps<EquipmentData>) {
  const page = value[0];
  const group = page.good_things[0];
  const updatePage = (patch: Partial<typeof page>) => onChange([{ ...page, ...patch }]);
  const updateGroup = (patch: Partial<typeof group>) => updatePage({ good_things: [{ ...group, ...patch }] });
  const updateItem = (index: number, patch: Partial<EquipmentData[0]["good_things"][0]["equipment_list"][number]>) => updateGroup({ equipment_list: group.equipment_list.map((item, i) => i === index ? { ...item, ...patch } : item) });
  const addItem = () => updateGroup({ equipment_list: [...group.equipment_list, { name: "", specification: "", description: "", image: "", link: "" }] });
  return <>
    <section className="card form-section">
      <h2 className="form-section-title">装备页面</h2>
      <div className="form-grid">
        <Field label="页面标题"><input value={page.class_name} onChange={(event) => updatePage({ class_name: event.target.value })} placeholder="我的装备" /></Field>
        <Field label="页面描述" full><textarea value={page.description} onChange={(event) => updatePage({ description: event.target.value })} /></Field>
        <Field label="提示文字" full><input value={page.tip} onChange={(event) => updatePage({ tip: event.target.value })} /></Field>
        <Field label="清单标题"><input value={group.title} onChange={(event) => updateGroup({ title: event.target.value })} placeholder="装备清单" /></Field>
        <Field label="清单描述" full><textarea value={group.description} onChange={(event) => updateGroup({ description: event.target.value })} /></Field>
        <div className="field-full"><ImageUpload label="顶部背景" value={page.top_background} onChange={(top_background) => updatePage({ top_background })} /></div>
      </div>
    </section>
    <div className="section-heading"><div><h2>装备清单</h2><p>趁手的工具，让创作和生活更舒适</p></div><AddButton label="添加装备" onClick={addItem} /></div>
    <div className="record-list">{group.equipment_list.length === 0 ? <EmptyList action={<AddButton label="添加装备" onClick={addItem} />} /> : group.equipment_list.map((item, index) => <RecordCard key={index} index={index} title={item.name || "新装备"} onRemove={() => updateGroup({ equipment_list: group.equipment_list.filter((_, i) => i !== index) })}><Field label="名称"><input value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} /></Field><Field label="规格型号"><input value={item.specification} onChange={(event) => updateItem(index, { specification: event.target.value })} /></Field><Field label="购买链接"><input value={item.link} onChange={(event) => updateItem(index, { link: event.target.value })} /></Field><Field label="使用感受" full><textarea value={item.description} onChange={(event) => updateItem(index, { description: event.target.value })} /></Field><div className="field-full"><ImageUpload label="装备图片" value={item.image} onChange={(image) => updateItem(index, { image })} /></div></RecordCard>)}</div>
  </>;
}

export function AlbumEditor({ value, onChange }: EditorProps<AlbumData>) {
  const page = value[0];
  const updatePage = (patch: Partial<typeof page>) => onChange([{ ...page, ...patch }]);
  const updateItem = (index: number, patch: Partial<AlbumData[0]["album_list"][number]>) => updatePage({ album_list: page.album_list.map((item, i) => i === index ? { ...item, ...patch } : item) });
  const addItem = () => updatePage({ album_list: [{ content: "", date: "", image: [], address: "", from: "", link: "" }, ...page.album_list] });
  return <>
    <section className="card form-section">
      <h2 className="form-section-title">相册设置</h2>
      <div className="form-grid">
        <Field label="相册名称"><input value={page.class_name} onChange={(event) => updatePage({ class_name: event.target.value })} /></Field>
        <Field label="相册路径" hint="必须以 /album/ 开头并以 / 结尾；修改后需要同步新增对应相册页面，否则链接会 404。"><input value={page.path_name} onChange={(event) => updatePage({ path_name: event.target.value })} placeholder="/album/daily/" /></Field>
        <Field label="展示类型" hint="主题支持的相册展示类型，通常保持 2。"><select value={String(page.type)} onChange={(event) => updatePage({ type: event.target.value === "1" ? 1 : 2 })}><option value="1">1</option><option value="2">2</option></select></Field>
        <Field label="相册描述" full><textarea value={page.description} onChange={(event) => updatePage({ description: event.target.value })} /></Field>
        <div className="field"><ImageUpload label="相册封面" value={page.cover} onChange={(cover) => updatePage({ cover })} /></div>
        <div className="field"><ImageUpload label="顶部背景" value={page.top_background} onChange={(top_background) => updatePage({ top_background })} /></div>
      </div>
    </section>
    <div className="section-heading"><div><h2>照片动态</h2><p>光影、地点与此刻的心情</p></div><AddButton label="添加照片动态" onClick={addItem} /></div>
    <div className="record-list">{page.album_list.length === 0 ? <EmptyList action={<AddButton label="添加照片动态" onClick={addItem} />} /> : page.album_list.map((item, index) => <RecordCard key={index} index={index} title={item.content.slice(0, 24) || "新照片动态"} onRemove={() => updatePage({ album_list: page.album_list.filter((_, i) => i !== index) })}><Field label="照片说明" full><textarea value={item.content} onChange={(event) => updateItem(index, { content: event.target.value })} /></Field><Field label="拍摄日期"><input value={item.date} onChange={(event) => updateItem(index, { date: event.target.value })} placeholder="2026-12-11 20:00:00" /></Field><Field label="拍摄地点"><input value={item.address} onChange={(event) => updateItem(index, { address: event.target.value })} /></Field><Field label="来源"><input value={item.from} onChange={(event) => updateItem(index, { from: event.target.value })} /></Field><Field label="相关链接"><input value={item.link} onChange={(event) => updateItem(index, { link: event.target.value })} /></Field><ImageList images={item.image} onChange={(image) => updateItem(index, { image })} /></RecordCard>)}</div>
  </>;
}

export function MusicEditor({ value, onChange }: EditorProps<MusicData>) {
  const updateItem = (index: number, patch: Partial<MusicData[number]>) => onChange(value.map((item, i) => i === index ? { ...item, ...patch } : item));
  const addItem = () => onChange([...value, { name: "", artist: "", url: "", cover: "", lrc: "" }]);
  return <><div className="section-heading"><div><h2>音乐收藏</h2><p>音乐文件和歌词均可使用站内或 http(s) 地址</p></div><AddButton label="添加音乐" onClick={addItem} /></div><div className="record-list">{value.length === 0 ? <EmptyList action={<AddButton label="添加音乐" onClick={addItem} />} /> : value.map((item, index) => <RecordCard key={index} index={index} title={item.name || "新音乐"} onRemove={() => onChange(value.filter((_, i) => i !== index))}><Field label="歌曲名称"><input value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} /></Field><Field label="歌手"><input value={item.artist} onChange={(event) => updateItem(index, { artist: event.target.value })} /></Field><Field label="音频地址" full><input value={item.url} onChange={(event) => updateItem(index, { url: event.target.value })} placeholder="https://example.com/song.mp3" /></Field><div className="field-full"><ImageUpload label="歌曲封面" value={item.cover} onChange={(cover) => updateItem(index, { cover })} /></div><Field label="LRC 歌词" full><textarea style={{ minHeight: 150 }} value={item.lrc} onChange={(event) => updateItem(index, { lrc: event.target.value })} placeholder="[00:00.00] 歌词…" /></Field></RecordCard>)}</div></>;
}

export function BangumiEditor({ value, onChange }: EditorProps<BangumiData>) {
  const updateItem = (index: number, patch: Partial<BangumiData[number]>) => onChange(value.map((item, i) => i === index ? { ...item, ...patch } : item));
  const addItem = () => onChange([...value, { title: "", cover: "", url: "", status: "想看", progress: 0, total: 0, description: "" }]);
  return <><div className="section-heading"><div><h2>追番列表</h2><p>记录观看状态与进度</p></div><AddButton label="添加番剧" onClick={addItem} /></div><div className="record-list">{value.length === 0 ? <EmptyList action={<AddButton label="添加番剧" onClick={addItem} />} /> : value.map((item, index) => <RecordCard key={index} index={index} title={item.title || "新番剧"} onRemove={() => onChange(value.filter((_, i) => i !== index))}><Field label="番剧名称"><input value={item.title} onChange={(event) => updateItem(index, { title: event.target.value })} /></Field><Field label="详情地址"><input value={item.url} onChange={(event) => updateItem(index, { url: event.target.value })} /></Field><Field label="观看状态"><select value={item.status} onChange={(event) => updateItem(index, { status: event.target.value })}><option>想看</option><option>在看</option><option>看过</option><option>搁置</option></select></Field><Field label="当前集数"><input type="number" min={0} value={item.progress} onChange={(event) => updateItem(index, { progress: Number(event.target.value) })} /></Field><Field label="总集数（0 表示未知）"><input type="number" min={0} value={item.total} onChange={(event) => updateItem(index, { total: Number(event.target.value) })} /></Field><Field label="短评" full><textarea value={item.description} onChange={(event) => updateItem(index, { description: event.target.value })} /></Field><div className="field-full"><ImageUpload label="番剧封面" value={item.cover} onChange={(cover) => updateItem(index, { cover })} /></div></RecordCard>)}</div></>;
}
