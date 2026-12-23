import { OnboardClient } from "./onboard-client";

export const instant = false;

export default async function OnboardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <OnboardClient token={token} />;
}
