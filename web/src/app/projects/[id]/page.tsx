import { ProjectWorkbench } from "@/components/ProjectWorkbench";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectWorkbench projectId={id} />;
}
