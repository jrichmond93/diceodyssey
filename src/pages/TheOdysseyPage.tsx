import { Link } from 'react-router-dom'

const sectionLinks = [
  { href: '#overview', label: 'Plot overview' },
  { href: '#adventures', label: 'Famous adventures' },
  { href: '#characters', label: 'Major characters' },
  { href: '#themes', label: 'Themes and symbols' },
  { href: '#legacy', label: 'Literary influence' },
  { href: '#questions', label: 'Study questions' },
] as const

const articleHeadingClass = 'text-2xl font-bold text-cyan-100 md:text-3xl'
const articleSubheadingClass = 'text-xl font-semibold text-slate-100'
const paragraphClass = 'leading-7 text-slate-300'

export function TheOdysseyPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">
      <article className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950/75 shadow-2xl shadow-cyan-950/20">
        <header className="relative isolate overflow-hidden border-b border-slate-700">
          <img
            src="/assets/odyssey/epic.jpg"
            alt="Odysseus sailing through the mythic world of Homer's Odyssey"
            className="absolute inset-0 -z-20 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950 via-slate-950/90 to-cyan-950/60" />
          <div className="p-5 md:p-10">
            <nav aria-label="Breadcrumb" className="text-sm text-slate-300">
              <Link to="/" className="hover:text-cyan-200 hover:underline">Home</Link>
              <span className="px-2 text-slate-500" aria-hidden="true">/</span>
              <span aria-current="page">The Odyssey</span>
            </nav>
            <p className="mt-8 text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">
              Ancient Greek literature guide
            </p>
            <h1 className="mt-3 max-w-4xl text-4xl font-black tracking-tight text-white md:text-6xl">
              The Odyssey: A Journey Home and a Foundation of Western Literature
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-200 md:text-xl">
              Explore Homer&apos;s epic through its plot, major characters, unforgettable adventures, central themes,
              and nearly three thousand years of literary influence.
            </p>
          </div>
        </header>

        <div className="grid gap-8 p-5 md:p-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:p-10">
          <div className="min-w-0 space-y-12">
            <section id="introduction" aria-labelledby="introduction-heading" className="scroll-mt-6 space-y-5">
              <h2 id="introduction-heading" className={articleHeadingClass}>Why <cite>The Odyssey</cite> still matters</h2>
              <p className={paragraphClass}>
                <cite>The Odyssey</cite> is one of the oldest and most influential works in the Western literary
                tradition. Traditionally attributed to the ancient Greek poet Homer, the epic was probably composed
                in the late eighth or early seventh century BCE. It follows Odysseus, king of Ithaca, as he struggles
                to return home after the Trojan War. A journey that sounds simple takes ten years and brings monsters,
                gods, temptations, shipwrecks, hostile strangers, and devastating losses.
              </p>
              <p className={paragraphClass}>
                The poem began as an oral work meant to be performed aloud. Rhythm, repeated phrases, and familiar
                descriptions helped skilled performers preserve thousands of lines across generations. Epithets such
                as “rosy-fingered dawn” and repeated descriptions of resourceful Odysseus were therefore more than
                decoration: they were part of a sophisticated storytelling system.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ['Attributed to', 'Homer'],
                  ['Composed', 'c. 8th–7th century BCE'],
                  ['Central idea', 'The difficult journey home'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-cyan-900/70 bg-cyan-950/30 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">{label}</p>
                    <p className="mt-1 font-semibold text-slate-100">{value}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="overview" aria-labelledby="overview-heading" className="scroll-mt-6 space-y-5">
              <h2 id="overview-heading" className={articleHeadingClass}>Plot overview: war, wandering, and homecoming</h2>
              <p className={paragraphClass}>
                The story begins <em>in medias res</em>—in the middle of events. The Trojan War is over, and Odysseus
                has been absent from Ithaca for about twenty years: ten at war and ten trying to return. At home, his
                wife Penelope and son Telemachus must defend their household from arrogant suitors who consume the
                family&apos;s wealth and pressure Penelope to remarry.
              </p>

              <h3 className={articleSubheadingClass}>Telemachus searches for his father</h3>
              <p className={paragraphClass}>
                The opening books focus on Telemachus rather than Odysseus. Having grown up without his father, he is
                unsure how to confront the suitors occupying his home. Guided by Athena, he travels in search of news.
                His journey—often called the Telemachy—shows a young man developing courage, judgment, and a sense of
                responsibility.
              </p>

              <h3 className={articleSubheadingClass}>Odysseus tells the story of his wanderings</h3>
              <p className={paragraphClass}>
                Odysseus first appears on the island of the nymph Calypso. Though she offers comfort and even the
                possibility of immortality, he longs for Ithaca, his family, and his rightful place in the world.
                After leaving her island and surviving another shipwreck, he reaches the Phaeacians. There he narrates
                his earlier adventures—the famous sequence known as the{' '}
                <Link to="/odyssey/apologoi" className="font-semibold text-cyan-200 hover:underline">Apologoi</Link>.
              </p>

              <h3 className={articleSubheadingClass}>The return to Ithaca</h3>
              <p className={paragraphClass}>
                When Odysseus finally reaches Ithaca, Athena disguises him as an old beggar. Rather than immediately
                announcing himself, he studies his household and learns who has remained loyal. With Telemachus and a
                small group of allies, he defeats the suitors and restores control of his home. Yet arrival alone is
                not enough: after twenty years away, Odysseus must prove his identity and rebuild his relationships.
              </p>
            </section>

            <section id="adventures" aria-labelledby="adventures-heading" className="scroll-mt-6 space-y-5">
              <h2 id="adventures-heading" className={articleHeadingClass}>The Odyssey&apos;s most famous adventures</h2>
              <p className={paragraphClass}>
                The poem&apos;s fantastic episodes are exciting in their own right, but each also tests leadership,
                restraint, courage, loyalty, or judgment.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <h3 className="text-lg font-semibold text-cyan-100">Polyphemus the Cyclops</h3>
                  <p className="mt-2 leading-7 text-slate-300">
                    Trapped by a one-eyed giant, Odysseus escapes through intelligence rather than strength. He calls
                    himself “Nobody,” blinds Polyphemus, and hides beneath a sheep. But after escaping, pride drives
                    him to reveal his real name, allowing Polyphemus to ask Poseidon for vengeance.
                  </p>
                  <Link to="/odyssey/cyclops-polyphemus" className="mt-3 inline-flex font-semibold text-cyan-200 hover:underline">
                    Explore the Cyclops episode →
                  </Link>
                </section>
                <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <h3 className="text-lg font-semibold text-cyan-100">Circe and transformation</h3>
                  <p className="mt-2 leading-7 text-slate-300">
                    The enchantress Circe turns some of Odysseus&apos;s men into pigs. Odysseus resists her magic, wins
                    their release, and later receives her guidance. The episode combines danger and hospitality while
                    asking whether comfort can become another obstacle to homecoming.
                  </p>
                  <Link to="/odyssey/circes-island" className="mt-3 inline-flex font-semibold text-cyan-200 hover:underline">
                    Visit Circe&apos;s Island →
                  </Link>
                </section>
                <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <h3 className="text-lg font-semibold text-cyan-100">The Underworld and Tiresias</h3>
                  <p className="mt-2 leading-7 text-slate-300">
                    Odysseus journeys among the dead, where the prophet Tiresias warns him about the dangers ahead.
                    Encounters with his mother, fallen warriors, and legendary figures turn the adventure inward,
                    forcing him to confront grief, mortality, and the cost of war.
                  </p>
                  <Link to="/odyssey/underworld-tiresias" className="mt-3 inline-flex font-semibold text-cyan-200 hover:underline">
                    Descend into the Underworld →
                  </Link>
                </section>
                <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <h3 className="text-lg font-semibold text-cyan-100">Sirens, Scylla, and Charybdis</h3>
                  <p className="mt-2 leading-7 text-slate-300">
                    Odysseus hears the Sirens while tied to the mast as his crew block their ears with wax. He later
                    passes between the many-headed Scylla and the deadly whirlpool Charybdis, an impossible choice in
                    which leadership means accepting loss rather than finding a perfect outcome.
                  </p>
                  <Link to="/odyssey/sirens-scylla-charybdis" className="mt-3 inline-flex font-semibold text-cyan-200 hover:underline">
                    Navigate the monsters →
                  </Link>
                </section>
              </div>
              <p className={paragraphClass}>
                The crew&apos;s final disaster follows another failure of restraint. Despite clear warnings, they kill
                the sacred cattle of the sun god Helios. Zeus destroys their ship, leaving Odysseus as the only
                survivor. Divine hostility delays him, but pride, curiosity, disobedience, and poor decisions also
                shape the suffering of the journey.
              </p>
            </section>

            <section id="characters" aria-labelledby="characters-heading" className="scroll-mt-6 space-y-5">
              <h2 id="characters-heading" className={articleHeadingClass}>Major characters: Odysseus, Penelope, and Telemachus</h2>
              <h3 className={articleSubheadingClass}>Odysseus: a complicated hero</h3>
              <p className={paragraphClass}>
                Odysseus survives because he adapts. He can fight, lie, negotiate, endure humiliation, or wait. His
                heroism depends less on raw power than on intelligence, self-control, and persistence. Yet he is not a
                perfectly moral hero. The cleverness that saves him can become dishonesty; his confidence becomes
                pride; and his desire for justice can become terrible violence. Readers can admire his endurance while
                questioning his choices.
              </p>
              <h3 className={articleSubheadingClass}>Penelope: patience and strategic intelligence</h3>
              <p className={paragraphClass}>
                Penelope is far more than a passive wife who waits. She delays remarriage by promising to finish a
                burial cloth for Odysseus&apos;s father, weaving by day and secretly unraveling the work each night. Like
                Odysseus, she hides her intentions, tests others, and understands that appearances mislead.
              </p>
              <p className={paragraphClass}>
                She also tests the returned Odysseus by ordering that their marriage bed be moved. He reacts because
                he knows it cannot be moved: he built it around the trunk of a living olive tree. This private
                knowledge proves his identity. The rooted bed symbolizes the endurance of their marriage and the
                household they created together.
              </p>
              <h3 className={articleSubheadingClass}>Telemachus: growing into responsibility</h3>
              <p className={paragraphClass}>
                Telemachus begins uncertain and politically powerless. His search for Odysseus helps him claim a voice,
                form alliances, and act on behalf of his threatened household. His coming-of-age story parallels his
                father&apos;s return: both must discover how to occupy their proper place in Ithaca.
              </p>
            </section>

            <section id="themes" aria-labelledby="themes-heading" className="scroll-mt-6 space-y-5">
              <h2 id="themes-heading" className={articleHeadingClass}>Central themes and symbols in <cite>The Odyssey</cite></h2>
              <div className="space-y-6">
                <div>
                  <h3 className={articleSubheadingClass}>Home, identity, and belonging</h3>
                  <p className={`mt-2 ${paragraphClass}`}>
                    Home is not merely a building or location. It represents identity, family, memory, order, and
                    belonging. Odysseus is a warrior, but also a husband, father, king, and member of a community. His
                    return asks whether anyone can come home unchanged after years of violence, loss, and wandering.
                  </p>
                </div>
                <div>
                  <h3 className={articleSubheadingClass}>Hospitality, or <em>xenia</em></h3>
                  <p className={`mt-2 ${paragraphClass}`}>
                    Hospitality was a sacred relationship between host and guest. The Phaeacians welcome Odysseus,
                    hear his story, and help him home. Polyphemus violates hospitality by eating his guests. The
                    suitors abuse it by consuming Odysseus&apos;s resources, insulting his family, and plotting against
                    Telemachus. Their punishment therefore restores social as well as personal order.
                  </p>
                </div>
                <div>
                  <h3 className={articleSubheadingClass}>Cleverness, pride, and self-control</h3>
                  <p className={`mt-2 ${paragraphClass}`}>
                    Odysseus&apos;s intelligence repeatedly saves lives, but cleverness alone is not wisdom. The Cyclops
                    episode captures the tension: the “Nobody” trick secures escape, while boastful self-revelation
                    brings Poseidon&apos;s anger. The poem repeatedly asks when courage becomes recklessness and when
                    confidence becomes destructive pride.
                  </p>
                </div>
                <div>
                  <h3 className={articleSubheadingClass}>Loyalty, recognition, and disguise</h3>
                  <p className={`mt-2 ${paragraphClass}`}>
                    Athena&apos;s disguises and the characters&apos; secret tests make recognition a process rather than an
                    instant revelation. Odysseus must learn who remained loyal; Penelope must know that the stranger
                    truly is her husband. Identity rests on memory, conduct, and shared knowledge—not appearance alone.
                  </p>
                </div>
                <div>
                  <h3 className={articleSubheadingClass}>Justice, revenge, and ancient values</h3>
                  <p className={`mt-2 ${paragraphClass}`}>
                    The violence at the poem&apos;s end can disturb modern readers. Within the epic&apos;s moral framework it
                    restores justice after years of abuse, but contemporary readers need not accept every value
                    uncritically. The poem reflects ancient assumptions about gender, slavery, warfare, punishment,
                    and power. Examining those tensions is part of reading it seriously.
                  </p>
                </div>
              </div>
            </section>

            <section id="legacy" aria-labelledby="legacy-heading" className="scroll-mt-6 space-y-5">
              <h2 id="legacy-heading" className={articleHeadingClass}>The Odyssey&apos;s influence on Western literature</h2>
              <p className={paragraphClass}>
                <cite>The Odyssey</cite> helped establish the journey narrative: a character leaves home, faces trials,
                gains knowledge, and returns transformed. That structure runs through novels, films, plays, myths, and
                popular entertainment. Stories about wandering heroes, unfamiliar worlds, and difficult homecomings
                continue a tradition the poem helped define.
              </p>
              <p className={paragraphClass}>
                Virgil drew on Homer for the <cite>Aeneid</cite>; Dante adapted Homeric ideas in the{' '}
                <cite>Divine Comedy</cite>; and James Joyce mapped an ordinary day in Dublin onto the epic&apos;s structure
                in <cite>Ulysses</cite>. Writers including Derek Walcott, Margaret Atwood, and Madeline Miller have
                revisited its world from new cultural and character perspectives.
              </p>
              <p className={paragraphClass}>
                Even the word “odyssey” now means a long, difficult, transformative journey. People who have never read
                the poem still recognize the Cyclops, Sirens, Circe, and the archetype of a hero struggling to get
                home. Few works have entered cultural memory so completely.
              </p>
            </section>

            <section id="questions" aria-labelledby="questions-heading" className="scroll-mt-6 space-y-5">
              <h2 id="questions-heading" className={articleHeadingClass}>Questions for studying <cite>The Odyssey</cite></h2>
              <p className={paragraphClass}>
                The epic rewards reading as an adventure story, religious poem, leadership study, family drama,
                meditation on war, or examination of identity. These questions offer useful starting points:
              </p>
              <ul className="grid gap-3 sm:grid-cols-2">
                {[
                  'Is Odysseus always admirable, or is he sometimes selfish and cruel?',
                  'Does the destruction of the suitors represent justice, vengeance, or both?',
                  'How much agency does Penelope exercise within the limits of her society?',
                  'When does cleverness become deception or dishonesty?',
                  'What responsibilities does a leader have to companions and community?',
                  'Can someone return from war and recover a peaceful identity?',
                ].map((question) => (
                  <li key={question} className="rounded-xl border border-slate-700 bg-slate-900/50 p-4 leading-6 text-slate-200">
                    {question}
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-cyan-800/70 bg-gradient-to-br from-cyan-950/60 to-slate-900/60 p-6 md:p-8">
              <h2 className={articleHeadingClass}>The enduring journey home</h2>
              <p className={`mt-4 ${paragraphClass}`}>
                Returning home is not the same as returning to the past. Telemachus is no longer the infant Odysseus
                left behind. Penelope has endured years of pressure. Ithaca itself has changed. Odysseus must prove who
                he is, rebuild relationships, and restore order. His homecoming is a process of recognition and
                reconstruction, not simply an arrival.
              </p>
              <p className={`mt-4 ${paragraphClass}`}>
                <cite>The Odyssey</cite> has endured for nearly three thousand years not only because it contains gods
                and monsters, but because it understands that human beings are always trying to find their way home—to
                a place, a family, a community, a moral identity, or a sense of purpose.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/odyssey" className="rounded-md bg-cyan-400 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-300">
                  Explore the Odyssey lore guide
                </Link>
                <Link to="/games/voyage-home" className="rounded-md border border-slate-500 px-4 py-2 font-bold text-slate-100 hover:border-cyan-300 hover:text-cyan-100">
                  Play Voyage Home
                </Link>
              </div>
            </section>
          </div>

          <aside className="space-y-5 lg:order-last" aria-label="Article navigation and related links">
            <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-5 lg:sticky lg:top-5">
              <h2 className="font-bold text-cyan-100">On this page</h2>
              <nav className="mt-3" aria-label="Table of contents">
                <ul className="space-y-2 text-sm">
                  {sectionLinks.map((link) => (
                    <li key={link.href}>
                      <a href={link.href} className="text-slate-300 hover:text-cyan-200 hover:underline">{link.label}</a>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="my-5 border-t border-slate-700" />
              <h2 className="font-bold text-slate-100">Related reading</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link to="/odyssey" className="text-cyan-200 hover:underline">Odyssey lore index</Link></li>
                <li><Link to="/odyssey/lotus-eaters" className="text-cyan-200 hover:underline">The Lotus-Eaters</Link></li>
                <li><Link to="/odyssey/return-to-ithaca" className="text-cyan-200 hover:underline">Return to Ithaca</Link></li>
              </ul>
            </div>
          </aside>
        </div>
      </article>
    </main>
  )
}
