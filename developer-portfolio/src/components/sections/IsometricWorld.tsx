"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  Award,
  Briefcase,
  Code2,
  FolderKanban,
  Mail,
  RotateCcw,
  User,
  Wrench,
} from "lucide-react";
import { useState, type PointerEvent } from "react";
import { IsoBlock } from "@/components/ui/Scene3D";
import { cn } from "@/lib/utils";

type StationTone = "mint" | "coral" | "lavender";

interface StationDef {
  id: string;
  label: string;
  href: `#${string}`;
  tone: StationTone;
  x: number;
  y: number;
  path: string;
  iconKey:
    | "projects"
    | "contact"
    | "tools"
    | "about"
    | "skills"
    | "experience"
    | "achievements";
}

const STATIONS: readonly StationDef[] = [
  {
    id: "works",
    label: "WORKS",
    href: "#projects",
    tone: "mint",
    x: 205,
    y: 120,
    path: "M360 360 L360 265 L205 265 L205 185",
    iconKey: "projects",
  },
  {
    id: "contact",
    label: "CONTACT",
    href: "#contact",
    tone: "coral",
    x: 560,
    y: 185,
    path: "M360 360 L445 360 L445 185 L515 185",
    iconKey: "contact",
  },
  {
    id: "tools",
    label: "TOOLS",
    href: "#tools",
    tone: "lavender",
    x: 615,
    y: 410,
    path: "M360 360 L500 360 L500 410 L570 410",
    iconKey: "tools",
  },
  {
    id: "about",
    label: "ABOUT ME",
    href: "#about",
    tone: "mint",
    x: 535,
    y: 590,
    path: "M360 360 L425 360 L425 590 L495 590",
    iconKey: "about",
  },
  {
    id: "skills",
    label: "SKILLS",
    href: "#skills",
    tone: "lavender",
    x: 320,
    y: 610,
    path: "M360 360 L360 515 L320 515 L320 570",
    iconKey: "skills",
  },
  {
    id: "experience",
    label: "EXPERIENCE",
    href: "#experience",
    tone: "coral",
    x: 130,
    y: 540,
    path: "M360 360 L240 360 L240 540 L175 540",
    iconKey: "experience",
  },
  {
    id: "achievements",
    label: "AWARDS",
    href: "#achievements",
    tone: "mint",
    x: 105,
    y: 315,
    path: "M360 360 L200 360 L200 315 L150 315",
    iconKey: "achievements",
  },
];

function StationIcon({ iconKey }: { iconKey: StationDef["iconKey"] }) {
  switch (iconKey) {
    case "projects":
      return <FolderKanban className="size-3.5" aria-hidden="true" />;
    case "contact":
      return <Mail className="size-3.5" aria-hidden="true" />;
    case "tools":
      return <Wrench className="size-3.5" aria-hidden="true" />;
    case "about":
      return <User className="size-3.5" aria-hidden="true" />;
    case "skills":
      return <Code2 className="size-3.5" aria-hidden="true" />;
    case "experience":
      return <Briefcase className="size-3.5" aria-hidden="true" />;
    case "achievements":
      return <Award className="size-3.5" aria-hidden="true" />;
  }
}

const STROKE_COLORS: Record<StationTone, string> = {
  mint: "var(--accent)",
  coral: "var(--coral)",
  lavender: "var(--lavender)",
};

const LABEL_COLORS: Record<StationTone, string> = {
  mint: "text-accent-text border-accent-text/40 bg-card/90",
  coral: "text-coral-text border-coral-text/40 bg-card/90",
  lavender: "text-lavender-text border-lavender-text/40 bg-card/90",
};

const PAD_GLOW: Record<StationTone, string> = {
  mint: "glow-platform-mint border-accent bg-accent/15",
  coral: "glow-platform-coral border-coral bg-coral/15",
  lavender: "glow-platform-lavender border-lavender bg-lavender/15",
};

export interface IsometricWorldProps {
  initials: string;
}

export function IsometricWorld({ initials }: IsometricWorldProps) {
  const prefersReduced = useReducedMotion();
  const [activeId, setActiveId] = useState<string>("works");
  const [hasInteracted, setHasInteracted] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 120, damping: 24, mass: 0.7 });
  const smoothY = useSpring(mouseY, { stiffness: 120, damping: 24, mass: 0.7 });

  const rotateX = useTransform(smoothY, [-1, 1], [63, 52]);
  const rotateZ = useTransform(smoothX, [-1, 1], [-48, -36]);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouseX.set(nx);
    mouseY.set(ny);
    if (!hasInteracted) setHasInteracted(true);
  };

  const resetOrbit = () => {
    mouseX.set(0);
    mouseY.set(0);
    setHasInteracted(false);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={resetOrbit}
      className="relative w-full select-none"
    >
      {/* Interactive 3D Viewport Frame */}
      <div className="scene-perspective relative flex h-[340px] w-full items-center justify-center overflow-hidden rounded-[2rem] border border-border-default bg-canvas/85 sm:h-[460px] md:h-[520px] lg:h-[560px]">
        {/* Deep ambient glow layers */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[12%] left-1/2 -z-10 size-72 -translate-x-1/2 rounded-full blur-[95px]"
          style={{ backgroundColor: "var(--mesh-mint)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[10%] bottom-[16%] -z-10 size-60 rounded-full blur-[95px]"
          style={{ backgroundColor: "var(--mesh-coral)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[12%] left-[12%] -z-10 size-60 rounded-full blur-[95px]"
          style={{ backgroundColor: "var(--mesh-lavender)" }}
        />

        {/* Subtle HUD status strip inside stage */}
        <div className="pointer-events-none absolute top-4 left-4 z-20 flex items-center gap-2 font-mono text-[0.65rem] font-medium tracking-[0.12em] text-ink-muted uppercase">
          <span
            className="size-1.5 rounded-full bg-accent-text dark:bg-accent"
            aria-hidden="true"
          />
          <span>ISO // 3D DECK</span>
        </div>

        <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2">
          {hasInteracted ? (
            <button
              type="button"
              onClick={resetOrbit}
              aria-label="Reset 3D camera angle"
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-card/85 px-2.5 py-1 font-mono text-[0.65rem] font-medium text-ink transition-colors hover:border-accent-text hover:text-accent-text"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>RESET</span>
            </button>
          ) : null}
          <span className="pointer-events-none rounded-lg border border-border-default bg-card/80 px-2.5 py-1 font-mono text-[0.65rem] font-semibold tracking-[0.08em] text-ink-secondary">
            3D <span className="text-accent-text">60</span>
          </span>
        </div>

        <div className="pointer-events-none absolute bottom-3.5 left-4 z-20 hidden items-center gap-2 font-mono text-[0.65rem] tracking-[0.1em] text-ink-muted uppercase sm:flex">
          <span className="inline-block size-2 rounded-xs border border-accent-text bg-accent-subtle" />
          <span>Move cursor to orbit · Click node to jump</span>
        </div>

        {/* Scaled Isometric World Plane */}
        <div className="preserve-3d scale-[0.44] sm:scale-[0.62] md:scale-[0.72] lg:scale-[0.76] xl:scale-[0.82]">
          <motion.div
            style={
              prefersReduced
                ? { transform: "rotateX(58deg) rotateZ(-42deg)" }
                : {
                    rotateX,
                    rotateZ,
                    transformStyle: "preserve-3d",
                  }
            }
            className="preserve-3d relative size-[720px]"
          >
            {/* Isometric Grid Floor & Node Dots */}
            <div
              aria-hidden="true"
              className="iso-grid-floor absolute inset-0 rounded-3xl border border-border-default/70 bg-surface/65 [mask-image:radial-gradient(ellipse_78%_78%_at_50%_50%,#000_55%,transparent_100%)]"
            />
            <div
              aria-hidden="true"
              className="iso-dot-nodes absolute inset-0 [mask-image:radial-gradient(ellipse_75%_75%_at_50%_50%,#000_55%,transparent_100%)]"
            />

            {/* Glowing Circuit Traces SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 720 720"
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{ transform: "translateZ(2px)" }}
            >
              {STATIONS.map((station) => {
                const isActive = activeId === station.id;
                const stroke = STROKE_COLORS[station.tone];
                return (
                  <g key={station.id}>
                    <path
                      d={station.path}
                      fill="none"
                      stroke={stroke}
                      strokeOpacity={isActive ? 0.55 : 0.22}
                      strokeWidth={isActive ? 3 : 1.75}
                      strokeLinejoin="round"
                    />
                    <path
                      d={station.path}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isActive ? 3.2 : 2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="circuit-flow"
                      style={{ opacity: isActive ? 1 : 0.7 }}
                    />
                  </g>
                );
              })}
            </svg>

            {/* CENTRAL CORE HUB */}
            <div
              className="preserve-3d absolute top-[360px] left-[360px] -translate-x-1/2 -translate-y-1/2"
              style={{ transform: "translate(-50%, -50%) translateZ(4px)" }}
            >
              {/* Glowing base pad */}
              <div className="glow-platform-mint flex size-[116px] items-center justify-center rounded-2xl border bg-accent/10">
                <div className="preserve-3d -translate-y-0">
                  <IsoBlock
                    width={66}
                    depth={66}
                    height={30}
                    topClassName="border-2 border-accent bg-card flex items-center justify-center"
                    leftClassName="border border-accent/60 bg-accent-subtle"
                    rightClassName="border border-accent/40 bg-surface"
                  >
                    <span className="font-display text-xl font-bold tracking-[-0.04em] text-accent-text">
                      {initials}
                    </span>
                  </IsoBlock>
                </div>
              </div>
              {/* Floating halo pulse ring */}
              <motion.div
                aria-hidden="true"
                animate={
                  prefersReduced
                    ? undefined
                    : { z: [46, 58, 46], opacity: [0.45, 0.9, 0.45] }
                }
                transition={{
                  duration: 3.4,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: "easeInOut",
                }}
                className="pointer-events-none absolute top-1/2 left-1/2 size-[84px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-accent"
                style={{ transform: "translate(-50%, -50%) translateZ(50px)" }}
              />
            </div>

            {/* 1. WORKS / PROJECTS — Glowing Mint Monolith Cluster */}
            <a
              href="#projects"
              onMouseEnter={() => setActiveId("works")}
              onFocus={() => setActiveId("works")}
              aria-label="Jump to Projects section"
              className="preserve-3d group absolute top-[120px] left-[205px] -translate-x-1/2 -translate-y-1/2 outline-none"
            >
              <div
                className={cn(
                  "preserve-3d relative flex size-[170px] items-center justify-center rounded-2xl border-2 transition-transform duration-300 group-hover:scale-[1.04]",
                  activeId === "works"
                    ? "glow-platform-mint border-accent bg-accent/25"
                    : "border-accent/60 bg-accent/15",
                )}
              >
                {/* 6 Extruded server towers */}
                <div className="preserve-3d grid grid-cols-3 gap-3">
                  {[62, 86, 54, 72, 96, 66].map((h, idx) => (
                    <div
                      key={idx}
                      className="preserve-3d transition-transform duration-300 group-hover:[transform:translateZ(10px)]"
                    >
                      <IsoBlock
                        width={26}
                        depth={26}
                        height={h}
                        topClassName={
                          idx === 4
                            ? "border border-accent bg-accent"
                            : "border border-accent/70 bg-card"
                        }
                        leftClassName="border border-border-strong bg-surface"
                        rightClassName="border border-border-default bg-canvas"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <span
                className={cn(
                  "hud-bracket absolute -bottom-10 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 font-mono text-xs font-bold tracking-[0.14em] uppercase transition-transform duration-300 group-hover:scale-110",
                  LABEL_COLORS.mint,
                )}
                style={{
                  transform:
                    "translate(-50%, 0) translateZ(105px) rotateZ(42deg) rotateX(-58deg)",
                }}
              >
                <StationIcon iconKey="projects" />
                <span>WORKS</span>
              </span>
            </a>

            {/* 2. CONTACT — Coral Radar Beacon Station */}
            <a
              href="#contact"
              onMouseEnter={() => setActiveId("contact")}
              onFocus={() => setActiveId("contact")}
              aria-label="Jump to Contact section"
              className="preserve-3d group absolute top-[185px] left-[560px] -translate-x-1/2 -translate-y-1/2 outline-none"
            >
              <div
                className={cn(
                  "preserve-3d flex size-[96px] items-center justify-center rounded-full border transition-transform duration-300 group-hover:scale-110",
                  activeId === "contact"
                    ? PAD_GLOW.coral
                    : "border-coral/50 bg-coral/10",
                )}
              >
                <IsoBlock
                  width={42}
                  depth={42}
                  height={48}
                  topClassName="rounded-full border-2 border-coral bg-card flex items-center justify-center"
                  leftClassName="border border-coral/60 bg-coral-subtle"
                  rightClassName="border border-coral/40 bg-surface"
                >
                  <span className="size-3 rounded-full bg-coral shadow-[0_0_16px_var(--coral)]" />
                </IsoBlock>
              </div>
              <span
                className={cn(
                  "hud-bracket absolute -bottom-9 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3 py-1 font-mono text-[0.7rem] font-bold tracking-[0.12em] uppercase",
                  LABEL_COLORS.coral,
                )}
                style={{
                  transform:
                    "translate(-50%, 0) translateZ(72px) rotateZ(42deg) rotateX(-58deg)",
                }}
              >
                <StationIcon iconKey="contact" />
                <span>CONTACT</span>
              </span>
            </a>

            {/* 3. TOOLS — Lavender Dev Rig Tower */}
            <a
              href="#tools"
              onMouseEnter={() => setActiveId("tools")}
              onFocus={() => setActiveId("tools")}
              aria-label="Jump to Tools section"
              className="preserve-3d group absolute top-[410px] left-[615px] -translate-x-1/2 -translate-y-1/2 outline-none"
            >
              <div
                className={cn(
                  "preserve-3d flex size-[92px] items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-110",
                  activeId === "tools"
                    ? PAD_GLOW.lavender
                    : "border-lavender/50 bg-lavender/10",
                )}
              >
                <IsoBlock
                  width={46}
                  depth={36}
                  height={46}
                  topClassName="border border-lavender bg-card flex items-center justify-center"
                  leftClassName="border border-lavender/60 bg-lavender-subtle"
                  rightClassName="border border-border-default bg-surface"
                >
                  <Wrench
                    className="size-4 text-lavender-text"
                    aria-hidden="true"
                  />
                </IsoBlock>
              </div>
              <span
                className={cn(
                  "hud-bracket absolute -bottom-9 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3 py-1 font-mono text-[0.7rem] font-bold tracking-[0.12em] uppercase",
                  LABEL_COLORS.lavender,
                )}
                style={{
                  transform:
                    "translate(-50%, 0) translateZ(72px) rotateZ(42deg) rotateX(-58deg)",
                }}
              >
                <StationIcon iconKey="tools" />
                <span>TOOLS</span>
              </span>
            </a>

            {/* 4. ABOUT ME — Mint Profile Monolith */}
            <a
              href="#about"
              onMouseEnter={() => setActiveId("about")}
              onFocus={() => setActiveId("about")}
              aria-label="Jump to About Me section"
              className="preserve-3d group absolute top-[590px] left-[535px] -translate-x-1/2 -translate-y-1/2 outline-none"
            >
              <div
                className={cn(
                  "preserve-3d flex size-[94px] items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-110",
                  activeId === "about"
                    ? PAD_GLOW.mint
                    : "border-accent/50 bg-accent/10",
                )}
              >
                <IsoBlock
                  width={44}
                  depth={44}
                  height={42}
                  topClassName="border border-accent bg-card flex items-center justify-center"
                  leftClassName="border border-accent/60 bg-accent-subtle"
                  rightClassName="border border-border-default bg-surface"
                >
                  <User
                    className="size-4 text-accent-text"
                    aria-hidden="true"
                  />
                </IsoBlock>
              </div>
              <span
                className={cn(
                  "hud-bracket absolute -bottom-9 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3 py-1 font-mono text-[0.7rem] font-bold tracking-[0.12em] uppercase",
                  LABEL_COLORS.mint,
                )}
                style={{
                  transform:
                    "translate(-50%, 0) translateZ(68px) rotateZ(42deg) rotateX(-58deg)",
                }}
              >
                <StationIcon iconKey="about" />
                <span>ABOUT ME</span>
              </span>
            </a>

            {/* 5. SKILLS — Stacked Tri-Accent Cubes */}
            <a
              href="#skills"
              onMouseEnter={() => setActiveId("skills")}
              onFocus={() => setActiveId("skills")}
              aria-label="Jump to Skills section"
              className="preserve-3d group absolute top-[610px] left-[320px] -translate-x-1/2 -translate-y-1/2 outline-none"
            >
              <div
                className={cn(
                  "preserve-3d flex size-[98px] items-center justify-center gap-2 rounded-2xl border transition-transform duration-300 group-hover:scale-110",
                  activeId === "skills"
                    ? PAD_GLOW.lavender
                    : "border-lavender/50 bg-lavender/10",
                )}
              >
                <IsoBlock
                  width={24}
                  depth={24}
                  height={28}
                  topClassName="border border-accent bg-accent/85"
                  leftClassName="border border-border-strong bg-surface"
                  rightClassName="border border-border-default bg-canvas"
                />
                <IsoBlock
                  width={24}
                  depth={24}
                  height={44}
                  topClassName="border border-lavender bg-lavender/85"
                  leftClassName="border border-border-strong bg-surface"
                  rightClassName="border border-border-default bg-canvas"
                />
                <IsoBlock
                  width={24}
                  depth={24}
                  height={34}
                  topClassName="border border-coral bg-coral/85"
                  leftClassName="border border-border-strong bg-surface"
                  rightClassName="border border-border-default bg-canvas"
                />
              </div>
              <span
                className={cn(
                  "hud-bracket absolute -bottom-9 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3 py-1 font-mono text-[0.7rem] font-bold tracking-[0.12em] uppercase",
                  LABEL_COLORS.lavender,
                )}
                style={{
                  transform:
                    "translate(-50%, 0) translateZ(72px) rotateZ(42deg) rotateX(-58deg)",
                }}
              >
                <StationIcon iconKey="skills" />
                <span>SKILLS</span>
              </span>
            </a>

            {/* 6. EXPERIENCE — Coral Timeline Console */}
            <a
              href="#experience"
              onMouseEnter={() => setActiveId("experience")}
              onFocus={() => setActiveId("experience")}
              aria-label="Jump to Experience section"
              className="preserve-3d group absolute top-[540px] left-[130px] -translate-x-1/2 -translate-y-1/2 outline-none"
            >
              <div
                className={cn(
                  "preserve-3d flex size-[98px] items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-110",
                  activeId === "experience"
                    ? PAD_GLOW.coral
                    : "border-coral/50 bg-coral/10",
                )}
              >
                <IsoBlock
                  width={52}
                  depth={38}
                  height={38}
                  topClassName="border border-coral bg-card flex items-center justify-center"
                  leftClassName="border border-coral/60 bg-coral-subtle"
                  rightClassName="border border-border-default bg-surface"
                >
                  <Briefcase
                    className="size-4 text-coral-text"
                    aria-hidden="true"
                  />
                </IsoBlock>
              </div>
              <span
                className={cn(
                  "hud-bracket absolute -bottom-9 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3 py-1 font-mono text-[0.7rem] font-bold tracking-[0.12em] uppercase",
                  LABEL_COLORS.coral,
                )}
                style={{
                  transform:
                    "translate(-50%, 0) translateZ(66px) rotateZ(42deg) rotateX(-58deg)",
                }}
              >
                <StationIcon iconKey="experience" />
                <span>EXPERIENCE</span>
              </span>
            </a>

            {/* 7. ACHIEVEMENTS — Mint Trophy Ring */}
            <a
              href="#achievements"
              onMouseEnter={() => setActiveId("achievements")}
              onFocus={() => setActiveId("achievements")}
              aria-label="Jump to Achievements section"
              className="preserve-3d group absolute top-[315px] left-[105px] -translate-x-1/2 -translate-y-1/2 outline-none"
            >
              <div
                className={cn(
                  "preserve-3d flex size-[90px] items-center justify-center rounded-full border transition-transform duration-300 group-hover:scale-110",
                  activeId === "achievements"
                    ? PAD_GLOW.mint
                    : "border-accent/50 bg-accent/10",
                )}
              >
                <IsoBlock
                  width={40}
                  depth={40}
                  height={40}
                  topClassName="rounded-full border-2 border-accent bg-card flex items-center justify-center"
                  leftClassName="border border-accent/60 bg-accent-subtle"
                  rightClassName="border border-border-default bg-surface"
                >
                  <Award
                    className="size-4 text-accent-text"
                    aria-hidden="true"
                  />
                </IsoBlock>
              </div>
              <span
                className={cn(
                  "hud-bracket absolute -bottom-9 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap px-3 py-1 font-mono text-[0.7rem] font-bold tracking-[0.12em] uppercase",
                  LABEL_COLORS.mint,
                )}
                style={{
                  transform:
                    "translate(-50%, 0) translateZ(66px) rotateZ(42deg) rotateX(-58deg)",
                }}
              >
                <StationIcon iconKey="achievements" />
                <span>AWARDS</span>
              </span>
            </a>
          </motion.div>
        </div>
      </div>

      {/* Touch-friendly 3D quick-jump station rail */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:hidden">
        {STATIONS.map((station) => (
          <a
            key={station.id}
            href={station.href}
            className={cn(
              "slab-3d inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border-default bg-card px-3.5 py-2 font-mono text-[0.6875rem] font-semibold tracking-[0.08em] text-ink transition-colors hover:border-accent-text",
            )}
          >
            <StationIcon iconKey={station.iconKey} />
            <span>{station.label}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
