import { Link } from 'react-router-dom'
import Logo from './Logo.jsx'

export default function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="container footer-grid">
        <div>
          <Logo light />
          <p className="footer-about">
            Personalised nutrition planning for everyday life. Educational guidance only — not medical advice.
          </p>
        </div>
        <div>
          <h4>Explore</h4>
          <ul>
            <li><Link to="/#features">Features</Link></li>
            <li><Link to="/#how-it-works">How it works</Link></li>
            <li><Link to="/#about">About</Link></li>
            <li><Link to="/#faq">FAQ</Link></li>
            <li><Link to="/feedback">Feedback</Link></li>
          </ul>
        </div>
        <div>
          <h4>Contact</h4>
          <ul>
            <li>Email: <a href="mailto:bagadekabir25@gmail.com">bagadekabir25@gmail.com</a></li>
            <li>Phone: <a href="tel:+917823028741">+91 7823028741</a></li>
            <li>WhatsApp: <a href="https://wa.me/917823028741" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></li>
            <li>Address: Nashik, Maharashtra, India</li>
          </ul>
        </div>
        <div>
          <h4>Legal</h4>
          <ul>
            <li><Link to="/privacy">Privacy Policy</Link></li>
            <li><Link to="/terms">Terms of Use</Link></li>
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">
        <p>© {new Date().getFullYear()} FITGEN. All rights reserved.</p>
        <p>Not a substitute for professional medical advice.</p>
        <p className="made-by">⚕️ Made by Kabir Bagade ⚕️</p>
      </div>
    </footer>
  )
}
