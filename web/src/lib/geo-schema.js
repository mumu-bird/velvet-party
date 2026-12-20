/**
 * GEO JSON-LD @graph builder (Spec 03)
 * Generates Organization + SoftwareApplication + FAQPage with sameAs entity graph.
 */

export function buildGeoGraph({
  studio,
  pageUrl,
  pageTitle,
  pageDescription,
  appName,
  faqs = [],
  dateModified = new Date().toISOString().slice(0, 10)
}) {
  const orgId = `${studio.domain}/#organization`;
  const softwareId = `${pageUrl}#software`;

  const graph = [
    {
      "@type": "Organization",
      "@id": orgId,
      name: studio.studioName,
      url: studio.domain,
      description: studio.studioTagline,
      sameAs: studio.sameAs || []
    },
    {
      "@type": "SoftwareApplication",
      "@id": softwareId,
      name: appName || pageTitle,
      url: pageUrl,
      applicationCategory: "GameApplication",
      operatingSystem: "Web, iOS, Android",
      inLanguage: "en-US",
      dateModified,
      description: pageDescription,
      publisher: { "@id": orgId },
      offers: [
        {
          "@type": "Offer",
          name: "Free Instant Play",
          price: "0",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock"
        },
        {
          "@type": "Offer",
          name: studio.pricing.partyPass.name,
          price: String(studio.pricing.partyPass.price),
          priceCurrency: studio.pricing.partyPass.currency,
          availability: "https://schema.org/InStock"
        },
        {
          "@type": "Offer",
          name: studio.pricing.allAccessQuarter.name,
          price: String(studio.pricing.allAccessQuarter.price),
          priceCurrency: studio.pricing.allAccessQuarter.currency,
          availability: "https://schema.org/InStock"
        }
      ]
    }
  ];

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: faqs.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.a
        }
      }))
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph
  };
}
