import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "../components/ui-icon";

const title = "What does Mind Support mean? | Mindsupport";
const description = "A clear, human explanation of the mind, mental wellbeing and what support can look like at Mindsupport Psychotherapy.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/mind-support" },
  openGraph: { type: "article", url: "/mind-support", siteName: "Mindsupport Psychotherapy", title, description },
  twitter: { card: "summary", title, description },
};

const questions = [
  {
    question: "What does “mind” mean?",
    answer: "In everyday language, the mind is the inner experience through which we think, feel, remember, pay attention and make sense of life. It is part of being human, not a label for an illness.",
  },
  {
    question: "What is mental wellbeing?",
    answer: "Mental wellbeing is not about feeling happy all the time. The World Health Organization describes mental health as a state of wellbeing that can help people cope with life, use their abilities, learn and work, and take part in their communities. People’s experiences vary and can change over time.",
  },
  {
    question: "What can support for your mind look like?",
    answer: "Support can begin with being listened to, asking questions, or talking through what has been difficult. The right next step depends on the person and their circumstances. A conversation with Mindsupport is an opportunity to discuss whether the service may be a suitable fit; it is not a diagnosis or a promise of a particular result.",
  },
  {
    question: "Do I need to know exactly what to say before I reach out?",
    answer: "No. You can start with a question, a feeling, or the sense that something has been difficult. You can request a free introductory call or write an anonymous message, sharing only what feels comfortable.",
  },
];

export default function MindSupportPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };

  return <main className="subpage answer-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} />
    <article className="answer-content">
      <div className="section-label">MINDSUPPORT · WORDS AND WELLBEING</div>
      <h1>What does <em>Mind Support</em> mean?</h1>
      <p className="answer-lede">A mind is not something you need to fix before you deserve care. Mind support can simply begin with a little space to talk, understand what is going on for you, and consider a next step.</p>
      <p className="answer-byline">A plain-language introduction from Mindsupport · Updated 5 December 2026</p>

      <section className="answer-section" aria-labelledby="mind-title">
        <h2 id="mind-title">The mind: thoughts, feelings and inner experience</h2>
        <p>In everyday language, the <dfn>mind</dfn> describes how we think, feel, remember, pay attention and make sense of what happens around us. These experiences are personal and can shift with life, relationships, health and circumstances. Having difficult thoughts or feelings does not, by itself, tell you what diagnosis or support you need.</p>
      </section>

      <section className="answer-section" aria-labelledby="wellbeing-title">
        <h2 id="wellbeing-title">Mental wellbeing is part of being human</h2>
        <p>The World Health Organization describes mental health as a state of mental wellbeing that helps people cope with life, use their abilities, learn and work, and contribute to their communities. It is more than the absence of a mental health condition, and it does not mean feeling positive all the time. <a className="text-link" href="https://www.who.int/health-topics/mental-health" target="_blank" rel="noreferrer">Read the WHO overview of mental health <Icon name="arrow" size={15}/></a></p>
      </section>

      <section className="answer-section" aria-labelledby="support-title">
        <h2 id="support-title">Support can start small</h2>
        <p>Support may mean having someone listen without rushing you, putting a question into words, or exploring whether a conversation or therapy enquiry feels right. There is no single route that fits everyone. Mindsupport offers a free introductory call and online or in-person enquiry options; the team discusses availability and next steps with each person.</p>
        <Link className="button button-primary" href="/book">Request a free introductory call <Icon name="arrow"/></Link>
      </section>

      <section className="answer-faq" aria-labelledby="mind-questions-title">
        <h2 id="mind-questions-title">Common questions about mind support</h2>
        {questions.map(({ question, answer }) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      </section>

      <section className="answer-section" aria-labelledby="next-step-title">
        <h2 id="next-step-title">Choose a first step that feels comfortable</h2>
        <p>You can <Link href="/therapy-questions">read practical answers about calls, online enquiries and fees</Link>, explore <Link href="/reflections">anonymous reflections shared with permission</Link>, or write privately without leaving your name or email.</p>
        <div className="answer-actions"><Link className="button button-primary" href="/book">Book a free call <Icon name="arrow"/></Link><Link className="button button-outline" href="/say">Send an anonymous message <Icon name="message"/></Link></div>
      </section>

      <p className="answer-note">This page offers general information, not diagnosis or individual mental health advice. Mindsupport can discuss whether its service may suit your needs during a first conversation.</p>
    </article>
  </main>;
}
