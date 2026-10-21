/**
 * Structured data for search engines, as a JSON-LD script tag.
 *
 * `<` is escaped so no value — a blog post's title, say — can ever close the
 * script tag early and inject markup into the page.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
