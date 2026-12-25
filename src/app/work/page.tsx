import type { Metadata } from "next";
import Image from "next/image";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  alternates: { canonical: "/work" },
  title: "Our Work",
  description: "Selected event production work from Impact - Audio & Media, serving organizations across New England.",
};

const PROJECTS = [
  {
    title: "Private Celebration — Avon, MA",
    client: "Private event, 100 guests",
    date: "September 2026",
    services: ["Audio", "Photography", "360 Booth", "Lighting"],
    description:
      "Evening celebration for 100 guests. IAM delivered a two-speaker PA with wireless microphones and music playback, backdrop photography, 360 photo booth operation, and room uplighting — set up and struck the same evening.",
    image: "/images/events/generations-event.jpg",
    alt: "Event lighting and audio setup at an evening celebration in Avon, Massachusetts",
  },
] as const;

export default function Work() {
  return (
    <>
      <section
        className="flex items-center justify-center min-h-[50vh] bg-base px-4"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.03) 0%, transparent 65%)",
        }}
      >
        <div className="max-w-4xl text-center">
          <p className="text-sm font-medium text-zinc-400 mb-4 tracking-wider uppercase">
            Impact - Audio &amp; Media
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
            Our Work
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-zinc-400 md:text-xl leading-relaxed">
            Selected projects, documented as they close. Each entry shows the scope
            we were given, what we delivered, and what the client received.
          </p>
        </div>
      </section>

      <section className="bg-base-alt">
        <div className="mx-auto max-w-7xl px-4 md:px-8 py-16 md:py-24">
          <div className="space-y-8">
            {PROJECTS.map((project) => (
              <article
                key={project.title}
                className="surface-card rounded-lg overflow-hidden"
              >
                <div className="aspect-video bg-base-alt relative overflow-hidden">
                  <Image
                    src={project.image}
                    alt={project.alt}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 80vw"
                    priority
                  />
                </div>

                <div className="p-6 md:p-8">
                  <div className="flex flex-wrap gap-2 mb-4">
                    {project.services.map((s) => (
                      <span
                        key={s}
                        className="text-xs font-medium px-3 py-1 rounded-full bg-accent/10 text-accent"
                      >
                        {s}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-2xl font-bold text-zinc-900">
                      {project.title}
                    </h2>
                    <span className="text-xs text-zinc-500">{project.date}</span>
                  </div>

                  <p className="text-sm text-zinc-500">{project.client}</p>
                  <p className="mt-4 text-[1rem] text-zinc-600 leading-relaxed">
                    {project.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-base">
        <div className="mx-auto max-w-3xl px-4 md:px-8 py-16 md:py-24 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
            Want to see work relevant to your project?
          </h2>
          <p className="mt-6 text-lg text-zinc-400 leading-relaxed">
            Contact us and we can share examples and references specific to
            your event type or industry.
          </p>
          <div className="mt-8">
            <Button href="/contact" variant="primary" size="lg" cta="work_request_examples" surface="section">
              Request Examples
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
