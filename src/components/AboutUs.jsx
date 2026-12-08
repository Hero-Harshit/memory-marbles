import { CONTENT } from '../data/content';

export default function AboutUs() {
  const { sections } = CONTENT.aboutUs;

  return (
    <div className="about-sections">
      <div className="header-hero">
        <div className="header-hero-title-wrap">
          <h1>{CONTENT.aboutUs.heroTitle}</h1>
        </div>
        <p className="footer-quote" style={{ marginTop: '0', fontSize: '1.05rem' }}>
          {CONTENT.aboutUs.heroQuote}
        </p>
      </div>

      <div className="about-dashboard-grid">
        {/* Left Column: Origin, Philosophy & Privacy */}
        <div className="about-column">
          <div className="glass-panel about-card">
            <h2>{sections.whatIsThis.title}</h2>
            <p>{sections.whatIsThis.p1}</p>
            <p>{sections.whatIsThis.p2}</p>
            <p>
              <strong>{CONTENT.global.brandName}</strong>{' '}
              {sections.whatIsThis.p3.replace(CONTENT.global.brandName + ' ', '')}
            </p>
            <p>{sections.whatIsThis.p4}</p>
          </div>

          <div className="glass-panel about-card">
            <h2>{sections.whyIBuiltThis.title}</h2>
            <p>{sections.whyIBuiltThis.p1}</p>
            <p>{sections.whyIBuiltThis.p2}</p>
            <p>{sections.whyIBuiltThis.p3}</p>
          </div>

          <div className="glass-panel about-card">
            <h2>{sections.techDetails.title}</h2>
            <p>
              <strong>{sections.techDetails.p1Label}</strong> {sections.techDetails.p1Text}
            </p>
            <p>
              <strong>{sections.techDetails.p2Label}</strong> {sections.techDetails.p2Text}
            </p>
            <p>
              <strong>{sections.techDetails.p3Label}</strong> {sections.techDetails.p3Text}
            </p>
          </div>
        </div>

        {/* Right Column: The Marbles & Connect */}
        <div className="about-column">
          <div className="glass-panel about-card">
            <h2>{sections.theMarbles.title}</h2>
            <p>{sections.theMarbles.p1}</p>
            <ul className="about-list emotion-about-grid">
              {sections.theMarbles.list.map((item, i) => (
                <li key={i}>
                  {item.emoji} <strong>{item.name}</strong>: {item.desc}
                </li>
              ))}
            </ul>
            <p style={{ marginTop: '1rem', fontStyle: 'italic', opacity: 0.85 }}>
              {sections.theMarbles.footerQuote}
            </p>
          </div>

          <div className="glass-panel about-card">
            <h2>{sections.connect.title}</h2>
            <p>{sections.connect.p1}</p>
            <div className="about-links">
              <a
                href="https://github.com/Hero-Harshit/museum-of-memory-marbles"
                target="_blank"
                rel="noopener noreferrer"
                className="about-link-btn github"
              >
                {sections.connect.githubBtn}
              </a>
              <a
                href="https://www.linkedin.com/in/harshittoraskar/"
                target="_blank"
                rel="noopener noreferrer"
                className="about-link-btn linkedin"
              >
                {sections.connect.linkedinBtn}
              </a>
            </div>
          </div>
        </div>
      </div>

      <p className="footer-quote">{CONTENT.aboutUs.footerQuote}</p>
    </div>
  );
}
