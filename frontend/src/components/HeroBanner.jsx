export default function HeroBanner() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-content">
        <span className="hero-pill">PC PARTS MARKETPLACE</span>
        <h1 id="hero-title">
          Build Your <span>Dream Rig</span>
        </h1>
        <p>
          CPUs, graphics cards, memory, storage and more — listed by trusted sellers in one
          place.
        </p>
        <div className="hero-actions">
          <a href="#catalog" className="btn btn-light">
            Browse Parts
          </a>
          <a href="#categories" className="btn btn-outline">
            Shop by Category
          </a>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-orb orb-one" />
        <div className="hero-orb orb-two" />
        <div className="hero-card">
          <span className="chip-label">GPU</span>
          <span className="chip-title">RTX CLASS</span>
          <span className="chip-sub">12GB · PCIe 4.0</span>
        </div>
        <div className="hero-card hero-card-small">
          <span className="chip-label">DDR5</span>
          <span className="chip-title">6000 MHz</span>
        </div>
      </div>
    </section>
  );
}
