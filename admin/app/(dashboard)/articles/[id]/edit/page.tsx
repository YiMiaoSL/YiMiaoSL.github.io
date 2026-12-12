import ArticleForm from "@/components/ArticleForm";

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  return <ArticleForm id={(await params).id} />;
}
