export interface Author {
  slug: string;
  name: string;
  role: string;
  shortBio: string;
  bio: string;
}

export const AUTHORS: Author[] = [
  {
    slug: "voltpath-editorial",
    name: "VoltPath Editorial",
    role: "Independent energy research desk",
    shortBio:
      "VoltPath's transparent editorial team identity for practical, source-aware guides about home energy.",
    bio: "VoltPath Editorial is the transparent team identity behind the site's guides and calculators. We bring together public technical information, worked arithmetic and plain-English explanations so households can ask better questions before they buy. We do not claim hands-on testing or professional accreditation we do not have; where a guide relies on assumptions or a generic estimate, we say so. Initial drafts may use AI assistance, but the publisher remains responsible for accuracy, corrections and what is published."
  }
];

export function getAuthor(slug: string): Author | undefined {
  return AUTHORS.find((author) => author.slug === slug);
}
