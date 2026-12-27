import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, Crown, Dices, Gamepad2, Monitor, Smartphone, Trophy, Users } from 'lucide-react'

export const Route = createFileRoute('/regler')({
  head: () => ({
    meta: [
      { title: 'Officielle spilleregler · Borgerspillet' },
      { name: 'description', content: 'De komplette officielle spilleregler til Borgerspillet.' },
    ],
  }),
  component: RulesPage,
})

const ageRules = [
  ['Under 10 år', '2 svarmuligheder: det rigtige og ét tilfældigt forkert svar.'],
  ['10–14 år', '3 svarmuligheder.'],
  ['15+ år', 'Alle 4 svarmuligheder.'],
]

function RulesPage() {
  return (
    <main className="min-h-dvh bg-[#fff8e7] px-5 py-7 text-[#102a43] md:px-10 md:py-10">
      <nav className="mx-auto flex max-w-5xl items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-serif text-xl font-bold"><Gamepad2 />BORGERSPILLET</Link>
        <Link to="/" className="flex items-center gap-2 rounded-full border-2 border-[#102a43] bg-[#fffdf7] px-4 py-2 text-sm font-bold transition hover:-translate-y-0.5"><ArrowLeft className="size-4" />Forside</Link>
      </nav>

      <article className="mx-auto max-w-5xl pb-20 pt-14">
        <aside className="mb-8 flex flex-col gap-4 rounded-3xl border-2 border-[#102a43] bg-[#ffd166] p-6 shadow-[6px_6px_0_#102a43] sm:flex-row sm:items-center sm:justify-between"><div><p className="font-mono text-xs font-bold uppercase tracking-[.18em] text-[#ef476f]">Støt fællesskabet</p><p className="mt-1 text-lg font-bold">Vi modtager gerne donationer til udvikling og drift af Borgerspillet.</p></div><div className="shrink-0 rounded-2xl bg-[#102a43] px-6 py-4 text-center text-[#fff8e7]"><span className="block text-xs font-bold uppercase tracking-widest">MobilePay</span><strong className="mt-1 block font-mono text-2xl tracking-[.14em]">3789LT</strong></div></aside>
        <header className="border-b-2 border-[#102a43] pb-10">
          <p className="font-mono text-sm font-bold uppercase tracking-[.2em] text-[#ef476f]">Officielle spilleregler</p>
          <h1 className="mt-4 max-w-4xl font-serif text-5xl font-bold leading-tight md:text-7xl">Sådan spiller I Borgerspillet</h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-[#52667a]">Borgerspillet kombinerer det sociale nærvær fra et fysisk brætspil med dynamikken fra digitale skærme. I dyster i hverdagens regler, paragraffer og normer. En fælles storskærm styrer spillet, mens alle svarer på deres egen smartphone.</p>
        </header>

        <section className="grid gap-5 py-10 md:grid-cols-3">
          <Requirement icon={Dices} title="Brætspil">Et fysisk spillebræt, fx et klassisk Trivial Pursuit-bræt, med brikker, seks oste til hver spiller og en terning.</Requirement>
          <Requirement icon={Monitor} title="Fælles skærm">En storskærm, computer eller tablet med værtsskærmen til spørgsmål og styring.</Requirement>
          <Requirement icon={Smartphone} title="Telefoner">En smartphone med internetadgang til hver spiller.</Requirement>
        </section>

        <RuleSection number="01" title="Forberedelse & handicap">
          <ul>
            <li>Værten åbner værtsskærmen. Spillerne scanner QR-koden eller indtaster spilkoden og registrerer navn og fødselsdato.</li>
            <li>Værten vælger minimumskravet af betting-point for at kunne vinde. Standard er 10 point.</li>
            <li>Værten kan vælge en kommune til lokale spørgsmål.</li>
          </ul>
          <div className="mt-6 grid gap-3 md:grid-cols-3">{ageRules.map(([age, rule]) => <div key={age} className="rounded-2xl border-2 border-[#102a43] bg-[#fffdf7] p-5 shadow-[4px_4px_0_#102a43]"><strong className="text-[#ef476f]">{age}</strong><p className="mt-2 text-sm leading-6">{rule}</p></div>)}</div>
        </RuleSection>

        <RuleSection number="02" title="Spillets gang">
          <ol>
            <li><strong>Slå og flyt:</strong> Den aktive spiller slår den fysiske terning, flytter sin brik og lander på et kategorifelt. Værten vælger kategorien på storskærmen.</li>
            <li><strong>Procent-gættet:</strong> Spørgsmålet vises uden svarmuligheder. Alle vurderer, hvor mange procent af gruppen der svarer rigtigt.</li>
            <li><strong>Svarfasen:</strong> Når alle har gættet, afsløres svarmulighederne. Alle afgiver deres endelige svar på telefonen.</li>
            <li><strong>Betting-point:</strong> Alle, der rammer den præcise andel rigtige svar, får 1 digitalt betting-point — uanset hvis tur det er.</li>
          </ol>
        </RuleSection>

        <RuleSection number="03" title="Felter, tur og oste">
          <div className="grid gap-4 md:grid-cols-2">
            <ResultCard title="Almindeligt felt" color="bg-[#06d6a0]">Svarer den aktive spiller rigtigt, må spilleren slå igen og fortsætte turen. Ved forkert svar går turen videre.</ResultCard>
            <ResultCard title="Bonusfelt" color="bg-[#ffd166]">Svarer den aktive spiller rigtigt på et kategori-hovedkvarter, modtager spilleren en ost i kategoriens farve og må slå igen.</ResultCard>
          </div>
        </RuleSection>

        <RuleSection number="04" title="Vejen til midten">
          <p>For at få en vinderchance i midten skal den aktive spiller opfylde begge krav:</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <ResultCard title="Alle seks oste" color="bg-[#ef476f]">Én ost i hver kategorifarve skal være samlet på den fysiske spillebrik.</ResultCard>
            <ResultCard title="Nok betting-point" color="bg-[#118ab2]">Spilleren skal have mindst det pointkrav, værten valgte ved spillets start.</ResultCard>
          </div>
          <p className="mt-5 text-[#52667a]">Har spilleren alle oste, men ikke nok betting-point, fungerer midterfeltet som et almindeligt felt, indtil pointkravet er nået.</p>
        </RuleSection>

        <RuleSection number="05" title="Finalen i centeret">
          <ol>
            <li>Spilleren slår den fysiske terning. Antallet af øjne er det præcise antal spørgsmål, der skal besvares rigtigt i træk.</li>
            <li>Før hvert finalespørgsmål drejer værten det digitale lykkehjul, som vælger en tilfældig kategori.</li>
            <li>De andre spillere fortsætter med at gætte procenter og kan stadig optjene betting-point.</li>
            <li>Ét forkert svar afslutter straks centerforsøget og turen.</li>
            <li>Besvares alle finalespørgsmål korrekt, er Borgerspillet vundet.</li>
          </ol>
          <div className="mt-8 rounded-3xl bg-[#102a43] p-7 text-[#fff8e7] md:flex md:items-center md:gap-7"><Trophy className="mb-4 size-14 text-[#ffd166] md:mb-0" /><div><h2 className="font-serif text-3xl font-bold">Klar til at blive årets borger?</h2><p className="mt-2 text-[#b8c7d9]">Saml seks oste, nå pointkravet og klar terningens antal spørgsmål i centeret.</p></div></div>
          <div className="mt-6 rounded-2xl border-2 border-[#102a43] bg-[#ef476f] p-5 text-center font-bold text-[#fff8e7]">Støt udvikling og drift via MobilePay: <span className="ml-2 font-mono text-xl tracking-wider">3789LT</span></div>
        </RuleSection>
      </article>
    </main>
  )
}

function Requirement({ icon: Icon, title, children }: { icon: typeof Dices; title: string; children: React.ReactNode }) {
  return <div className="rounded-2xl bg-[#102a43] p-6 text-[#fff8e7]"><Icon className="size-8 text-[#ffd166]" /><h2 className="mt-5 font-serif text-2xl font-bold">{title}</h2><p className="mt-2 text-sm leading-6 text-[#b8c7d9]">{children}</p></div>
}

function RuleSection({ number, title, children }: { number: string; title: string; children: React.ReactNode }) {
  return <section className="border-t-2 border-[#102a43] py-10"><div className="mb-7 flex items-center gap-4"><span className="font-mono text-sm font-bold text-[#ef476f]">{number}</span><h2 className="font-serif text-3xl font-bold md:text-4xl">{title}</h2></div><div className="space-y-4 leading-7 [&_li]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6">{children}</div></section>
}

function ResultCard({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border-2 border-[#102a43] bg-[#fffdf7] p-5"><span className={`${color} inline-flex rounded-full px-3 py-1 text-sm font-bold`}>{title}</span><p className="mt-4 leading-7">{children}</p></div>
}
