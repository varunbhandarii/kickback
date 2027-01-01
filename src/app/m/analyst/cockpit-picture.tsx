import { Icon } from "@/components/icons";
import { Section } from "@/components/ui";
const REPO = "https://github.com/varunbhandarii/kickback";
/** Stands in for the Cockpit on a public copy, which ships without AG Studio (see lib/studio/switch). */
export function CockpitPicture() {
  return (
    <Section id="cockpit" title="The Cockpit">
      <p className="text-2" style={{ fontSize: 15, lineHeight: 1.6, maxWidth: 680 }}>
        Here owners arrange charts, customers and the review list, with the Analyst beside them. It is built on AG
        Studio, a commercial library, so this public copy shows a picture. Run Kickback on your own computer to use
        the real one.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/cockpit-analyst.png"
        width={1280}
        height={720}
        loading="lazy"
        alt="The Cockpit: reward and visit charts, with the Analyst listing ten regulars who are one visit away from a reward."
        className="card"
        style={{ width: "100%", maxWidth: 1080, height: "auto" }}
      />
      <p>
        <a href={`${REPO}#run-locally`} className="btn btn-secondary">
          Run it locally
          <Icon name="external" size={16} />
        </a>
      </p>
    </Section>
  );
}
