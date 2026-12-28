// Draft legal pages. The Privacy Policy is expanded in a later phase once data flows exist.
// These are placeholders and have NOT been reviewed by a legal professional.

function LegalPage({ title, children }) {
  return (
    <section className="section page-narrow">
      <div className="container legal">
        <h1>{title}</h1>
        <p className="small">Draft — last updated placeholder. Not legal advice.</p>
        {children}
      </div>
    </section>
  )
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This is a draft placeholder. The full policy will describe exactly what information the service collects (such as
        your Google profile name, email and photo, the diet details you enter, generated plans and assistant usage), why
        it is collected, and how you can access or delete it.
      </p>
      <p>
        To run the service, FITGEN uses third-party providers: Google (sign-in and the optional feedback form), Supabase
        (database and authentication), OpenAI (to generate plans and answer assistant questions; your name, email and
        medication details are not sent) and Resend (to send the account emails you can switch off in Settings).
      </p>
      <p>We make no claim of compliance with any specific law or regulation until it has been properly verified.</p>
    </LegalPage>
  )
}

export function Terms() {
  return (
    <LegalPage title="Terms of Use">
      <p>
        This is a draft placeholder. FITGEN provides general nutrition information for educational purposes
        only. It is not medical advice, diagnosis or treatment, and no outcome is guaranteed. Always consult a qualified
        healthcare professional for medical dietary requirements.
      </p>
    </LegalPage>
  )
}
