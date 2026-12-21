export default function PricingPage() {
  return (
    <main className="pricing-page">
      <header className="pricing-header">
        <a href="/" className="pricing-brand"><span className="brand-mark">W</span><span>WEDVIRA<small>YOUR WEDDING, WELL PLANNED</small></span></a>
        <a href="/" className="pricing-back">Back to home</a>
      </header>
      <section className="pricing-intro">
        <div className="eyebrow">SIMPLE, BEAUTIFUL WEDDING PLANNING</div>
        <h1>WEDVIRA is free<br/><em>at launch.</em></h1>
        <p>Explore wedding professionals, organise your plans and get started without a subscription or website payment.</p>
      </section>
      <section className="pricing-card">
        <h2>Free access</h2>
        <p>Core WEDVIRA website and planning features are available without a paid plan during the launch phase.</p>
        <ul>
          <li>Explore wedding vendors and services</li>
          <li>Create your wedding planning workspace</li>
          <li>Send enquiries and manage your planning journey</li>
          <li>Use WEDVIRA on mobile and install the web app</li>
        </ul>
        <a href="/login">Get started</a>
        <p className="pricing-note">No Razorpay checkout or recurring subscription is offered on this page. Any future paid product, including a Google Play Store offering, will be introduced only after policy and cost review.</p>
      </section>
      <footer className="pricing-footer"><span>© {new Date().getFullYear()} WEDVIRA</span><span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/login">Sign in</a></span></footer>
      <style>{`
        .pricing-page{min-height:100vh;background:#f6f4ef;color:#172238}
        .pricing-header{height:78px;padding:0 8%;display:flex;align-items:center;justify-content:space-between;background:#fbfaf7;border-bottom:1px solid #e3e1dc}
        .pricing-brand{display:flex;align-items:center;gap:11px;color:#101b31;font-size:18px;font-weight:700;letter-spacing:2px}
        .pricing-brand small{display:block;font-size:7px;letter-spacing:1.4px;color:#7b8491;margin-top:3px}
        .pricing-back{font-size:11px;color:#687487}
        .pricing-intro{text-align:center;padding:72px 20px 28px}
        .pricing-intro .eyebrow{justify-content:center}
        .pricing-intro h1{font:500 clamp(38px,5vw,58px)/1.12 'Playfair Display',serif;letter-spacing:-1.5px;color:#101b31;margin:20px 0 12px}
        .pricing-intro h1 em{color:#71839b}
        .pricing-intro>p{font-size:13px;color:#687487;line-height:1.8}
        .pricing-card{max-width:560px;margin:24px auto 70px;padding:34px;background:#fff;border:1px solid #e3e1dc}
        .pricing-card h2{font:500 30px 'Playfair Display',serif;color:#101b31;margin:0 0 12px}
        .pricing-card p,.pricing-card li{font-size:12px;line-height:1.8;color:#687487}
        .pricing-card ul{padding-left:20px;margin:22px 0}
        .pricing-card a{display:inline-block;background:#101b31;color:#fff;padding:13px 22px;font-size:11px}
        .pricing-card .pricing-note{margin-top:22px;font-size:10px;color:#87909c}
        .pricing-footer{border-top:1px solid #e3e1dc;padding:24px 8%;display:flex;justify-content:space-between;color:#89919b;font-size:9px}
        .pricing-footer span:last-child{display:flex;gap:20px}
        @media(max-width:560px){.pricing-header{height:68px;padding:0 5%}.pricing-brand{font-size:15px}.pricing-intro{padding:48px 18px 20px}.pricing-card{margin:18px 18px 50px;padding:24px}.pricing-footer{padding:22px 6%;gap:12px;flex-wrap:wrap}}
      `}</style>
    </main>
  );
}
