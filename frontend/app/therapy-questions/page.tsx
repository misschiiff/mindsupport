import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "../components/ui-icon";

const title = "Therapy questions: online sessions, first calls and fees | Mindsupport";
const description = "Clear answers about Mindsupport’s online and in-person therapy enquiries, the free 15-minute first call, session requests, fees and anonymous messages.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/therapy-questions" },
  openGraph: { type: "website", url: "/therapy-questions", siteName: "Mindsupport Psychotherapy", title, description },
  twitter: { card: "summary", title, description },
};

const answers = [
  {
    question: "What happens on the free first call?",
    answer: "It is a free, informal 15-minute conversation. You can ask questions, share what you are looking for, and decide whether you would like to explore a next step. Sending a request does not commit you to ongoing sessions. The team contacts you to agree a time.",
  },
  {
    question: "Can I ask about online therapy from outside Nigeria?",
    answer: "Yes. You can send an enquiry from outside Nigeria and choose online as your preferred format. The team will confirm availability and the next steps for your location before arranging a session. In-person availability is confirmed individually.",
  },
  {
    question: "How much does a Mindsupport therapy session cost?",
    answer: "The website does not currently publish a session fee or take payment. Send a session request and the team will contact you to discuss the details before anything is confirmed. A request is not a confirmed appointment.",
  },
  {
    question: "What can I bring to a first conversation?",
    answer: "You do not need a diagnosis or a perfectly prepared explanation. People may want to talk about relationship or family strain, pressure at work, a habit they are trying to change, or simply feeling overwhelmed. Share only what feels comfortable; the team can help you discuss whether Mindsupport is a suitable next step.",
  },
  {
    question: "Can I send an anonymous message instead of booking?",
    answer: "Yes. You can write without entering your name or email. The form explains that a message may be shared publicly; a message appears on Reflections only after publication consent and team review. Do not include names or details that could identify you or someone else.",
  },
];

export default function TherapyQuestionsPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: answers.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return <main className="subpage answer-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />
    <article className="answer-content">
      <div className="section-label">MINDSUPPORT · PRACTICAL ANSWERS</div>
      <h1>Thinking about therapy?<br/><em>Start with clear answers.</em></h1>
      <p className="answer-lede">A first step can be a question, a short call, an online enquiry, or a private message. Here is how the options at Mindsupport work. For a plain-language explanation of the name, read <Link href="/mind-support">what Mind Support means</Link>.</p>
      <p className="answer-byline">Service information from Mindsupport · Updated 5 December 2026</p>

      <section className="answer-section" aria-labelledby="first-call-title">
        <h2 id="first-call-title">A first conversation, without pressure</h2>
        <p>Mindsupport offers a free 15-minute introductory call. You can ask about the service and talk through what kind of next step you are considering. The team will contact you to agree a time; submitting the form does not reserve an appointment or commit you to continue.</p>
        <Link className="button button-primary" href="/book">Request a free first call <Icon name="arrow"/></Link>
      </section>

      <section className="answer-section" aria-labelledby="online-support-title">
        <h2 id="online-support-title">Online enquiries from different locations</h2>
        <p>You can request an online conversation from Nigeria or another country. The team confirms whether a session can be arranged for your location before agreeing a time. If you prefer to meet in person, availability is discussed directly with the team.</p>
        <Link className="text-link" href="/sessions">See session request options <Icon name="arrow"/></Link>
      </section>

      <section className="answer-section" aria-labelledby="talk-about-title">
        <h2 id="talk-about-title">You can begin without knowing exactly what to say</h2>
        <p>Some people arrive with a clear question; others only know that something feels difficult. Relationship or family strain, pressure at work, a habit you want to change, or feeling overwhelmed can all be a starting point for a conversation. This list describes themes reflected in the community’s shared messages; it is not a list of conditions treated or a promise of a particular outcome.</p>
        <p>Mindsupport shares selected anonymous reflections only with the sender’s publication consent and a team review. Read <Link href="/reflections">Reflections</Link>, or <Link href="/say">write an anonymous message</Link> if that feels like an easier first step.</p>
      </section>

      <section className="answer-section" aria-labelledby="fees-title">
        <h2 id="fees-title">Fees and session requests</h2>
        <p>Current session fees are confirmed by the team when they follow up. The website does not take payment. A session request is not confirmed until you and the team have discussed the details and agreed a time.</p>
      </section>

      <section className="answer-faq" id="faq" aria-labelledby="answers-title">
        <h2 id="answers-title">Common questions about starting</h2>
        {answers.map(({ question, answer }) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      </section>

      <p className="answer-note">This page describes Mindsupport’s enquiry process. It does not diagnose a condition or replace individual advice from a qualified health professional.</p>
      <div className="answer-actions"><Link className="button button-primary" href="/book">Book a free call <Icon name="arrow"/></Link><Link className="button button-outline" href="/say">Send an anonymous message <Icon name="message"/></Link></div>
    </article>
  </main>;
}
