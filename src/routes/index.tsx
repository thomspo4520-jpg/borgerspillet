import { createFileRoute, Link } from '@tanstack/react-router'
import { BookOpen, MonitorPlay, Smartphone } from 'lucide-react'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'Borgerspillet · Hvor godt kender du livet som borger?' },
      {
        name: 'description',
        content:
          'Gør jer klogere på hverdagens paragraffer. Saml holdet omkring brættet, brug mobilen til at svare, og find ud af, hvem der fortjener at vinde Borgerspillet.',
      },
    ],
  }),
  component: Index,
})

function Index() {
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[#fff8e7] text-[#102a43]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[#ef476f]/20"
      />

      <div className="relative mx-auto flex min-h-dvh max-w-6xl flex-col px-6 py-6 md:px-10 md:py-8">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2.5 font-serif text-xl font-bold tracking-wide">
            <img src="/favicon.svg" alt="Borgerspillet" className="size-8 rounded-lg" />
            <span>BORGERSPILLET</span>
          </Link>
          <p className="hidden font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#52667a] sm:block">
            Hele Danmark spiller med
          </p>
        </header>

        <section className="my-auto grid items-center gap-12 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <p className="mb-5 font-mono text-xs font-bold uppercase tracking-[0.22em] text-[#ef476f]">
              Viden · Mod · Fællesskab
            </p>
            <h1 className="font-serif text-5xl font-bold leading-[1.02] sm:text-6xl md:text-7xl">
              Hvor godt kender du livet som borger?
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#52667a]">
              Gør jer klogere på hverdagens paragraffer. Saml holdet omkring brættet, brug mobilen til at svare, og find ud af, hvem der fortjener at vinde Borgerspillet — alle kan være med.
            </p>

            <div className="mt-8 max-w-md space-y-4">
              <div className="rounded-2xl border-2 border-[#102a43] bg-[#ffd166] p-4 text-sm font-bold leading-snug shadow-[4px_4px_0_#102a43]">
                Spiller I med bræt, skal I bruge en spilleplade og brikker fra et aflagt Trivial Pursuit-spil. I kan også vælge at spille helt uden bræt.
              </div>

              <div className="rounded-2xl border-2 border-[#102a43] bg-[#ef476f] p-5 text-[#fffdf7] shadow-[4px_4px_0_#102a43]">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#fff8e7]/90">
                  Hjælp Borgerspillet videre
                </p>
                <p className="mt-1 text-base font-bold">Støt udvikling og drift via MobilePay</p>
                <p className="mt-2 font-mono text-2xl font-bold tracking-[0.16em]">3789LT</p>
              </div>
            </div>
          </div>

          <nav aria-label="Spilmuligheder" className="grid gap-4">
            <Link
              to="/uden-braet"
              className="group flex items-center gap-4 rounded-2xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#102a43]"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#ffd166] text-[#102a43]">
                <img src="/favicon.svg" alt="" className="size-8 rounded-md" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-bold">Spil uden bræt</h2>
                <p className="text-sm text-[#52667a]">Del jer i hold, læs højt og dyst om point på én skærm.</p>
              </div>
            </Link>

            <Link
              to="/host"
              className="group flex items-center gap-4 rounded-2xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#102a43]"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#ef476f] text-[#fffdf7]">
                <MonitorPlay className="size-6" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-bold">Værtsskærm</h2>
                <p className="text-sm text-[#52667a]">Start spillet med brættet, vælg kategorier og styr runderne.</p>
              </div>
            </Link>

            <Link
              to="/player"
              className="group flex items-center gap-4 rounded-2xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#102a43]"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#06d6a0] text-[#102a43]">
                <Smartphone className="size-6" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-bold">Spillerskærm</h2>
                <p className="text-sm text-[#52667a]">Deltag fra mobilen, sats og svar i realtid.</p>
              </div>
            </Link>

            <Link
              to="/regler"
              className="group flex items-center gap-4 rounded-2xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#102a43]"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#ffd166] text-[#102a43]">
                <BookOpen className="size-6" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-bold">Spilleregler</h2>
                <p className="text-sm text-[#52667a]">Læs de officielle regler, handicap og vinderkrav.</p>
              </div>
            </Link>
          </nav>
        </section>
      </div>
    </main>
  )
}
