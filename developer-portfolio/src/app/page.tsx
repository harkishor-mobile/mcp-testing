export default function HomePage() {
  return (
    <main
      id="main-content"
      className="grid min-h-screen place-items-center bg-zinc-50 p-6 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50"
    >
      <section
        className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900"
        aria-labelledby="portfolio-heading"
      >
        <p className="mb-3 font-mono text-xs tracking-widest text-blue-600 uppercase dark:text-blue-400">
          DP-003 · MCPTE-13
        </p>
        <h1
          id="portfolio-heading"
          className="mb-3 text-3xl leading-tight font-bold tracking-tight"
        >
          Developer Portfolio
        </h1>
        <p className="mb-5 text-zinc-600 dark:text-zinc-300">
          Reusable folder structure, strict TypeScript interfaces, placeholder
          data modules, fonts, and base application layout are configured.
        </p>
        <ul className="grid gap-1.5 border-t border-zinc-200 pt-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
          <li>Architecture: app, components, data, lib, types</li>
          <li>Typography: Inter &amp; JetBrains Mono via next/font/google</li>
          <li>Accessibility: Skip-to-main-content link wired</li>
        </ul>
      </section>
    </main>
  );
}
