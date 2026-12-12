import { AlertCircle, CheckCircle2, Inbox, LoaderCircle } from "lucide-react";

export function Loading({ label = "正在加载内容…" }: { label?: string }) {
  return <div className="state-panel"><LoaderCircle className="spin" size={25} /><p>{label}</p></div>;
}

export function ErrorMessage({ message }: { message: string }) {
  return message ? <div className="alert alert-error" role="alert"><AlertCircle size={18} /><span>{message}</span></div> : null;
}

export function SuccessMessage({ message }: { message: string }) {
  return message ? <div className="alert alert-success" role="status"><CheckCircle2 size={18} /><span>{message}</span></div> : null;
}

export function Empty({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="empty-state"><span><Inbox size={28} /></span><h3>{title}</h3><p>{description}</p>{action}</div>;
}
