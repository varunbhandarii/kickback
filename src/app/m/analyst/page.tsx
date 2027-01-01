import { PageHeader, State } from "@/components/ui";
import { aiBlocker } from "@/lib/ai/client";
import { aiOff } from "@/lib/copy";
import { requireMerchant } from "@/lib/dal";
import { cockpitOn } from "@/lib/studio/switch";
import { AnalystChat } from "./analyst-chat";
import { CockpitPicture } from "./cockpit-picture";
export const metadata = { title: "Analyst" };
export default async function AnalystPage({ searchParams }: { searchParams: Promise<{ ask?: string | string[] }> }) {
  const { merchant } = await requireMerchant(),
    off = await aiBlocker(merchant),
    { ask } = await searchParams;
  return (
    <>
      <PageHeader title="Analyst" sub="Ask about your regulars, rewards and rule in plain words. The Analyst reads your data. It can't move money or change anything." />
      {off ? (
        <div className="card">
          <State icon="chat" title="The Analyst is off">
            <p>{aiOff(off)}</p>
          </State>
        </div>
      ) : (
        <AnalystChat key={merchant.id} initial={typeof ask === "string" ? ask.slice(0, 500) : ""} />
      )}
      {!cockpitOn && <CockpitPicture />}
    </>
  );
}
