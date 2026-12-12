import LifeContent from "@/components/LifeContent";
import { isCollectionType } from "@/lib/content/collections";

export default async function LifePage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const requested = (await searchParams).type;
  return <LifeContent initialType={requested && isCollectionType(requested) ? requested : "link"} />;
}
