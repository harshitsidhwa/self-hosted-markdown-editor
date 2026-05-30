import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Workspace } from "@/components/Workspace";

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  return <Workspace user={session?.user ?? null} />;
}
