import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
const REPO = "https://github.com/varunbhandarii/kickback";
/** Stands in for the Cockpit on a public copy, which ships without AG Studio (see lib/studio/switch). */
export function CockpitShowcase() {
  return (
    <>
      <PageHeader
        title="Cockpit"
        sub="Owners arrange charts, customers and the review list here, and ask the Analyst about them in plain words. It is built on AG Studio, a commercial library, so this public copy shows a picture. Run Kickback on your own computer to use the real one."
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/cockpit-analyst.png"
        width={1280}
        height={720}
        alt="The Cockpit: reward and visit charts, with the Analyst listing ten regulars who are one visit away from a reward."
        className="card"
        style={{ width: "100%", maxWidth: 1080, height: "auto" }}
      />
      <div className="flex flex-wrap gap-3">
        <Link href="/m" className="btn btn-primary">
          See the same figures on the Overview
        </Link>
        <a href={`${REPO}#run-locally`} className="btn btn-secondary">
          Run it locally
          <Icon name="external" size={16} />
        </a>
      </div>
    </>
  );
}
