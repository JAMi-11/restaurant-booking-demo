import Link from "next/link";
import Hero from "@/components/Hero";
import RoomTeaser from "@/components/RoomTeaser";
import Susan from "@/components/Susan";

export default function Home() {
  return (
    <main id="main">
      <section className="hero">
        <Hero />
        <div className="hero-text">
          <h1 data-intro>Dinner by the water</h1>
          <p data-intro>The cooking of Sylhet: river fish, shatkora, charcoal and rice. Choose your own table before you come.</p>
          <p className="row" data-intro>
            <Link className="btn" href="/reserve">Book a table</Link>
            <Link className="btn ghost" href="/menu">Read the menu</Link>
          </p>
        </div>
      </section>

      <section className="band">
        <h2>Pass the plates round</h2>
        <p className="lead">Turn the table to look. At Nodi everything arrives in the middle and is shared.</p>
        <Susan />
      </section>

      <section className="band split">
        <figure data-unveil data-drift>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/kitchen.webp" alt="A chef tossing a pan over a tall flame" loading="lazy" width={1536} height={1024} />
        </figure>
        <div>
          <h2>Cooked on flame, finished at your table</h2>
          <p>Mustard is ground the same morning. Beef sits on a low flame until it turns dark. Shatkora goes in near the end so its sharpness survives.</p>
        </div>
      </section>

      <section className="band">
        <h2>Pick the table you want</h2>
        <p className="lead">Walk the room in 3D. Window tables look straight across the river.</p>
        <RoomTeaser />
      </section>

      <section className="closing" data-drift>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/exterior.webp" alt="The restaurant's lit windows and wooden deck over the river at dusk" loading="lazy" width={1536} height={1024} />
        <div>
          <h2>The river is quietest after eight</h2>
          <Link className="btn" href="/reserve">Book a table</Link>
        </div>
      </section>
    </main>
  );
}
