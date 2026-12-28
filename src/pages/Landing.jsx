import { useState } from 'react'
import { Link } from 'react-router-dom'
import BrandBanner from '../components/BrandBanner.jsx'
import '../brandBanner.css'

const features = [
  { icon: '🥗', title: 'Personalised plans', text: 'Meal plans built around your age, goals, activity level, allergies and food preferences.' },
  { icon: '🌱', title: 'Veg & non-veg options', text: 'Choose vegetarian or non-vegetarian and get plans that respect your choice every day.' },
  { icon: '🗂️', title: 'Saved diet history', text: 'Every plan you generate is kept as its own record, so you can revisit and compare over time.' },
  { icon: '💬', title: 'AI nutrition assistant', text: 'Ask general nutrition questions or get food swaps based on your own saved plan.' },
]

const steps = [
  { n: '1', title: 'Sign in', text: 'Continue securely with your Google account.' },
  { n: '2', title: 'Tell us about you', text: 'Share your goals, preferences, allergies and lifestyle.' },
  { n: '3', title: 'Generate your plan', text: 'Receive a structured daily plan with portions and estimated macros.' },
  { n: '4', title: 'Track and refine', text: 'Update your details any time and generate a fresh plan — old ones stay saved.' },
]

const faqs = [
  { q: 'Is this a medical prescription?', a: 'No. Plans are general, educational nutrition guidance and all figures are estimates. Please consult a qualified healthcare professional, especially if you have a medical condition, are pregnant, or have a history of disordered eating.' },
  { q: 'Do I need an account?', a: 'You can browse this site freely, but you need to sign in with Google to create plans, view your history and use the AI assistant.' },
  { q: 'Can I choose vegetarian or non-vegetarian?', a: 'Yes. You select your dietary preference, along with allergies and foods to avoid, and your plan follows them.' },
  { q: 'Are my old plans deleted when I make a new one?', a: 'Never automatically. Every plan is saved separately until you choose to delete it.' },
  { q: 'Will I lose weight following a plan?', a: 'We can’t promise any result. Outcomes depend on many individual factors. Plans are a starting point, not a guarantee.' },
]

export default function Landing() {
  const [openFaq, setOpenFaq] = useState(0)

  return (
    <>
      {/* BRAND BANNER */}
      <section className="brand-banner" aria-label="FITGEN brand">
        <div className="container">
          <BrandBanner />
        </div>
      </section>

      {/* HERO */}
      <section id="home" className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">Smart nutrition, made simple</span>
            <h1>Your Personalised Diet Plan Starts Here</h1>
            <p className="lead">
              Tell us about your goals, lifestyle and food preferences, and get a structured daily meal plan with portions,
              estimated calories and macros — tailored to you, saved for later and easy to refine.
            </p>
            <div className="hero-cta">
              <Link to="/login" className="btn btn-primary">Get My Diet Plan</Link>
              <Link to="/#features" className="btn btn-outline">Explore Features</Link>
            </div>
            <ul className="trust">
              <li>✓ Vegetarian &amp; non-vegetarian</li>
              <li>✓ History saved</li>
              <li>✓ AI assistant</li>
            </ul>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="plan-card">
              <div className="plan-head">
                <strong>Sample day</strong>
                <span className="chip">~1,900 kcal (est.)</span>
              </div>
              <ul className="plan-rows">
                <li><span>🍳 Breakfast</span><em>420 kcal</em></li>
                <li><span>🍎 Mid-morning</span><em>150 kcal</em></li>
                <li><span>🍛 Lunch</span><em>600 kcal</em></li>
                <li><span>🥜 Evening snack</span><em>200 kcal</em></li>
                <li><span>🥗 Dinner</span><em>530 kcal</em></li>
              </ul>
              <div className="macros">
                <div><b>Protein</b><i style={{ width: '70%' }} /></div>
                <div><b>Carbs</b><i style={{ width: '85%' }} /></div>
                <div><b>Fat</b><i style={{ width: '45%' }} /></div>
              </div>
              <p className="plan-note">Illustrative example only.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="section section-soft">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Features</span>
            <h2>Everything you need to eat with intention</h2>
            <p>A focused toolkit for planning, tracking and understanding your nutrition.</p>
          </div>
          <div className="grid grid-4">
            {features.map((f) => (
              <article key={f.title} className="card">
                <div className="card-icon" aria-hidden="true">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2>From sign-in to a plan in four steps</h2>
          </div>
          <ol className="grid grid-4 steps">
            {steps.map((s) => (
              <li key={s.n} className="step">
                <span className="step-n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="section section-soft">
        <div className="container about-grid">
          <div>
            <span className="eyebrow">About</span>
            <h2>Nutrition guidance that respects you</h2>
            <p>
              FITGEN helps you turn your goals and preferences into a clear, practical eating plan. We focus on
              balanced, food-first suggestions and transparent estimates rather than extreme promises.
            </p>
            <p>
              Our plans and AI assistant provide general information only. They do not diagnose conditions, prescribe
              supplements or medication, or replace advice from a doctor or registered dietitian.
            </p>
          </div>
          <div className="notice" role="note">
            <h3>⚠️ Important health notice</h3>
            <p>
              If you have a medical condition, are pregnant or breastfeeding, have or have had an eating disorder, or have
              other special nutritional needs, speak with a qualified healthcare professional before changing your diet.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="section">
        <div className="container faq-wrap">
          <div className="section-head">
            <span className="eyebrow">FAQ</span>
            <h2>Frequently asked questions</h2>
          </div>
          <div className="faq">
            {faqs.map((f, i) => {
              const open = openFaq === i
              return (
                <div key={f.q} className={`faq-item${open ? ' open' : ''}`}>
                  <h3>
                    <button aria-expanded={open} aria-controls={`faq-${i}`} onClick={() => setOpenFaq(open ? -1 : i)}>
                      {f.q}<span aria-hidden="true">{open ? '−' : '+'}</span>
                    </button>
                  </h3>
                  <div id={`faq-${i}`} role="region" hidden={!open}><p>{f.a}</p></div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA BAND */}
      <section className="section cta-band">
        <div className="container">
          <h2>Ready to build your plan?</h2>
          <p>Sign in with Google and start in minutes.</p>
          <Link to="/login" className="btn btn-light">Get My Diet Plan</Link>
        </div>
      </section>
    </>
  )
}
