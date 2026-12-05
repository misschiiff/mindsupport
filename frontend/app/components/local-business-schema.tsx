export function LocalBusinessSchema() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Mindsupport Psychotherapy Ltd",
    alternateName: "Mindsupport (Mind Support)",
    legalName: "Mindsupport Psychotherapy Ltd",
    url: "https://www.mindsupporthq.com",
    logo: "https://www.mindsupporthq.com/mindsupport-logo.png",
    description: "Mindsupport Psychotherapy offers online and in-person therapy enquiries and a free introductory call.",
    availableService: [
      { "@type": "Service", name: "Free discovery call" },
      { "@type": "Service", name: "Psychotherapy session" },
    ],
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />;
}
