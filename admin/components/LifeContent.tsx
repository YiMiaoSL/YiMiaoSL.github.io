"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, Link2, LoaderCircle, MessageCircleMore, Monitor, Music2, Save, Tv } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { collectionTypes, emptyCollection, isCollectionType, type CollectionData, type CollectionType } from "@/lib/content/collections";
import { AlbumEditor, BangumiEditor, EquipmentEditor, EssayEditor, LinkEditor, MusicEditor } from "@/components/CollectionEditors";
import { ErrorMessage, Loading, SuccessMessage } from "@/components/Feedback";

const tabs = [
  { type: "link", label: "友情链接", icon: Link2 },
  { type: "essay", label: "闲言碎语", icon: MessageCircleMore },
  { type: "equipment", label: "我的装备", icon: Monitor },
  { type: "album", label: "生活相册", icon: Camera },
  { type: "music", label: "音乐收藏", icon: Music2 },
  { type: "bangumi", label: "追番记录", icon: Tv },
] as const;
type AnyCollection = CollectionData[CollectionType];

export default function LifeContent({ initialType = "link" }: { initialType?: CollectionType }) {
  const [type, setType] = useState<CollectionType>(isCollectionType(initialType) ? initialType : "link");
  const [data, setData] = useState<AnyCollection>(() => emptyCollection(type));
  const [sha, setSha] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(""); setNotice("");
    try {
      const result = await apiFetch<{ data: AnyCollection; sha: string | null }>(`/api/collections/${type}`);
      setData(result.data); setSha(result.sha);
    } catch (cause) { setData(emptyCollection(type)); setSha(null); setError(cause instanceof Error ? cause.message : "内容加载失败"); }
    finally { setLoading(false); }
  }, [type]);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await apiFetch<{ data: AnyCollection; sha: string }>(`/api/collections/${type}`, { method: "PUT", body: JSON.stringify({ data, sha }) });
      setData(result.data); setSha(result.sha); setNotice("内容已保存到 GitHub，触发网站发布后生效。");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "保存失败"); }
    finally { setSaving(false); }
  }

  function editor() {
    switch (type) {
      case "link": return <LinkEditor value={data as CollectionData["link"]} onChange={setData} />;
      case "essay": return <EssayEditor value={data as CollectionData["essay"]} onChange={setData} />;
      case "equipment": return <EquipmentEditor value={data as CollectionData["equipment"]} onChange={setData} />;
      case "album": return <AlbumEditor value={data as CollectionData["album"]} onChange={setData} />;
      case "music": return <MusicEditor value={data as CollectionData["music"]} onChange={setData} />;
      case "bangumi": return <BangumiEditor value={data as CollectionData["bangumi"]} onChange={setData} />;
    }
  }

  return <>
    <div className="collection-tabs" role="tablist" aria-label="生活内容类型">{tabs.map(({ type: value, label, icon: Icon }) => <button type="button" role="tab" aria-selected={type === value} key={value} className={type === value ? "active" : ""} onClick={() => setType(value)}><Icon size={16} />{label}</button>)}</div>
    <ErrorMessage message={error} /><SuccessMessage message={notice} />
    {loading ? <Loading label="正在读取结构化内容…" /> : <>{editor()}<div className="sticky-actions"><span className="muted small spacer">{sha ? "已加载远程版本，保存时将进行冲突检查" : "远程文件尚不存在，首次保存将自动创建"}</span><button type="button" className="button button-primary" onClick={save} disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}{saving ? "正在保存" : "保存当前集合"}</button></div></>}
    {!collectionTypes.includes(type) && null}
  </>;
}
